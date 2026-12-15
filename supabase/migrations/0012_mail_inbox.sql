-- E-Mail-Eingang: Postfächer per IMAP abrufen, Anfragen per KI auswerten, Einsätze vorschlagen/anlegen

create table if not exists mail_accounts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  label text not null,
  host text not null,
  port int not null default 993,
  username text not null,
  password_enc text not null,          -- AES-256-GCM (INTEGRATION_KEY im .env des Servers)
  folder text not null default 'INBOX',
  last_uid bigint,
  uid_validity bigint,
  last_poll_at timestamptz,
  last_error text,
  auto_plan boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table mail_accounts enable row level security;
create policy ma_owner on mail_accounts for all using (is_owner(company_id)) with check (is_owner(company_id));
grant select (id, company_id, label, host, port, username, folder, last_poll_at, last_error, auto_plan, active, created_at) on mail_accounts to authenticated;
grant update (auto_plan, active) on mail_accounts to authenticated;
grant delete on mail_accounts to authenticated;

alter table inbound_mails
  add column if not exists account_id uuid references mail_accounts(id) on delete set null,
  add column if not exists message_id text,
  add column if not exists property_id uuid references properties(id) on delete set null;
create unique index if not exists inbound_mails_msgid on inbound_mails(company_id, message_id) where message_id is not null;
create index if not exists inbound_mails_status on inbound_mails(company_id, status, received_at desc);
