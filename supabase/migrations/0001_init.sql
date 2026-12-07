-- D&D Clean / Reinigungs-SaaS — Grundschema (mandantenfähig)
-- Jede fachliche Tabelle hat company_id. Zugriff über Row Level Security:
--   owner/admin: alles in der eigenen Firma · staff: eigene Einsätze · client: eigene Objekte/Berichte/Rechnungen

-- gen_random_uuid() ist in Postgres ≥ 13 eingebaut

-- ---------- Typen ----------
create type member_role   as enum ('owner','admin','staff','client');
create type service_type  as enum ('airbnb','weekly','final','deep');        -- A / U / E / G
create type property_type as enum ('apartment','house','studio','room');
create type price_mode    as enum ('flat','hourly');
create type staff_status  as enum ('employee','freelance_small','freelance_vat');
create type doc_kind      as enum ('invoice','credit_note','timesheet','cancellation');

-- ---------- Firmen & Mitglieder ----------
create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  tax_no text,
  small_business boolean not null default true,      -- § 19 UStG
  inbox_slug text unique,                             -- auftraege-<slug>@app.d-d-clean.de
  auto_plan_mail boolean not null default false,
  auto_plan_bookings boolean not null default true,
  created_at timestamptz not null default now()
);

create table members (
  company_id uuid not null references companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role member_role not null,
  display_name text not null,
  email text not null,
  -- nur staff
  hourly_rate numeric(8,2),
  staff_status staff_status,
  -- nur client
  client_id uuid,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);
create index on members(user_id);

-- ---------- Hilfsfunktionen für RLS (security definer, umgehen RLS auf members) ----------
create or replace function my_role(c uuid) returns member_role
language sql stable security definer set search_path = public as $$
  select role from members where company_id = c and user_id = auth.uid() and active
$$;
create or replace function is_manager(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role(c) in ('owner','admin'), false)
$$;
create or replace function is_owner(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role(c) = 'owner', false)
$$;
create or replace function my_client_id(c uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select client_id from members where company_id = c and user_id = auth.uid() and role = 'client' and active
$$;

-- ---------- Kunden & Objekte ----------
create table clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  address text,
  created_at timestamptz not null default now()
);
create index on clients(company_id);
alter table members add constraint members_client_fk foreign key (client_id) references clients(id) on delete set null;

create table properties (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  name text not null,
  address text,
  type property_type not null default 'apartment',
  service service_type not null default 'airbnb',
  rooms jsonb not null default '{}'::jsonb,           -- {"bedroom":2,"bath":1,...,"windows":1}
  price_mode price_mode not null default 'flat',
  price numeric(10,2) not null default 0,
  access_notes text,                                  -- nur Firma + zugewiesene Mitarbeiter
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on properties(company_id) where archived_at is null;

-- ---------- Einsätze ----------
create table missions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  property_id uuid not null references properties(id),
  staff_user_id uuid references auth.users(id),
  scheduled_date date not null,
  scheduled_time time not null,
  guest_checkin time,
  service service_type not null,
  checklist jsonb not null,                           -- Snapshot: [{key,name,icon,items:[...]}]
  note text,
  source text not null default 'manual',              -- manual | mail | smoobu | hostaway | portal
  source_ref text,                                    -- Mail-ID / Buchungsnummer
  status text not null default 'planned' check (status in ('planned','running','done','cancelled')),
  started_at timestamptz,
  ended_at timestamptz,
  checks jsonb not null default '{}'::jsonb,          -- {"bedroom-1":[true,false,...]}
  refill text[] not null default '{}',
  found_items text,
  remarks text,
  handover text,
  signature_path text,
  status_token text unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),  -- öffentlicher Live-Link
  status_token_expires timestamptz,
  billed_invoice_id uuid,
  billed_staff_doc_id uuid,
  created_at timestamptz not null default now()
);
create index on missions(company_id, scheduled_date);
create index on missions(staff_user_id, scheduled_date);
create unique index missions_source_unique on missions(company_id, source, source_ref) where source_ref is not null and status <> 'cancelled';

create table mission_photos (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  mission_id uuid not null references missions(id) on delete cascade,
  room_key text not null,
  storage_path text not null,                         -- Bucket "photos": <company>/<mission>/<uuid>.jpg
  created_at timestamptz not null default now()
);
create index on mission_photos(mission_id);

-- ---------- Abrechnung (GoBD: nie löschen, Storno über eigenes Dokument) ----------
create table doc_counters (
  company_id uuid not null references companies(id) on delete cascade,
  kind doc_kind not null,
  year int not null,
  last_no int not null default 0,
  primary key (company_id, kind, year)
);

