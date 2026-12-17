-- Eingang: nur E-Mails bestimmter Absender auswerten (Standard: Smoobu + Hostaway)
alter table mail_accounts add column if not exists sender_filter text[] not null default '{smoobu,hostaway}';
grant select (sender_filter) on mail_accounts to authenticated;
grant update (sender_filter) on mail_accounts to authenticated;

-- Bereits eingegangene Fremd-Mails (TikTok usw.) aus dem Eingang nehmen
update inbound_mails set status = 'ignored', outcome = 'Absender nicht im Filter (nur Smoobu/Hostaway)'
where status = 'new' and account_id is not null
  and coalesce(from_address,'') || ' ' || coalesce(from_name,'') !~* '(smoobu|hostaway)';
