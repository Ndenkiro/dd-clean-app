-- Mitarbeiter-Abrechnung: Stundennachweis (angestellt/Minijob) oder Gutschrift (§ 14 Abs. 2 UStG, selbstständig)

create or replace function mission_hours(m missions) returns numeric
language sql immutable as $$
  select greatest(0.25, ceil(extract(epoch from (m.ended_at - m.started_at)) / 900.0) / 4)
$$;

create or replace function staff_preview(c uuid, p_from date, p_to date)
returns table (user_id uuid, name text, status staff_status, rate numeric, missions int, hours numeric, amount numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_owner(c) then raise exception 'not allowed'; end if;
  return query
  select mem.user_id, mem.display_name, coalesce(mem.staff_status, 'employee'::staff_status), coalesce(mem.hourly_rate, 0),
         count(m.id)::int, coalesce(sum(mission_hours(m)), 0),
         coalesce(round(sum(mission_hours(m)) * coalesce(mem.hourly_rate, 0), 2), 0)
  from members mem
  join missions m on m.staff_user_id = mem.user_id and m.company_id = c and m.status = 'done'
       and m.billed_staff_doc_id is null and (m.ended_at at time zone 'Europe/Berlin')::date between p_from and p_to
  where mem.company_id = c
  group by mem.user_id, mem.display_name, mem.staff_status, mem.hourly_rate
  order by mem.display_name;
end $$;

create or replace function create_staff_statement(c uuid, p_user uuid, p_from date, p_to date) returns uuid
language plpgsql security definer set search_path = public as $$
declare co companies; mem members; lines jsonb; hrs numeric; net numeric; vat numeric := 0; k doc_kind; num text; doc uuid;
begin
  if not is_owner(c) then raise exception 'not allowed'; end if;
  select * into co from companies where id = c;
  select * into mem from members where company_id = c and user_id = p_user;
  if mem.user_id is null then raise exception 'member not found'; end if;
  perform pg_advisory_xact_lock(hashtext(c::text || 'staffdoc'));
  k := case when coalesce(mem.staff_status, 'employee') = 'employee' then 'timesheet' else 'credit_note' end;

  select coalesce(jsonb_agg(jsonb_build_object(
           'mission_id', m.id, 'date', (m.ended_at at time zone 'Europe/Berlin')::date, 'desc', p.name,
           'from', to_char(m.started_at at time zone 'Europe/Berlin', 'HH24:MI'),
           'to', to_char(m.ended_at at time zone 'Europe/Berlin', 'HH24:MI'),
           'qty', mission_hours(m), 'unit', 'Std.', 'price', coalesce(mem.hourly_rate, 0),
           'total', round(mission_hours(m) * coalesce(mem.hourly_rate, 0), 2)
         ) order by m.ended_at), '[]'::jsonb)
    into lines
  from missions m join properties p on p.id = m.property_id
  where m.company_id = c and m.staff_user_id = p_user and m.status = 'done' and m.billed_staff_doc_id is null
    and (m.ended_at at time zone 'Europe/Berlin')::date between p_from and p_to;

  if jsonb_array_length(lines) = 0 then raise exception 'nothing to bill'; end if;
  select sum((l->>'qty')::numeric), sum((l->>'total')::numeric) into hrs, net from jsonb_array_elements(lines) l;
  if mem.staff_status = 'freelance_vat' then vat := round(net * 0.19, 2); end if;
  num := next_doc_number(c, k);

  insert into documents(company_id, kind, number, staff_user_id, recipient_name, period_from, period_to,
                        lines, net, vat, gross, company_snapshot, created_by)
  values (c, k, num, p_user, mem.display_name, p_from, p_to, lines, net, vat, net + vat,
          jsonb_build_object('name', co.name, 'address', co.address, 'tax_no', co.tax_no, 'small_business', co.small_business,
                             'hours', hrs, 'staff_status', coalesce(mem.staff_status, 'employee')),
          auth.uid())
  returning id into doc;

  update missions set billed_staff_doc_id = doc
  where id in (select (l->>'mission_id')::uuid from jsonb_array_elements(lines) l);
  return doc;
end $$;

-- Storno für Rechnung, Gutschrift oder Stundennachweis
create or replace function cancel_document(c uuid, p_doc uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare d documents; num text; st uuid;
begin
  if not is_owner(c) then raise exception 'not allowed'; end if;
  select * into d from documents where id = p_doc and company_id = c and kind in ('invoice','credit_note','timesheet');
  if d.id is null or d.cancelled_by_document_id is not null then raise exception 'not cancellable'; end if;
  num := next_doc_number(c, 'cancellation');
  insert into documents(company_id, kind, number, client_id, staff_user_id, recipient_name, recipient_address, period_from, period_to,
                        lines, net, vat, gross, company_snapshot, cancels_document_id, created_by)
  values (c, 'cancellation', num, d.client_id, d.staff_user_id, d.recipient_name, d.recipient_address, d.period_from, d.period_to,
          (select jsonb_agg(l || jsonb_build_object('total', -(l->>'total')::numeric)) from jsonb_array_elements(d.lines) l),
          -d.net, -d.vat, -d.gross, d.company_snapshot || jsonb_build_object('cancels_kind', d.kind), d.id, auth.uid())
  returning id into st;
  update documents set cancelled_by_document_id = st where id = d.id;
  update missions set billed_invoice_id = null where billed_invoice_id = d.id;
  update missions set billed_staff_doc_id = null where billed_staff_doc_id = d.id;
  return st;
end $$;

grant execute on function staff_preview(uuid,date,date), create_staff_statement(uuid,uuid,date,date), cancel_document(uuid,uuid) to authenticated;
