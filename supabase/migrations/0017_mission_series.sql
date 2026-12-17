-- Wiederkehrende Einsätze (Unterhaltsreinigung: z. B. jeden Mo + Do, alle 2 Wochen)
create table if not exists mission_series (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  property_id uuid not null references properties(id) on delete cascade,
  staff_user_id uuid references auth.users(id),
  weekdays int[] not null check (array_length(weekdays, 1) between 1 and 7 and weekdays <@ array[1,2,3,4,5,6,7]),
  scheduled_time time not null,
  interval_weeks int not null default 1 check (interval_weeks between 1 and 8),
  start_date date not null,
  end_date date,
  note text,
  active boolean not null default true,
  generated_until date,                -- bis hierhin wurden Termine erzeugt (abgesagte/gelöschte kommen nicht wieder)
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists mission_series_company on mission_series(company_id, active);
alter table mission_series enable row level security;
create policy ms_mgr on mission_series for all using (is_manager(company_id)) with check (is_manager(company_id));
grant select, insert, update, delete on mission_series to authenticated;
grant all on mission_series to service_role;
