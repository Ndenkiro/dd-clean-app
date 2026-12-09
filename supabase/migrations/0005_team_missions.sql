-- Schritt 2: Team-Einladungen und Durchführung von Einsätzen

-- ---------- Einladungen ----------
create table invites (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  email text not null,
  display_name text not null,
  role member_role not null check (role in ('admin','staff')),
  hourly_rate numeric(8,2),
  staff_status staff_status,
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index invites_open_unique on invites(company_id, lower(email)) where accepted_at is null;
alter table invites enable row level security;
create policy inv_mgr on invites for all using (is_manager(company_id)) with check (is_manager(company_id));
grant select, insert, update, delete on invites to authenticated;

-- Öffentliche Kurzinfo zur Einladung (für die Registrierungsseite)
create or replace function invite_info(tok text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('company', c.name, 'email', i.email, 'name', i.display_name, 'role', i.role)
  from invites i join companies c on c.id = i.company_id
  where i.token = tok and i.accepted_at is null and c.blocked_at is null
$$;
grant execute on function invite_info(text) to anon, authenticated;

-- Offene Einladungen für die BESTÄTIGTE E-Mail des angemeldeten Benutzers annehmen
create or replace function accept_pending_invites() returns int
language plpgsql security definer set search_path = public as $$
declare mail text; confirmed timestamptz; n int := 0; r invites;
begin
  if auth.uid() is null then return 0; end if;
  select lower(email), email_confirmed_at into mail, confirmed from auth.users where id = auth.uid();
  if confirmed is null then return 0; end if;
  for r in select * from invites where lower(email) = mail and accepted_at is null loop
    insert into members(company_id, user_id, role, display_name, email, hourly_rate, staff_status)
      values (r.company_id, auth.uid(), r.role, r.display_name, mail, r.hourly_rate, r.staff_status)
      on conflict (company_id, user_id) do nothing;
    update invites set accepted_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
grant execute on function accept_pending_invites() to authenticated;

-- ---------- Durchführung (nur der zugewiesene Mitarbeiter, Server prüft Vollständigkeit) ----------
create or replace function start_mission(mid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update missions set status = 'running', started_at = coalesce(started_at, now())
  where id = mid and staff_user_id = auth.uid() and status in ('planned','running');
  if not found then raise exception 'not allowed'; end if;
end $$;

create or replace function set_check(mid uuid, room text, idx int, val boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m missions; arr jsonb; n int;
begin
  select * into m from missions where id = mid and staff_user_id = auth.uid() and status = 'running';
  if m.id is null then raise exception 'not allowed'; end if;
  select jsonb_array_length(r->'items') into n from jsonb_array_elements(m.checklist) r where r->>'key' = room;
  if n is null or idx < 0 or idx >= n then raise exception 'bad item'; end if;
  arr := coalesce(m.checks->room, (select jsonb_agg(false) from generate_series(1,n)));
  arr := jsonb_set(arr, array[idx::text], to_jsonb(val));
  update missions set checks = jsonb_set(checks, array[room], arr) where id = mid;
  return arr;
end $$;

create or replace function finish_mission(mid uuid, sig text, p_refill text[], p_found text, p_remarks text, p_handover text) returns void
language plpgsql security definer set search_path = public as $$
declare m missions; r jsonb; missing text;
begin
  select * into m from missions where id = mid and staff_user_id = auth.uid() and status = 'running';
  if m.id is null then raise exception 'not allowed'; end if;
  for r in select * from jsonb_array_elements(m.checklist) loop
    if exists (select 1 from generate_series(0, jsonb_array_length(r->'items')-1) g
               where coalesce((m.checks->(r->>'key')->>g)::boolean, false) = false) then
      missing := r->>'name'; exit;
    end if;
    if not exists (select 1 from mission_photos p where p.mission_id = mid and p.room_key = r->>'key') then
      missing := (r->>'name') || ' (Foto)'; exit;
    end if;
  end loop;
  if missing is not null then raise exception 'incomplete: %', missing; end if;
  update missions set status = 'done', ended_at = now(), signature_path = sig, refill = coalesce(p_refill,'{}'),
    found_items = nullif(p_found,''), remarks = nullif(p_remarks,''), handover = nullif(p_handover,'')
  where id = mid;
end $$;

grant execute on function start_mission(uuid), set_check(uuid,text,int,boolean),
  finish_mission(uuid,text,text[],text,text,text) to authenticated;

-- Mitarbeiter darf Einsätze nicht mehr direkt ändern (nur über die Funktionen oben)
drop policy if exists mi_staff_u on missions;

-- Storage-Rechte (Bucket-Policies) – Mitarbeiter laden Fotos in <company>/<mission>/…
drop policy if exists st_read on storage.objects;
drop policy if exists st_write on storage.objects;
create policy st_read on storage.objects for select to authenticated using (
  bucket_id in ('photos','signatures') and my_role(((storage.foldername(name))[1])::uuid) is not null);
create policy st_write on storage.objects for insert to authenticated with check (
  bucket_id in ('photos','signatures') and my_role(((storage.foldername(name))[1])::uuid) in ('owner','admin','staff'));
