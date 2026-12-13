import { createClient } from "@supabase/supabase-js";
import { SERVICES, type ChecklistRoom, type Service } from "@/lib/catalog";
import { logoUrl } from "@/lib/logo";

export const dynamic = "force-dynamic";

type Status = {
  company: string; logo: string | null; color: string | null; phone: string | null; email: string | null; property: string; address: string; service: Service; date: string; time: string; checkin: string | null; staff: string;
  status: string; started_at: string | null; ended_at: string | null; checklist: ChecklistRoom[]; checks: Record<string, boolean[]>;
  photos: { room: string; path: string }[]; refill: string[] | null; found: string | null; remarks: string | null;
};
const tz = { timeZone: "Europe/Berlin" } as const;
const t = (x: string | null) => (x ? new Date(x).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", ...tz }) : "–");
const d = (x: string) => new Date(x + "T12:00").toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const dur = (a: string | null, b: string | null) => { if (!a) return "–"; const m = Math.round(((b ? new Date(b) : new Date()).getTime() - new Date(a).getTime()) / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} Std. ${m % 60} Min.` : `${m} Min.`; };

/** Öffentlicher, ausführlicher Reinigungsstatus für den Kunden – nur über den geheimen Link. */
export default async function StatusPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data } = await sb.rpc("public_mission_status", { token });
  const s = data as Status | null;
  if (!s) return (
    <div className="app"><div className="bar"><div className="t"><span className="logo">D&amp;D CLEAN</span></div></div>
      <main><h2>Link ungültig</h2><p className="sub">Dieser Einsatz existiert nicht mehr oder der Link ist abgelaufen.</p></main></div>);

  const paths = s.photos.map((p) => p.path);
  const signed = paths.length ? (await sb.storage.from("photos").createSignedUrls(paths, 3600)).data ?? [] : [];
  const photosOf = (room: string) => s.photos.filter((p) => p.room === room).map((p) => signed.find((x) => x.path === p.path)?.signedUrl).filter(Boolean) as string[];
  const total = s.checklist.reduce((n, r) => n + r.items.length, 0);
  const doneN = s.checklist.reduce((n, r) => n + (s.checks[r.key] ?? []).filter(Boolean).length, 0);
  const phase = s.status === "done" ? 2 : s.status === "running" ? 1 : 0;
  const pct = total ? Math.round(doneN / total * 100) : 0;

  return (
    <div className="app status-page">
      {phase < 2 && <meta httpEquiv="refresh" content="15" />}
      <div className="bar" style={s.color ? { background: s.color } : undefined}>
        <div className="t" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {s.logo && <img className="cologo" src={logoUrl(s.logo)!} alt="" />}
          <div><small>Reinigungsbericht</small><span className="logo" style={{ color: "#fff" }}>{s.company}</span></div></div>
        {phase === 1 && <span className="timer">● LIVE</span>}</div>
      <main>
        <h2>{s.property}</h2>
        <p className="sub">{s.address} · {SERVICES[s.service].name}</p>

        <div className={`trk-hero ph${phase}`}>
          <div className="ring" style={{ ["--p" as string]: phase === 2 ? 100 : pct }}><b>{phase === 2 ? "✓" : `${pct}%`}</b></div>
          <div><b>{["Reinigung geplant", "Reinigung läuft", "Reinigung abgeschlossen"][phase]}</b>
            <small>{phase === 0 ? `${d(s.date)}, ${s.time.slice(0, 5)} Uhr · Reinigungskraft: ${s.staff}` : `${doneN} von ${total} Aufgaben erledigt · ${s.photos.length} Fotos`}</small></div>
        </div>

        <div className="report">
          <div className="facts">
            <div><small>Datum</small><b style={{ fontSize: 15 }}>{new Date(s.date + "T12:00").toLocaleDateString("de-DE")}</b></div>
            <div><small>Beginn – Ende</small><b style={{ fontSize: 15 }}>{t(s.started_at)} – {phase === 2 ? t(s.ended_at) : "…"}</b></div>
            <div><small>Dauer</small><b style={{ fontSize: 15 }}>{dur(s.started_at, s.ended_at)}</b></div>
          </div>
          <div className="rsec" style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <span>Reinigungskraft: <b>{s.staff || "–"}</b></span>
            {s.checkin && <span>Gast-Check-in: <b>{s.checkin.slice(0, 5)} Uhr</b></span>}
          </div>

          {s.checklist.map((r) => {
            const c = s.checks[r.key] ?? []; const n = c.filter(Boolean).length; const ph = photosOf(r.key);
            return (
              <details className="rsec room" key={r.key} open={phase === 2 || n > 0}>
                <summary><h4><span>{r.icon} {r.name}</span><span style={{ color: n === r.items.length ? "var(--ok)" : "var(--muted)" }}>{n === r.items.length ? "✓ " : ""}{n}/{r.items.length}</span></h4></summary>
                <ul className="tasks">{r.items.map((it, i) => <li key={i} className={c[i] ? "y" : ""}><span aria-hidden="true">{c[i] ? "✓" : "○"}</span>{it}<span className="sr">{c[i] ? " – erledigt" : " – offen"}</span></li>)}</ul>
                {!!ph.length && <div className="photos">{ph.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt={`Foto ${r.name}`} /></a>)}</div>}
              </details>);
          })}

          {phase === 2 && (s.refill?.length || s.found || s.remarks) ? (
            <div className="rsec"><h4>Hinweise der Reinigungskraft</h4>
              {!!s.refill?.length && <p style={{ margin: "4px 0" }}><b>Bitte nachfüllen:</b> {s.refill.join(", ")}</p>}
              {s.found && <p style={{ margin: "4px 0" }}><b>Fundsache:</b> {s.found}</p>}
              {s.remarks && <p style={{ margin: "4px 0" }}><b>Anmerkung:</b> {s.remarks}</p>}
            </div>) : null}
        </div>
        <p className="hint" style={{ textAlign: "center", marginTop: 20 }}>{phase < 2 ? "Diese Seite aktualisiert sich automatisch alle 15 Sekunden." : `Bericht erstellt von ${s.company}.`}
          {(s.phone || s.email) && <><br />Fragen? {s.phone && <a className="ghost" href={`tel:${s.phone}`}>{s.phone}</a>}{s.phone && s.email && " · "}{s.email && <a className="ghost" href={`mailto:${s.email}`}>{s.email}</a>}</>}</p>
      </main>
    </div>
  );
}
