-- Firmenprofil: Logo, Kontakt, Steuer- und Bankdaten

alter table companies
  add column if not exists street text,
  add column if not exists zip text,
  add column if not exists city text,
  add column if not exists phone text,
  add column if not exists email text,
  add column if not exists website text,
  add column if not exists vat_id text,
  add column if not exists register_no text,
  add column if not exists iban text,
  add column if not exists bic text,
  add column if not exists bank text,
  add column if not exists logo_path text,
  add column if not exists brand_color text,
  add column if not exists payment_days int not null default 14 check (payment_days between 0 and 90),
  add column if not exists invoice_note text;

-- Bisherige einzeilige Adresse in Straße übernehmen
update companies set street = address where street is null and address is not null;

-- Profildaten werden bei jedem neuen Dokument automatisch mitgespeichert (bestehende Schlüssel bleiben)
create or replace function documents_snapshot() returns trigger
language plpgsql security definer set search_path = public as $$
declare co companies;
begin
  select * into co from companies where id = new.company_id;
  new.company_snapshot := jsonb_strip_nulls(jsonb_build_object(
      'name', co.name,
      'address', coalesce(nullif(concat_ws(', ', co.street, nullif(concat_ws(' ', co.zip, co.city), '')), ''), co.address),
      'tax_no', co.tax_no, 'vat_id', co.vat_id, 'register_no', co.register_no, 'small_business', co.small_business,
      'phone', co.phone, 'email', co.email, 'website', co.website,
      'iban', co.iban, 'bic', co.bic, 'bank', co.bank, 'logo_path', co.logo_path, 'brand_color', co.brand_color,
      'payment_days', co.payment_days, 'invoice_note', co.invoice_note))
    || coalesce(new.company_snapshot, '{}'::jsonb)
    || case when new.cancels_document_id is null
            then jsonb_strip_nulls(jsonb_build_object('name', co.name,
                   'address', coalesce(nullif(concat_ws(', ', co.street, nullif(concat_ws(' ', co.zip, co.city), '')), ''), co.address)))
            else '{}'::jsonb end;
  return new;
end $$;
drop trigger if exists documents_snapshot on documents;
create trigger documents_snapshot before insert on documents for each row execute function documents_snapshot();

-- Logo im Kunden-Live-Link
create or replace function public_mission_status(token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'company', c.name, 'logo', c.logo_path, 'color', c.brand_color, 'phone', c.phone, 'email', c.email,
    'property', p.name, 'address', p.address, 'service', m.service,
    'date', m.scheduled_date, 'time', m.scheduled_time, 'checkin', m.guest_checkin,
    'staff', split_part(coalesce(mem.display_name,''),' ',1),
    'status', m.status, 'started_at', m.started_at, 'ended_at', m.ended_at,
    'checklist', m.checklist, 'checks', m.checks,
    'photos', coalesce((select jsonb_agg(jsonb_build_object('room', ph.room_key, 'path', ph.storage_path) order by ph.created_at)
                        from mission_photos ph where ph.mission_id = m.id), '[]'::jsonb),
    'refill', case when m.status = 'done' then to_jsonb(m.refill) end,
    'found', case when m.status = 'done' then m.found_items end,
    'remarks', case when m.status = 'done' then m.remarks end)
  from missions m
  join properties p on p.id = m.property_id
  join companies c on c.id = m.company_id
  left join members mem on mem.user_id = m.staff_user_id and mem.company_id = m.company_id
  where m.status_token = token and m.status <> 'cancelled' and c.blocked_at is null
    and (m.status_token_expires is null or m.status_token_expires > now())
$$;
grant execute on function public_mission_status(text) to anon, authenticated;

-- Öffentlicher Bucket für Logos: <company_id>/logo-….png – schreiben nur der Inhaber
insert into storage.buckets (id, name, public) values ('logos','logos',true) on conflict (id) do update set public = true;
drop policy if exists logo_read on storage.objects;
drop policy if exists logo_write on storage.objects;
drop policy if exists logo_delete on storage.objects;
create policy logo_read on storage.objects for select using (bucket_id = 'logos');
create policy logo_write on storage.objects for insert to authenticated with check (
  bucket_id = 'logos' and is_owner(((storage.foldername(name))[1])::uuid));
create policy logo_delete on storage.objects for delete to authenticated using (
  bucket_id = 'logos' and is_owner(((storage.foldername(name))[1])::uuid));
