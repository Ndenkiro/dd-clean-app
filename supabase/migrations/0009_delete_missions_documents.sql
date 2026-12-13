-- Löschen von Einsätzen und (eingeschränkt) von Dokumenten

-- Einsatz löschen: Manager; nicht, wenn schon abgerechnet. Gibt die Foto-/Unterschriftspfade zurück (App löscht die Dateien).
create or replace function delete_mission(c uuid, mid uuid) returns text[]
language plpgsql security definer set search_path = public as $$
declare m missions; paths text[];
begin
  if not is_manager(c) then raise exception 'not allowed'; end if;
  select * into m from missions where id = mid and company_id = c;
  if m.id is null then raise exception 'not found'; end if;
  if m.billed_invoice_id is not null or m.billed_staff_doc_id is not null then raise exception 'billed'; end if;
  select coalesce(array_agg(storage_path), '{}') into paths from mission_photos where mission_id = mid;
  if m.signature_path is not null then paths := paths || m.signature_path; end if;
  update inbound_mails set mission_id = null where mission_id = mid;
  delete from missions where id = mid;   -- mission_photos per cascade
  return paths;
end $$;

-- Dokument löschen (nur Inhaber):
--  • Stundennachweis: jederzeit (internes Dokument), solange nicht storniert
--  • Rechnung / Gutschrift: nur das jüngste Dokument seiner Nummernkreis-Reihe und höchstens 24 h alt → Zähler wird zurückgesetzt, keine Lücke
--  • Storno-Dokumente: nie
create or replace function delete_document(c uuid, p_doc uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d documents; y int; lastno int; mynum int;
begin
  if not is_owner(c) then raise exception 'not allowed'; end if;
  select * into d from documents where id = p_doc and company_id = c;
  if d.id is null then raise exception 'not found'; end if;
  if d.kind = 'cancellation' or d.cancelled_by_document_id is not null then raise exception 'not deletable'; end if;
  if d.kind in ('invoice','credit_note') then
    if d.created_at < now() - interval '24 hours' then raise exception 'too old'; end if;
    y := extract(year from d.created_at);
    mynum := split_part(d.number, '-', 3)::int;
    select last_no into lastno from doc_counters where company_id = c and kind = d.kind and year = y for update;
    if lastno is distinct from mynum then raise exception 'not last'; end if;
    update doc_counters set last_no = last_no - 1 where company_id = c and kind = d.kind and year = y;
  end if;
  update missions set billed_invoice_id = null where billed_invoice_id = d.id;
  update missions set billed_staff_doc_id = null where billed_staff_doc_id = d.id;
  delete from documents where id = d.id;
end $$;

grant execute on function delete_mission(uuid,uuid), delete_document(uuid,uuid) to authenticated;

-- Löschen der Dateien im Storage durch Manager erlauben
drop policy if exists st_delete on storage.objects;
create policy st_delete on storage.objects for delete to authenticated using (
  bucket_id in ('photos','signatures') and my_role(((storage.foldername(name))[1])::uuid) in ('owner','admin'));
