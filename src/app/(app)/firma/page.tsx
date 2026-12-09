import Link from "next/link";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { PROPERTY_TYPES, SERVICES, buildChecklist, taskCount, eur, type RoomCounts, type Service, type PropertyType } from "@/lib/catalog";
import { StatusPill, dayLabel, hm, progress, type MissionRow } from "@/lib/missions";
import FirmaNav from "./FirmaNav";

export default async function FirmaHome() {
  const s = await requireSession(["owner", "admin"]);
  const sb = await supabaseServer();
  const today = new Date().toISOString().slice(0, 10);
  const cols = "id,scheduled_date,scheduled_time,status,staff_user_id,checklist,checks,started_at,ended_at,property_id";
  const [{ data: props }, { data: upcoming }, { data: done }, { data: team }] = await Promise.all([
    sb.from("properties").select("id,name,address,type,service,rooms,price,price_mode,clients(name)").eq("company_id", s.companyId).is("archived_at", null).order("name"),
    sb.from("missions").select(cols).eq("company_id", s.companyId).in("status", ["planned", "running"]).gte("scheduled_date", new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)).order("scheduled_date").order("scheduled_time").limit(40),
    sb.from("missions").select(cols).eq("company_id", s.companyId).eq("status", "done").order("ended_at", { ascending: false }).limit(6),
    sb.from("members").select("user_id,display_name,role").eq("company_id", s.companyId).eq("active", true).in("role", ["staff", "admin", "owner"]),
  ]);
  const propName = (id: string) => props?.find((p) => p.id === id)?.name ?? "Objekt";
  const who = (uid: string | null) => team?.find((t) => t.user_id === uid)?.display_name ?? "–";
  const ups = (upcoming ?? []) as (MissionRow & { property_id: string })[];
  const todays = ups.filter((m) => m.scheduled_date === today);
  const running = ups.filter((m) => m.status === "running");
  const staffToday = (team ?? []).filter((t) => t.role === "staff" || ups.some((m) => m.staff_user_id === t.user_id && m.scheduled_date === today));
  const h = new Date().getHours();
  const card = (m: MissionRow & { property_id: string }) => (
    <Link key={m.id} className="job" style={{ textDecoration: "none", color: "inherit" }} href={`/firma/einsaetze/${m.id}`}>
      <div className="row"><h3>{propName(m.property_id)}</h3><span className="time">{dayLabel(m.scheduled_date)} {hm(m.scheduled_time)}</span></div>
      <p>👤 {who(m.staff_user_id)} · {progress(m).total} Aufgaben</p><StatusPill m={m} />
    </Link>);
  return (
    <main className="enter">
      <FirmaNav active="home" />
      <h2>Guten {h < 11 ? "Morgen" : h < 18 ? "Tag" : "Abend"}, {s.name.split(" ")[0]}</h2>
      <p className="sub">{new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })} · {s.companyName}</p>
      <div className="kpis">
        <div className="kpi"><small>Einsätze heute</small><b>{todays.length}</b></div>
        <div className="kpi"><small>Laufen gerade</small><b>{running.length}</b>{!!running.length && <span className="live-dot" aria-hidden="true" />}</div>
        <div className="kpi"><small>Objekte</small><b>{props?.length ?? 0}</b></div>
        <div className="kpi accent"><small>Team aktiv</small><b>{team?.length ?? 0}</b></div>
      </div>
      {!!staffToday.length && <>
        <div className="sec-h"><h3>Team heute</h3><small>Live-Status</small></div>
        <div className="team">{staffToday.map((t) => { const ms = todays.filter((m) => m.staff_user_id === t.user_id); const run = ms.find((m) => m.status === "running");
          const p = run ? progress(run) : null;
          return <div key={t.user_id} className="tm"><span className="avatar sm r-staff">{t.display_name.split(/\s+/).map((x: string) => x[0]).join("").slice(0, 2).toUpperCase()}</span>
            <div className="tmi"><b>{t.display_name}</b><small>{run ? `${propName(run.property_id)} · ${p!.done}/${p!.total} Aufgaben` : ms.length ? `${ms.length} Einsatz/Einsätze geplant` : "heute keine Einsätze"}</small>
              {p && <span className="bar-mini"><i style={{ width: `${p.pct}%` }} /></span>}</div>
            <span className={`sdot ${run ? "live" : ms.length ? "wait" : "free"}`} /></div>; })}</div></>}
      <div className="cols">
        <section>
          <div className="sec-h"><h3>Anstehende Einsätze</h3><small>{ups.length}</small></div>
          {ups.length ? ups.map(card) : <div className="empty">Keine Einsätze geplant – öffne ein Objekt und plane den ersten.</div>}
          {!!done?.length && <><div className="sec-h"><h3>Zuletzt erledigt</h3></div>{(done as (MissionRow & { property_id: string })[]).map(card)}</>}
        </section>
        <section>
          <div className="sec-h"><h3>Objekte</h3><Link className="ghost" href="/firma/objekte/neu">＋ Objekt anlegen</Link></div>
          {props?.length ? props.map((p) => { const list = buildChecklist(p.rooms as RoomCounts, p.service as Service);
            const cname: string = (p.clients as unknown as { name?: string } | null)?.name ?? "";
            return (
              <Link key={p.id} className="job" style={{ textDecoration: "none", color: "inherit" }} href={`/firma/objekte/${p.id}`}>
                <div className="row"><h3>{PROPERTY_TYPES[p.type as PropertyType].icon} {p.name}</h3><span className="time">{eur(Number(p.price))}{p.price_mode === "hourly" ? "/Std." : ""}</span></div>
                <p>{p.address}{cname ? ` · ${cname}` : ""}</p>
                <div className="pills"><span className="pill">{SERVICES[p.service as Service].short}</span><span className="pill grey">{list.length} Räume · {taskCount(list)} Aufgaben</span></div>
              </Link>); })
            : <div className="empty">Noch keine Objekte – <Link className="ghost" href="/firma/objekte/neu">lege dein erstes an</Link>.</div>}
        </section>
      </div>
    </main>
  );
}
