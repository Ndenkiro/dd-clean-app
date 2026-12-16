-- SaaS-Abo über Stripe: 30 Tage Testphase, danach Abo nötig (außer billing_exempt, z. B. eigene Firma)
alter table companies
  add column if not exists billing_exempt boolean not null default false,
  add column if not exists trial_ends_at timestamptz not null default (now() + interval '30 days'),
  add column if not exists stripe_customer_id text unique,
  add column if not exists stripe_subscription_id text,
  add column if not exists sub_status text,            -- Stripe: trialing, active, past_due, canceled, unpaid, incomplete …
  add column if not exists current_period_end timestamptz,
  add column if not exists cancel_at_period_end boolean not null default false;

-- Inhaber dürfen ihr Profil ändern, aber nie Abo-/Sperrfelder (nur Webhook/Service-Role, Plattform-Admin, Funktionen)
create or replace function protect_billing_columns() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated','anon') and not is_platform_admin() and
     (new.billing_exempt, new.trial_ends_at, new.stripe_customer_id, new.stripe_subscription_id, new.sub_status,
      new.current_period_end, new.cancel_at_period_end, new.plan, new.blocked_at)
     is distinct from
     (old.billing_exempt, old.trial_ends_at, old.stripe_customer_id, old.stripe_subscription_id, old.sub_status,
      old.current_period_end, old.cancel_at_period_end, old.plan, old.blocked_at) then
    raise exception 'billing fields are read-only';
  end if;
  return new;
end $$;
drop trigger if exists companies_protect_billing on companies;
create trigger companies_protect_billing before update on companies for each row execute function protect_billing_columns();

-- Plattform-Admin: Firma vom Abo befreien
create or replace function admin_set_exempt(c uuid, v boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'not allowed'; end if;
  update companies set billing_exempt = v where id = c;
end $$;
grant execute on function admin_set_exempt(uuid, boolean) to authenticated;

-- Admin-Liste um Abo-Infos erweitern
drop function if exists admin_companies();
create function admin_companies()
returns table (id uuid, name text, created_at timestamptz, blocked_at timestamptz, plan text,
               owner_name text, owner_email text, members int, properties int, missions int, invoiced numeric,
               billing_exempt boolean, trial_ends_at timestamptz, sub_status text)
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
    (select coalesce(sum(i.gross),0) from platform_invoices i where i.company_id = c.id),
    c.billing_exempt, c.trial_ends_at, c.sub_status
  from companies c order by c.created_at desc;
end $$;
grant execute on function admin_companies() to authenticated;
