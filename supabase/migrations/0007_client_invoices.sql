-- Kundenrechnungen aus erledigten Einsätzen (nur Inhaber). GoBD: nie löschen, Storno = Gegenrechnung.

alter table clients add column if not exists address text;

-- Abrechenbare Menge eines Einsatzes: pauschal = 1, Stundensatz = Dauer auf ¼ Std. aufgerundet (min. ¼)
create or replace function mission_qty(m missions, mode price_mode) returns numeric
language sql immutable as $$
  select case when mode = 'flat' then 1
    else greatest(0.25, ceil(extract(epoch from (m.ended_at - m.started_at)) / 900.0) / 4) end
$$;

-- Vorschau: offene (nicht berechnete) erledigte Einsätze je Kunde im Zeitraum
create or replace function billing_preview(c uuid, p_from date, p_to date)
returns table (client_id uuid, client_name text, missions int, net numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_owner(c) then raise exception 'not allowed'; end if;
  return query
  select cl.id, cl.name, count(m.id)::int,
         coalesce(sum(round(mission_qty(m, p.price_mode) * p.price, 2)), 0)
  from clients cl
  join properties p on p.client_id = cl.id
  join missions m on m.property_id = p.id and m.status = 'done' and m.billed_invoice_id is null
       and (m.ended_at at time zone 'Europe/Berlin')::date between p_from and p_to
  where cl.company_id = c
  group by cl.id, cl.name
  order by cl.name;
end $$;

create or replace function create_client_invoice(c uuid, p_client uuid, p_from date, p_to date) returns uuid
language plpgsql security definer set search_path = public as $$
declare co companies; cl clients; lines jsonb; net numeric; vat numeric := 0; num text; doc uuid;
begin
  if not is_owner(c) then raise exception 'not allowed'; end if;
  select * into co from companies where id = c;
  select * into cl from clients where id = p_client and company_id = c;
  if cl.id is null then raise exception 'client not found'; end if;
  perform pg_advisory_xact_lock(hashtext(c::text || 'invoice'));

  select coalesce(jsonb_agg(jsonb_build_object(
           'mission_id', m.id, 'date', (m.ended_at at time zone 'Europe/Berlin')::date,
           'desc', p.name || ' – ' || case m.service when 'airbnb' then 'Airbnb / Hotel-Wechsel' when 'weekly' then 'Unterhaltsreinigung'
                                                    when 'final' then 'Endreinigung' else 'Grundreinigung' end,
           'qty', mission_qty(m, p.price_mode), 'unit', case when p.price_mode = 'flat' then 'Einsatz' else 'Std.' end,
           'price', p.price, 'total', round(mission_qty(m, p.price_mode) * p.price, 2)
         ) order by m.ended_at), '[]'::jsonb)
    into lines
  from missions m join properties p on p.id = m.property_id
  where p.client_id = cl.id and m.company_id = c and m.status = 'done' and m.billed_invoice_id is null
    and (m.ended_at at time zone 'Europe/Berlin')::date between p_from and p_to;

  if jsonb_array_length(lines) = 0 then raise exception 'nothing to bill'; end if;
  select sum((l->>'total')::numeric) into net from jsonb_array_elements(lines) l;
  if not co.small_business then vat := round(net * 0.19, 2); end if;
  num := next_doc_number(c, 'invoice');

  insert into documents(company_id, kind, number, client_id, recipient_name, recipient_address, period_from, period_to,
                        lines, net, vat, gross, company_snapshot, created_by)
  values (c, 'invoice', num, cl.id, cl.name, cl.address, p_from, p_to, lines, net, vat, net + vat,
          jsonb_build_object('name', co.name, 'address', co.address, 'tax_no', co.tax_no, 'small_business', co.small_business),
          auth.uid())
  returning id into doc;

  update missions set billed_invoice_id = doc
  where id in (select (l->>'mission_id')::uuid from jsonb_array_elements(lines) l);
  return doc;
end $$;

create or replace function cancel_client_invoice(c uuid, p_doc uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare d documents; num text; st uuid;
begin
  if not is_owner(c) then raise exception 'not allowed'; end if;
  select * into d from documents where id = p_doc and company_id = c and kind = 'invoice';
  if d.id is null or d.cancelled_by_document_id is not null then raise exception 'not cancellable'; end if;
  num := next_doc_number(c, 'cancellation');
  insert into documents(company_id, kind, number, client_id, recipient_name, recipient_address, period_from, period_to,
                        lines, net, vat, gross, company_snapshot, cancels_document_id, created_by)
  values (c, 'cancellation', num, d.client_id, d.recipient_name, d.recipient_address, d.period_from, d.period_to,
          (select jsonb_agg(l || jsonb_build_object('total', -(l->>'total')::numeric)) from jsonb_array_elements(d.lines) l),
          -d.net, -d.vat, -d.gross, d.company_snapshot, d.id, auth.uid())
  returning id into st;
  update documents set cancelled_by_document_id = st where id = d.id;
  update missions set billed_invoice_id = null where billed_invoice_id = d.id;   -- Einsätze wieder abrechenbar
  return st;
end $$;

grant execute on function billing_preview(uuid,date,date), create_client_invoice(uuid,uuid,date,date),
  cancel_client_invoice(uuid,uuid) to authenticated;
