-- 1) Fotos sind optional: Abschluss nur noch, wenn alle Aufgaben abgehakt sind.
create or replace function finish_mission(mid uuid, sig text, p_refill text[], p_found text, p_remarks text, p_handover text) returns void
language plpgsql security definer set search_path = public as $$
declare m missions; r jsonb; missing text;
begin
  select * into m from missions where id = mid and staff_user_id = auth.uid() and status = 'running';
  if m.id is null then raise exception 'not allowed'; end if;
  for r in select * from jsonb_array_elements(m.checklist) loop
    if exists (select 1 from generate_series(0, jsonb_array_length(r->'items')-1) g
               where coalesce((m.checks->(r->>'key')->>g)::boolean, false) = false) then
      missing := r->>'name'; exit;
    end if;
  end loop;
  if missing is not null then raise exception 'incomplete: %', missing; end if;
  update missions set status = 'done', ended_at = now(), signature_path = sig, refill = coalesce(p_refill,'{}'),
    found_items = nullif(p_found,''), remarks = nullif(p_remarks,''), handover = nullif(p_handover,'')
  where id = mid;
end $$;

-- 2) Ausführlicher Live-Status für den Kunden (über geheimen Token)
create or replace function public_mission_status(token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'company', c.name,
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

-- Fotos eines Einsatzes dürfen über den Kundenlink angezeigt werden.
-- Die Dateipfade enthalten zufällige UUIDs und werden nur über den geheimen Token herausgegeben.
create or replace function photo_is_shareable(obj text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from mission_photos ph join missions m on m.id = ph.mission_id
                 where ph.storage_path = obj and m.status in ('running','done'))
$$;
grant execute on function photo_is_shareable(text) to anon, authenticated;
drop policy if exists st_share on storage.objects;
create policy st_share on storage.objects for select to anon using (bucket_id = 'photos' and photo_is_shareable(name));
