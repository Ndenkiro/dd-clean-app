import { createClient } from "@supabase/supabase-js";
import { SERVICES, type ChecklistRoom, type Service } from "@/lib/catalog";

export const dynamic = "force-dynamic";

/** Öffentlicher Live-Status für Kunden – nur über geheimen Token, kein Login. */
export default async function Status({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data } = await sb.rpc("public_mission_status", { token });
  const d = data as null | { property: string; address: string; service: Service; date: string; time: string; checkin: string | null; staff: string;
    status: string; started_at: string | null; ended_at: string | null; checklist: ChecklistRoom[]; checks: Record<string, boolean[]> };
  if (!d) return <div className="app"><div className="bar"><div className="t"><span className="logo">D&amp;D CLEAN</span></div></div>
    <main><h2>Link ungültig</h2><p className="sub">Dieser Einsatz existiert nicht mehr oder der Link ist abgelaufen.</p></main></div>;
  const total = d.checklist.reduce((n, r) => n + r.items.length, 0);
  const done = d.checklist.reduce((n, r) => n + (d.checks[r.key] ?? []).filter(Boolean).length, 0);
  const phase = d.status === "done" ? 2 : d.status === "running" ? 1 : 0, pct = total ? Math.round(done / total * 100) : 0;
  const t = (x: string | null) => x ? new Date(x).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }) : "–";
  return (
    <div className="app">
      {phase < 2 && <meta httpEquiv="refresh" content="10" />}
      <div className="bar"><div className="t"><small>Live-Status</small><span className="logo">D&amp;D CLEAN</span></div>{phase === 1 && <span className="timer">● LIVE</span>}</div>
      <main>
        <h2>{d.property}</h2><p className="sub">{d.address} · {SERVICES[d.service].name}</p>
        <div className={`trk-hero ph${phase}`}>
          <div className="ring" style={{ ["--p" as string]: phase === 2 ? 100 : pct }}><b>{phase === 2 ? "✓" : `${pct}%`}</b></div>
          <div><b>{["Reinigung geplant", "Reinigung läuft", "Fertig – bereit für Ihre Gäste"][phase]}</b>
            <small>{phase === 0 ? `${d.staff} kommt am ${new Date(d.date).toLocaleDateString("de-DE")} um ${d.time.slice(0, 5)} Uhr.` : phase === 1 ? `${done} von ${total} Aufgaben erledigt` : `Alle ${total} Aufgaben erledigt`}</small></div>
        </div>
        <ol className="trk">{[["Geplant", `${new Date(d.date).toLocaleDateString("de-DE")}, ${d.time.slice(0, 5)} Uhr`], ["Reinigung läuft", d.started_at ? `seit ${t(d.started_at)}` : "–"],
          ["Fertig", d.ended_at ? `um ${t(d.ended_at)}` : d.checkin ? `vor Gast-Check-in ${d.checkin.slice(0, 5)}` : "–"]].map(([a, b], i) =>
          <li key={a} className={i < phase ? "done" : i === phase ? "now" : ""}><span /><div><b>{a}</b><small>{b}</small></div></li>)}</ol>
        <div className="trk-rooms">{d.checklist.map((r) => { const n = (d.checks[r.key] ?? []).filter(Boolean).length;
          return <div key={r.key} className={`trk-r ${n === r.items.length ? "ok" : ""}`}><span>{r.icon} {r.name}</span><span className="bar-mini"><i style={{ width: `${Math.round(n / r.items.length * 100)}%` }} /></span><small>{n}/{r.items.length}</small></div>; })}</div>
        <p className="hint" style={{ textAlign: "center", marginTop: 24 }}>Diese Seite aktualisiert sich automatisch.</p>
      </main>
    </div>
  );
}
