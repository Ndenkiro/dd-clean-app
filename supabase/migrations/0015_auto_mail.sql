-- Automatischer Versand: Reinigungsberichte + Rechnungen per E-Mail an Kunden
alter table companies
  add column if not exists auto_send_reports boolean not null default true,
  add column if not exists auto_send_invoices boolean not null default true;
alter table mail_accounts
  add column if not exists smtp_host text,
  add column if not exists smtp_port int;
grant select (smtp_host, smtp_port) on mail_accounts to authenticated;
grant update (smtp_host, smtp_port) on mail_accounts to authenticated;
alter table missions add column if not exists report_sent_at timestamptz;
alter table documents
  add column if not exists share_token text unique default md5(random()::text || clock_timestamp()::text) || md5(random()::text),
  add column if not exists sent_at timestamptz,
  add column if not exists send_error text;
update documents set share_token = md5(random()::text || clock_timestamp()::text) || md5(random()::text) where share_token is null;

-- Öffentliche Ansicht einer Rechnung per geheimem Link (nur Kundenrechnungen/Stornos)
create or replace function public_document(token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(d) - 'share_token' - 'created_by' - 'staff_user_id' - 'send_error'
  from documents d where d.share_token = token and d.kind in ('invoice','cancellation') and length(token) >= 32
$$;
grant execute on function public_document(text) to anon, authenticated;
