-- Tabellenrechte für die Data API. Neue Supabase-Projekte geben Tabellen nicht mehr automatisch frei.
-- Wer welche ZEILEN sieht, regelt weiterhin Row Level Security (alle Tabellen haben RLS aktiv).
grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on
  companies, members, clients, properties, missions, mission_photos,
  documents, inbound_mails, integrations, listing_links, bookings,
  platform_admins, platform_settings, platform_invoices
to authenticated;
-- Zähler werden nur über security-definer-Funktionen geschrieben
revoke all on doc_counters, platform_counters from anon, authenticated;

grant execute on all functions in schema public to authenticated;
grant execute on function public_mission_status(text) to anon;

-- Künftige Tabellen/Funktionen automatisch für angemeldete Benutzer freigeben (RLS bleibt Pflicht)
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;
