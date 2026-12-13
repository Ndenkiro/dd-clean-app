-- Smoobu / Hostaway: Zugangsdaten (verschlüsselt durch die App), Inserat-Zuordnung, Buchungsstand

alter table integrations
  add column if not exists id uuid not null default gen_random_uuid(),
  add column if not exists account_id text,            -- Hostaway Account ID / Smoobu: leer
  add column if not exists secret_enc text,            -- AES-256-GCM (Schlüssel nur im .env des Servers)
  add column if not exists token_enc text,             -- Hostaway Access Token (verschlüsselt)
  add column if not exists webhook_token text,
  add column if not exists last_sync_at timestamptz,
  add column if not exists last_error text,
  add column if not exists active boolean not null default true;
update integrations set webhook_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') where webhook_token is null;
alter table integrations alter column webhook_token set default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
create unique index if not exists integrations_id_key on integrations(id);
create unique index if not exists integrations_webhook_token_key on integrations(webhook_token);

alter table listing_links
  add column if not exists integration_id uuid references integrations(id) on delete cascade,
  add column if not exists default_staff uuid references auth.users(id) on delete set null;

-- Aktueller Stand jeder Buchung (für Folgebuchung = Check-in-Frist)
create table if not exists reservations (
  company_id uuid not null references companies(id) on delete cascade,
  integration_id uuid not null references integrations(id) on delete cascade,
  provider text not null,
  ref text not null,
  listing_id text not null,
  arrival date, departure date,
  checkin_time time, checkout_time time,
  guests int, channel text, guest_first text,
  cancelled boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (company_id, provider, ref)
);
create index if not exists reservations_listing_arrival on reservations(company_id, provider, listing_id, arrival);
alter table reservations enable row level security;
create policy res_mgr on reservations for select using (is_manager(company_id));
grant select on reservations to authenticated;

alter table bookings add column if not exists integration_id uuid references integrations(id) on delete cascade;

-- Inhaber sieht Integrationen, aber nie die verschlüsselten Felder über die API
revoke select on integrations from authenticated;
grant select (id, company_id, provider, owner_label, account_id, webhook_token, connected_at, last_sync_at, last_error, active) on integrations to authenticated;
grant insert, update, delete on integrations to authenticated;
