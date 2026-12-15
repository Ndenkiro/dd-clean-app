import Link from "next/link";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { SERVICES, eur, type Service } from "@/lib/catalog";
import { StatusPill, dayLabel, hm, progress, type MissionRow } from "@/lib/missions";
import RequestForm from "./RequestForm";

const day = (d: string) => new Date(d.length === 10 ? d + "T12:00" : d).toLocaleDateString("de-DE");

export default async function KundenPortal() {
  const s = await requireSession(["client"]);
  const sb = await supabaseServer();
  const today = new Date().toISOString().slice(0, 10);
  const cols = "id,scheduled_date,scheduled_time,status,staff_user_id,checklist,checks,started_at,ended_at,status_token,service,property_id,guest_checkin";
  const [{ data: props }, { data: upcoming }, { data: done }, { data: docs }, { data: reqs }] = await Promise.all([
    sb.from("properties").select("id,name,address,service").is("archived_at", null).order("name"),
    sb.from("missions").select(cols).in("status", ["planned", "running"]).gte("scheduled_date", today).order("scheduled_date").order("scheduled_time").limit(20),
    sb.from("missions").select(cols).eq("status", "done").order("ended_at", { ascending: false }).limit(20),
    sb.from("documents").select("id,number,kind,gross,period_from,period_to,created_at,cancelled_by_document_id").in("kind", ["invoice", "cancellation"]).order("created_at", { ascending: false }).limit(20),
    sb.rpc("my_requests"),
  ]);
  type M = MissionRow & { status_token: string; service: Service; property_id: string; guest_checkin: string | null };
  const pname = (id: string) => props?.find((p) => p.id === id)?.name ?? "Objekt";
  const pendingReqs = ((reqs ?? []) as { id: string; received_at: string; property: string; status: string; outcome: string | null }[]).filter((r) => r.status === "new");
  return (
    <main className="enter">
      <h2>Guten Tag, {s.name}</h2>
      <p className="sub">Ihr Kundenportal bei {s.companyName}: Termine, Reinigungsberichte mit Fotos und Rechnungen.</p>
      <div className="kpis">
        <div className="kpi"><small>Nächste Reinigung</small><b style={{ fontSize: 18 }}>{upcoming?.[0] ? `${dayLabel(upcoming[0].scheduled_date)} ${hm(upcoming[0].scheduled_time)}` : "–"}</b></div>
        <div className="kpi"><small>Objekte</small><b>{props?.length ?? 0}</b></div>
        <div className="kpi"><small>Berichte</small><b>{done?.length ?? 0}</b></div>
        <div className="kpi accent"><small>Rechnungen</small><b>{docs?.filter((d) => d.kind === "invoice").length ?? 0}</b></div>
      </div>
      <div className="cols">
        <section>
          <div className="sec-h"><h3>Nächste Reinigungen</h3><small>{upcoming?.length ?? 0}</small></div>
          {upcoming?.length ? (upcoming as M[]).map((m) => (
            <a key={m.id} className="job" style={{ textDecoration: "none", color: "inherit" }} href={`/status/${m.status_token}`}>
              <div className="row"><h3>{pname(m.property_id)}</h3><span className="time">{dayLabel(m.scheduled_date)} {hm(m.scheduled_time)}</span></div>
              <p>{SERVICES[m.service].name}{m.guest_checkin ? ` · Gast-Check-in ${hm(m.guest_checkin)}` : ""}{m.status === "running" ? ` · ${progress(m).pct} % erledigt` : ""}</p>
              <StatusPill m={m} /> <span className="ghost" style={{ marginLeft: 8, fontSize: 14 }}>Live verfolgen ›</span>
            </a>)) : <div className="empty">Keine Termine geplant.</div>}
          {!!pendingReqs.length && <p className="hint">⏳ {pendingReqs.length} Anfrage(n) werden gerade geprüft.</p>}
          <RequestForm props={(props ?? []).map((p) => ({ id: p.id, name: p.name }))} />
        </section>
        <section>
          <div className="sec-h"><h3>Reinigungsberichte</h3><small>{done?.length ?? 0}</small></div>
          {done?.length ? (done as M[]).map((m) => { const p = progress(m); return (
            <a key={m.id} className="job" style={{ textDecoration: "none", color: "inherit" }} href={`/status/${m.status_token}`}>
              <div className="row"><h3>{pname(m.property_id)}</h3><span className="time">{m.ended_at ? day(m.ended_at) : ""}</span></div>
              <p>{SERVICES[m.service].name} · {p.done}/{p.total} Aufgaben</p>
              <span className="pill ok">✓ Bericht ansehen</span>
            </a>); }) : <div className="empty">Noch keine Berichte.</div>}
          <div className="sec-h"><h3>Rechnungen</h3><small>{docs?.length ?? 0}</small></div>
          {docs?.length ? docs.map((d) => (
            <Link key={d.id} className="job" style={{ textDecoration: "none", color: "inherit" }} href={`/kunde/rechnung/${d.id}`}>
              <div className="row"><h3>{d.kind === "cancellation" ? "Storno " : ""}{d.number}</h3><span className="time">{eur(Number(d.gross))}</span></div>
              <p>{day(d.period_from)} – {day(d.period_to)}</p>
              {d.cancelled_by_document_id ? <span className="pill warn">Storniert</span> : <span className="pill grey">{day(d.created_at)}</span>}
            </Link>)) : <div className="empty">Noch keine Rechnungen.</div>}
          <div className="sec-h"><h3>Ihre Objekte</h3></div>
          {props?.map((p) => <div key={p.id} className="job"><div className="row"><h3>{p.name}</h3></div><p>{p.address}</p></div>)}
        </section>
      </div>
    </main>
  );
}
