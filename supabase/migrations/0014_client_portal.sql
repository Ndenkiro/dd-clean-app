-- Kundenportal: Kunden einladen, eigene Einsätze/Berichte/Rechnungen sehen, Reinigung anfragen

alter table invites drop constraint if exists invites_role_check;
alter table invites add constraint invites_role_check check (role in ('admin','staff','client'));
alter table invites add column if not exists client_id uuid references clients(id) on delete cascade;
alter table invites add constraint invites_client_has_id check (role <> 'client' or client_id is not null);

create or replace function accept_pending_invites() returns int
language plpgsql security definer set search_path = public as $$
declare mail text; confirmed timestamptz; n int := 0; r invites;
begin
  if auth.uid() is null then return 0; end if;
  select lower(email), email_confirmed_at into mail, confirmed from auth.users where id = auth.uid();
  if confirmed is null then return 0; end if;
  for r in select * from invites where lower(email) = mail and accepted_at is null loop
    insert into members(company_id, user_id, role, display_name, email, hourly_rate, staff_status, client_id)
      values (r.company_id, auth.uid(), r.role, r.display_name, mail, r.hourly_rate, r.staff_status, r.client_id)
      on conflict (company_id, user_id) do nothing;
    update invites set accepted_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Anfrage aus dem Kundenportal → landet im Eingang der Firma (vorausgefüllt, sicher zugeordnet)
create or replace function client_request(p_property uuid, p_date date, p_time time, p_checkin time, p_note text) returns uuid
language plpgsql security definer set search_path = public as $$
declare pr properties; cl clients; mail text; new_id uuid;
begin
  select * into pr from properties p where p.id = p_property and p.archived_at is null;
  if pr.id is null or pr.client_id is null or pr.client_id is distinct from my_client_id(pr.company_id) then raise exception 'not allowed'; end if;
  if p_date < current_date then raise exception 'date in past'; end if;
  select * into cl from clients c where c.id = pr.client_id;
  select u.email into mail from auth.users u where u.id = auth.uid();
  insert into inbound_mails(company_id, from_address, from_name, subject, body, analysis, property_id, status, message_id)
  values (pr.company_id, mail, cl.name, 'Reinigungsanfrage über das Kundenportal',
          format('Objekt: %s%sWunschtermin: %s %s%s%s', pr.name, E'\n', to_char(p_date,'DD.MM.YYYY'), to_char(p_time,'HH24:MI'),
                 case when p_checkin is not null then E'\nGast-Check-in: ' || to_char(p_checkin,'HH24:MI') else '' end,
                 case when coalesce(p_note,'') <> '' then E'\n\n' || left(p_note, 1000) else '' end),
          jsonb_build_object('kind','new','property_id',pr.id,'date',p_date,'time',to_char(p_time,'HH24:MI'),'old_date',null,
                             'guest_checkin', case when p_checkin is null then null else to_char(p_checkin,'HH24:MI') end,
                             'guests',null,'service',pr.service,'notes',left(coalesce(p_note,''),400),
                             'summary','Anfrage von ' || cl.name || ' über das Kundenportal','confidence',1),
          pr.id, 'new', 'portal-' || gen_random_uuid())
  returning inbound_mails.id into new_id;
  return new_id;
end $$;
grant execute on function client_request(uuid,date,time,time,text) to authenticated;

-- Kunde sieht seine offenen Anfragen (Status)
create or replace function my_requests() returns table (id uuid, received_at timestamptz, property text, status text, outcome text)
language sql stable security definer set search_path = public as $$
  select i.id, i.received_at, p.name, i.status, i.outcome
  from inbound_mails i join properties p on p.id = i.property_id
  where i.message_id like 'portal-%' and p.client_id is not null and p.client_id = my_client_id(p.company_id)
    and i.from_address = (select email from auth.users where id = auth.uid())
  order by i.received_at desc limit 10
$$;
grant execute on function my_requests() to authenticated;
