import type { ChecklistRoom } from "./catalog";

export type MissionRow = {
  id: string; scheduled_date: string; scheduled_time: string; status: string; staff_user_id: string | null;
  checklist: ChecklistRoom[]; checks: Record<string, boolean[]>; started_at: string | null; ended_at: string | null;
};
export const progress = (m: Pick<MissionRow, "checklist" | "checks">) => {
  const total = m.checklist.reduce((n, r) => n + r.items.length, 0);
  const done = m.checklist.reduce((n, r) => n + (m.checks?.[r.key] ?? []).filter(Boolean).length, 0);
  return { total, done, pct: total ? Math.round(done / total * 100) : 0 };
};
export const dayLabel = (d: string) => {
  const t = new Date(); const iso = (x: Date) => x.toISOString().slice(0, 10);
  if (d === iso(t)) return "Heute";
  if (d === iso(new Date(t.getTime() + 864e5))) return "Morgen";
  return new Date(d + "T12:00").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" });
};
export const hm = (t: string | null) => (t ? t.slice(0, 5) : "");
export const clock = (ts: string | null) => ts ? new Date(ts).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }) : "–";
export function StatusPill({ m }: { m: MissionRow }) {
  if (m.status === "done") return <span className="pill ok">Erledigt {clock(m.ended_at)}</span>;
  if (m.status === "running") { const p = progress(m); return <span className="pill warn live">Läuft · {p.done}/{p.total}</span>; }
  if (m.status === "cancelled") return <span className="pill grey">Storniert</span>;
  return <span className="pill">Geplant</span>;
}

/** Nicht erledigte Einsätze verschwinden 2 Tage nach dem geplanten Datum aus allen Listen (bleiben in der Datenbank). */
export const STALE_DAYS = 2;
export const staleCutoff = () => new Date(Date.now() - STALE_DAYS * 864e5).toISOString().slice(0, 10);