create table documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  kind doc_kind not null,
  number text not null,
  client_id uuid references clients(id),
  staff_user_id uuid references auth.users(id),
  recipient_name text not null,
  recipient_address text,
  period_from date not null,
  period_to date not null,
  lines jsonb not null,
  net numeric(12,2) not null,
  vat numeric(12,2) not null default 0,
  gross numeric(12,2) not null,
  company_snapshot jsonb not null,                    -- Name, Anschrift, Steuernr. zum Ausstellungszeitpunkt
  cancels_document_id uuid references documents(id),
  cancelled_by_document_id uuid references documents(id),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (company_id, number)
);

-- Fortlaufende Nummer atomar vergeben, z. B. RE-2026-001
create or replace function next_doc_number(c uuid, k doc_kind) returns text
language plpgsql security definer set search_path = public as $$
declare y int := extract(year from now()); n int; prefix text;
begin
  if not is_manager(c) then raise exception 'not allowed'; end if;
  insert into doc_counters(company_id,kind,year,last_no) values (c,k,y,1)
  on conflict (company_id,kind,year) do update set last_no = doc_counters.last_no + 1
  returning last_no into n;
  prefix := case k when 'invoice' then 'RE' when 'credit_note' then 'GS' when 'timesheet' then 'SZ' else 'ST' end;
  return prefix || '-' || y || '-' || lpad(n::text,3,'0');
end $$;

-- ---------- Eingang (E-Mails) & Buchungen ----------
create table inbound_mails (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  from_address text not null,
  from_name text,
  subject text,
  body text,
  received_at timestamptz not null default now(),
  analysis jsonb,                                     -- strukturierte KI-Ausgabe
  status text not null default 'new' check (status in ('new','done','ignored')),
  outcome text,
  mission_id uuid references missions(id)
);
create index on inbound_mails(company_id, status);

create table integrations (
  company_id uuid not null references companies(id) on delete cascade,
  provider text not null check (provider in ('smoobu','hostaway')),
  owner_label text not null,                          -- welcher Vermieter
  -- Zugangsdaten verschlüsselt in Supabase Vault; hier nur die Referenz
  secret_id uuid,
  connected_at timestamptz not null default now(),
  primary key (company_id, provider, owner_label)
);

create table listing_links (
  company_id uuid not null references companies(id) on delete cascade,
  provider text not null,
  listing_id text not null,
  listing_name text,
  property_id uuid references properties(id),
  checkout_time time not null default '10:00',
  primary key (company_id, provider, listing_id)
);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  provider text not null,
  listing_id text not null,
  booking_ref text not null,
  event text not null check (event in ('new','change','cancel')),
  guest_name text,
  guests int,
  channel text,
  arrival date,
  departure date,
  payload jsonb,
  status text not null default 'pending',
  result text,
  received_at timestamptz not null default now()
);
create index on bookings(company_id, received_at desc);

-- ---------- updated_at ----------
create or replace function touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger properties_touch before update on properties for each row execute function touch();

