-- Push-Benachrichtigungen für die Mitarbeiter-App
create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
alter table push_subscriptions enable row level security;
create policy ps_own on push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on push_subscriptions to authenticated;
grant all on push_subscriptions to service_role;

-- Wann die Reinigungskraft über den Einsatz benachrichtigt wurde (null = noch offen)
alter table missions add column if not exists notified_at timestamptz;
update missions set notified_at = now() where notified_at is null;  -- Bestand nicht nachträglich melden
create index if not exists missions_notify on missions(staff_user_id) where notified_at is null;
