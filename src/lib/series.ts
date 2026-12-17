import type { SupabaseClient } from "@supabase/supabase-js";
import { buildChecklist, type RoomCounts, type Service } from "./catalog";

export const HORIZON_DAYS = 56; // 8 Wochen im Voraus planen
export const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

export type Series = { id: string; company_id: string; property_id: string; staff_user_id: string | null; weekdays: number[];
  scheduled_time: string; interval_weeks: number; start_date: string; end_date: string | null; note: string | null;
  active: boolean; generated_until: string | null };
export const SERIES_COLS = "id,company_id,property_id,staff_user_id,weekdays,scheduled_time,interval_weeks,start_date,end_date,note,active,generated_until";

const D = (iso: string) => new Date(iso + "T00:00:00Z");
const iso = (d: Date) => d.toISOString().slice(0, 10);
const isoDow = (d: Date) => ((d.getUTCDay() + 6) % 7) + 1; // 1=Mo … 7=So
const mondayOf = (d: Date) => new Date(d.getTime() - (isoDow(d) - 1) * 864e5);

/** Termine einer Serie im Fenster (after, until] – reine Datumslogik, testbar. */
export function seriesDates(s: Pick<Series, "weekdays" | "interval_weeks" | "start_date" | "end_date">, after: string | null, today: string, horizonDays = HORIZON_DAYS) {
  const start = D(s.start_date), first = new Date(Math.max(start.getTime(), D(today).getTime(), after ? D(after).getTime() + 864e5 : 0));
  let last = new Date(D(today).getTime() + horizonDays * 864e5);
  if (s.end_date && D(s.end_date) < last) last = D(s.end_date);
  const out: string[] = []; const m0 = mondayOf(start).getTime();
  for (let d = first; d <= last; d = new Date(d.getTime() + 864e5)) {
    const week = Math.round((mondayOf(d).getTime() - m0) / (7 * 864e5));
    if (week % s.interval_weeks === 0 && s.weekdays.includes(isoDow(d))) out.push(iso(d));
  }
  return { dates: out, until: iso(last) };
}

/** Erzeugt fehlende Einsätze einer Serie (Checkliste aus dem aktuellen Objekt). */
export async function generateSeries(sb: SupabaseClient, s: Series, today = new Date().toISOString().slice(0, 10)) {
  if (!s.active) return 0;
  const { dates, until } = seriesDates(s, s.generated_until, today);
  if (until <= (s.generated_until ?? "")) return 0;
  const { data: p } = await sb.from("properties").select("rooms,service,archived_at").eq("id", s.property_id).single();
  if (!p || p.archived_at) { await sb.from("mission_series").update({ active: false }).eq("id", s.id); return 0; }
  const checklist = buildChecklist(p.rooms as RoomCounts, p.service as Service);
  const checks = Object.fromEntries(checklist.map((r) => [r.key, r.items.map(() => false)]));
  if (dates.length) {
    const { data: exist } = await sb.from("missions").select("source_ref").eq("company_id", s.company_id).eq("source", "series").like("source_ref", `${s.id}:%`);
    const have = new Set((exist ?? []).map((e) => e.source_ref));
    const rows = dates.filter((d) => !have.has(`${s.id}:${d}`)).map((d) => ({
      company_id: s.company_id, property_id: s.property_id, staff_user_id: s.staff_user_id, scheduled_date: d, scheduled_time: s.scheduled_time,
      service: p.service, checklist, checks, note: s.note, source: "series", source_ref: `${s.id}:${d}` }));
    if (rows.length) { const { error } = await sb.from("missions").insert(rows); if (error) throw new Error(error.message); }
  }
  await sb.from("mission_series").update({ generated_until: until }).eq("id", s.id);
  return dates.length;
}