-- ---------- Firma registrieren (legt Firma + Owner an) ----------
create or replace function register_company(company_name text, owner_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid; mail text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select email into mail from auth.users where id = auth.uid();
  insert into companies(name, inbox_slug)
    values (company_name, lower(regexp_replace(company_name,'[^a-zA-Z0-9]+','','g')) || '-' || substr(gen_random_uuid()::text,1,4))
    returning id into c;
  insert into members(company_id,user_id,role,display_name,email) values (c, auth.uid(), 'owner', owner_name, mail);
  return c;
end $$;

-- ---------- Row Level Security ----------
alter table companies       enable row level security;
alter table members         enable row level security;
alter table clients         enable row level security;
alter table properties      enable row level security;
alter table missions        enable row level security;
alter table mission_photos  enable row level security;
alter table doc_counters    enable row level security;
alter table documents       enable row level security;
alter table inbound_mails   enable row level security;
alter table integrations    enable row level security;
alter table listing_links   enable row level security;
alter table bookings        enable row level security;

-- Firmen: Mitglieder lesen, Owner ändert
create policy co_read   on companies for select using (my_role(id) is not null);
create policy co_update on companies for update using (is_owner(id));

-- Mitglieder: man sieht sich selbst; Manager sehen alle der Firma; Owner verwaltet
create policy mem_read  on members for select using (user_id = auth.uid() or is_manager(company_id));
create policy mem_write on members for all    using (is_owner(company_id)) with check (is_owner(company_id));

-- Kunden: Manager alles; Kunde sieht sich selbst
create policy cl_mgr  on clients for all    using (is_manager(company_id)) with check (is_manager(company_id));
create policy cl_self on clients for select using (id = my_client_id(company_id));

-- Helfer ohne RLS-Rekursion (properties <-> missions)
create or replace function staff_has_property(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from missions m where m.property_id = pid and m.staff_user_id = auth.uid())
$$;
create or replace function client_owns_property(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from properties p where p.id = pid and p.client_id is not null and p.client_id = my_client_id(p.company_id))
$$;
create or replace function client_sees_done_mission(mid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from missions m join properties p on p.id = m.property_id
    where m.id = mid and m.status = 'done' and p.client_id is not null and p.client_id = my_client_id(m.company_id))
$$;
create or replace function staff_owns_mission(mid uuid, open_only boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from missions m where m.id = mid and m.staff_user_id = auth.uid()
    and (not open_only or m.status in ('planned','running')))
$$;

-- Objekte: Manager alles; Kunde eigene; Mitarbeiter nur Objekte mit eigenem Einsatz
create policy pr_mgr    on properties for all    using (is_manager(company_id)) with check (is_manager(company_id));
create policy pr_client on properties for select using (client_id = my_client_id(company_id));
create policy pr_staff  on properties for select using (staff_has_property(id));

-- Einsätze
create policy mi_mgr    on missions for all    using (is_manager(company_id)) with check (is_manager(company_id));
create policy mi_staff  on missions for select using (staff_user_id = auth.uid());
create policy mi_staff_u on missions for update using (staff_user_id = auth.uid() and status in ('planned','running'))
                                             with check (staff_user_id = auth.uid());
create policy mi_client on missions for select using (client_owns_property(property_id));

-- Fotos
create policy ph_mgr    on mission_photos for all using (is_manager(company_id)) with check (is_manager(company_id));
create policy ph_staff  on mission_photos for all using (staff_owns_mission(mission_id,false))
                                             with check (staff_owns_mission(mission_id,true));
create policy ph_client on mission_photos for select using (client_sees_done_mission(mission_id));

-- Dokumente: nur Owner schreibt (keine Löschung); Kunde liest eigene Rechnungen; Mitarbeiter eigene Abrechnungen
create policy doc_owner_r on documents for select using (is_owner(company_id));
create policy doc_owner_i on documents for insert with check (is_owner(company_id));
create policy doc_owner_u on documents for update using (is_owner(company_id));
create policy doc_client  on documents for select using (kind in ('invoice','cancellation') and client_id = my_client_id(company_id));
create policy doc_staff   on documents for select using (kind in ('timesheet','credit_note') and staff_user_id = auth.uid());

-- Eingang, Integrationen, Buchungen: Manager (Zugangsdaten nur Owner)
create policy mail_mgr on inbound_mails for all using (is_manager(company_id)) with check (is_manager(company_id));
create policy int_own  on integrations  for all using (is_owner(company_id))   with check (is_owner(company_id));
create policy ll_mgr   on listing_links for all using (is_manager(company_id)) with check (is_manager(company_id));
create policy bk_mgr   on bookings      for all using (is_manager(company_id)) with check (is_manager(company_id));

-- ---------- Öffentlicher Live-Status (ohne Login, nur über geheimen Token) ----------
create or replace function public_mission_status(token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'property', p.name, 'address', p.address, 'service', m.service,
    'date', m.scheduled_date, 'time', m.scheduled_time, 'checkin', m.guest_checkin,
    'staff', split_part(coalesce(mem.display_name,''),' ',1),
    'status', m.status, 'started_at', m.started_at, 'ended_at', m.ended_at,
    'checklist', m.checklist, 'checks', m.checks,
    'refill', case when m.status='done' then to_jsonb(m.refill) end,
    'found', case when m.status='done' then m.found_items end)
  from missions m
  join properties p on p.id = m.property_id
  left join members mem on mem.user_id = m.staff_user_id and mem.company_id = m.company_id
  where m.status_token = token and m.status <> 'cancelled'
    and (m.status_token_expires is null or m.status_token_expires > now())
$$;
grant execute on function public_mission_status(text) to anon;

-- ---------- Storage ----------
insert into storage.buckets (id, name, public) values ('photos','photos',false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('signatures','signatures',false) on conflict do nothing;
-- Pfad beginnt mit company_id
create policy st_read on storage.objects for select using (
  bucket_id in ('photos','signatures') and my_role((storage.foldername(name))[1]::uuid) is not null);
create policy st_write on storage.objects for insert with check (
  bucket_id in ('photos','signatures') and my_role((storage.foldername(name))[1]::uuid) in ('owner','admin','staff'));
