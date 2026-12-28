-- Eigenes Profil (Reinigungskraft, Admin, Kunde): Kontakt, Anschrift, Bank, Steuer (für Gutschriften)
alter table members
  add column if not exists phone text,
  add column if not exists street text,
  add column if not exists zip text,
  add column if not exists city text,
  add column if not exists iban text,
  add column if not exists tax_no text,
  add column if not exists vat_id text;

-- Nur die eigenen Profilfelder ändern (in allen eigenen Mitgliedschaften), nie Rolle/Stundensatz/Status
create or replace function update_my_profile(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare n text := nullif(trim(p->>'display_name'), '');
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  if n is null or length(n) > 80 then raise exception 'name required'; end if;
  update members set
    display_name = n,
    phone  = left(nullif(trim(p->>'phone'), ''), 40),
    street = left(nullif(trim(p->>'street'), ''), 120),
    zip    = left(nullif(trim(p->>'zip'), ''), 10),
    city   = left(nullif(trim(p->>'city'), ''), 80),
    iban   = left(nullif(upper(replace(p->>'iban', ' ', '')), ''), 34),
    tax_no = left(nullif(trim(p->>'tax_no'), ''), 30),
    vat_id = left(nullif(upper(replace(p->>'vat_id', ' ', '')), ''), 20)
  where user_id = auth.uid();
end $$;
grant execute on function update_my_profile(jsonb) to authenticated;

-- Stundennachweise/Gutschriften: Anschrift, Steuernummer und IBAN der Reinigungskraft übernehmen
create or replace function documents_staff_snapshot() returns trigger
language plpgsql security definer set search_path = public as $$
declare mem members;
begin
  if new.staff_user_id is not null and new.kind in ('timesheet','credit_note') then
    select * into mem from members where company_id = new.company_id and user_id = new.staff_user_id;
    if mem.user_id is not null then
      if new.recipient_address is null and coalesce(mem.street, mem.city) is not null then
        new.recipient_address := concat_ws(', ', mem.street, nullif(concat_ws(' ', mem.zip, mem.city), ''));
      end if;
      new.company_snapshot := new.company_snapshot || jsonb_strip_nulls(jsonb_build_object(
        'staff_tax_no', mem.tax_no, 'staff_vat_id', mem.vat_id, 'staff_iban', mem.iban));
    end if;
  end if;
  return new;
end $$;
drop trigger if exists documents_staff_snapshot on documents;
create trigger documents_staff_snapshot before insert on documents for each row execute function documents_staff_snapshot();
