-- Plattform-Admin (Super-Admin): verwaltet alle Firmen (Inhaber), sperrt/löscht sie und stellt ihnen Rechnungen.
-- Zugriff ausschließlich über security-definer-Funktionen, die is_platform_admin() prüfen.

create table platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table platform_admins enable row level security;
create policy pa_self on platform_admins for select using (user_id = auth.uid());

create or replace function is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_admins where user_id = auth.uid())
$$;
grant execute on function is_platform_admin() to authenticated;

alter table companies add column if not exists blocked_at timestamptz;
alter table companies add column if not exists plan text not null default 'trial';

-- Plattform-Admin sieht alle Firmen
create policy co_platform on companies for select using (is_platform_admin());

-- Stammdaten des Plattform-Betreibers (Rechnungsaussteller)
create table platform_settings (
  id boolean primary key default true check (id),
  name text not null default 'D&D Clean',
  address text,
  tax_no text,
  small_business boolean not null default true,
  iban text
);
insert into platform_settings default values on conflict do nothing;
alter table platform_settings enable row level security;
create policy ps_admin on platform_settings for all using (is_platform_admin()) with check (is_platform_admin());

-- Rechnungen an Firmen (Abo/Lizenz). Nie löschen – Storno = eigene Rechnung.
create table platform_invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  company_id uuid references companies(id) on delete set null,
  company_name text not null,
  company_address text,
  description text not null,
  period_from date not null,
  period_to date not null,
  net numeric(12,2) not null,
  vat numeric(12,2) not null default 0,
  gross numeric(12,2) not null,
  issuer jsonb not null,
  cancels_id uuid references platform_invoices(id),
  cancelled_by_id uuid references platform_invoices(id),
  created_at timestamptz not null default now()
);
alter table platform_invoices enable row level security;
create policy pi_admin on platform_invoices for all using (is_platform_admin()) with check (is_platform_admin());
create policy pi_owner on platform_invoices for select using (company_id is not null and is_owner(company_id));

create table platform_counters (year int primary key, last_no int not null default 0);
alter table platform_counters enable row level security;

-- ---------- Funktionen ----------
create or replace function admin_companies()
returns table (id uuid, name text, created_at timestamptz, blocked_at timestamptz, plan text,
               owner_name text, owner_email text, members int, properties int, missions int, invoiced numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'not allowed'; end if;
  return query
  select c.id, c.name, c.created_at, c.blocked_at, c.plan,
    (select m.display_name from members m where m.company_id = c.id and m.role = 'owner' order by m.created_at limit 1),
    (select m.email from members m where m.company_id = c.id and m.role = 'owner' order by m.created_at limit 1),
    (select count(*)::int from members m where m.company_id = c.id),
    (select count(*)::int from properties p where p.company_id = c.id and p.archived_at is null),
    (select count(*)::int from missions x where x.company_id = c.id),
    (select coalesce(sum(i.gross),0) from platform_invoices i where i.company_id = c.id)
  from companies c order by c.created_at desc;
end $$;

create or replace function admin_set_blocked(c uuid, blocked boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'not allowed'; end if;
  update companies set blocked_at = case when blocked then now() else null end where id = c;
end $$;

create or replace function admin_set_plan(c uuid, p text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'not allowed'; end if;
  update companies set plan = p where id = c;
end $$;

-- Löscht Firma inkl. aller Daten (Objekte, Einsätze, Mitglieder …). Benutzerkonten selbst bleiben bestehen.
create or replace function admin_delete_company(c uuid, confirm_name text) returns void
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  if not is_platform_admin() then raise exception 'not allowed'; end if;
  select name into n from companies where id = c;
  if n is null then raise exception 'not found'; end if;
  if n <> confirm_name then raise exception 'name mismatch'; end if;
  if exists (select 1 from members m join platform_admins a on a.user_id = m.user_id where m.company_id = c and m.user_id = auth.uid())
     and (select count(*) from companies) = 1 then
    raise exception 'last company';
  end if;
  delete from missions where company_id = c;   -- missions → properties ohne cascade
  delete from companies where id = c;
end $$;

create or replace function admin_create_invoice(c uuid, descr text, p_from date, p_to date, net_amount numeric)
returns uuid language plpgsql security definer set search_path = public as $$
declare y int := extract(year from now()); n int; s platform_settings; comp companies; v numeric; inv uuid; owner_addr text;
begin
  if not is_platform_admin() then raise exception 'not allowed'; end if;
  if net_amount <= 0 then raise exception 'amount'; end if;
  select * into s from platform_settings limit 1;
  select * into comp from companies where id = c;
  if comp.id is null then raise exception 'not found'; end if;
  insert into platform_counters(year,last_no) values (y,1)
    on conflict (year) do update set last_no = platform_counters.last_no + 1 returning last_no into n;
  v := case when s.small_business then 0 else round(net_amount * 0.19, 2) end;
  insert into platform_invoices(number, company_id, company_name, company_address, description, period_from, period_to, net, vat, gross, issuer)
  values ('PL-' || y || '-' || lpad(n::text,3,'0'), c, comp.name, comp.address, descr, p_from, p_to,
          round(net_amount,2), v, round(net_amount,2) + v, to_jsonb(s))
  returning id into inv;
  return inv;
end $$;

-- Storno: Gegenrechnung mit negativen Beträgen
create or replace function admin_cancel_invoice(i uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare y int := extract(year from now()); n int; orig platform_invoices; inv uuid;
begin
  if not is_platform_admin() then raise exception 'not allowed'; end if;
  select * into orig from platform_invoices where id = i;
  if orig.id is null or orig.cancelled_by_id is not null or orig.cancels_id is not null then raise exception 'not cancellable'; end if;
  insert into platform_counters(year,last_no) values (y,1)
    on conflict (year) do update set last_no = platform_counters.last_no + 1 returning last_no into n;
  insert into platform_invoices(number, company_id, company_name, company_address, description, period_from, period_to, net, vat, gross, issuer, cancels_id)
  values ('PL-' || y || '-' || lpad(n::text,3,'0'), orig.company_id, orig.company_name, orig.company_address,
          'Storno zu ' || orig.number || ': ' || orig.description, orig.period_from, orig.period_to,
          -orig.net, -orig.vat, -orig.gross, orig.issuer, orig.id)
  returning id into inv;
  update platform_invoices set cancelled_by_id = inv where id = i;
  return inv;
end $$;

grant execute on function admin_companies(), admin_set_blocked(uuid,boolean), admin_set_plan(uuid,text),
  admin_delete_company(uuid,text), admin_create_invoice(uuid,text,date,date,numeric), admin_cancel_invoice(uuid) to authenticated;

-- Gesperrte Firmen: Mitglieder verlieren Zugriff auf alle Firmendaten
create or replace function my_role(c uuid) returns member_role
language sql stable security definer set search_path = public as $$
  select m.role from members m join companies co on co.id = m.company_id
  where m.company_id = c and m.user_id = auth.uid() and m.active and co.blocked_at is null
$$;

-- Dich als Plattform-Admin eintragen (E-Mail anpassen):
-- insert into platform_admins(user_id) select id from auth.users where email = 'romaricdief@yahoo.fr';
