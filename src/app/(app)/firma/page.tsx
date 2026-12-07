import Link from "next/link";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { PROPERTY_TYPES, SERVICES, buildChecklist, taskCount, eur, type RoomCounts, type Service, type PropertyType } from "@/lib/catalog";

export default async function FirmaHome() {
  const s = await requireSession(["owner", "admin"]);
  const sb = await supabaseServer();
  const today = new Date().toISOString().slice(0, 10);
  const [{ data: props }, { count: todayCount }, { count: running }] = await Promise.all([
    sb.from("properties").select("id,name,address,type,service,rooms,price,price_mode,clients(name)").eq("company_id", s.companyId).is("archived_at", null).order("name"),
    sb.from("missions").select("id", { count: "exact", head: true }).eq("company_id", s.companyId).eq("scheduled_date", today).neq("status", "cancelled"),
    sb.from("missions").select("id", { count: "exact", head: true }).eq("company_id", s.companyId).eq("status", "running"),
  ]);
  const h = new Date().getHours();
  return (
    <main className="enter">
      <h2>Guten {h < 11 ? "Morgen" : h < 18 ? "Tag" : "Abend"}, {s.name.split(" ")[0]}</h2>
      <p className="sub">{new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })} · {s.companyName}</p>
      <div className="kpis">
        <div className="kpi"><small>Einsätze heute</small><b>{todayCount ?? 0}</b></div>
        <div className="kpi"><small>Laufen gerade</small><b>{running ?? 0}</b></div>
        <div className="kpi"><small>Objekte</small><b>{props?.length ?? 0}</b></div>
        <div className="kpi accent"><small>Rolle</small><b style={{ fontSize: 18 }}>{s.role === "owner" ? "Inhaber" : "Admin"}</b></div>
      </div>
      <div className="sec-h"><h3>Objekte</h3><Link className="ghost" href="/firma/objekte/neu">＋ Objekt anlegen</Link></div>
      {props?.length ? <div className="cols-grid">{props.map((p) => { const list = buildChecklist(p.rooms as RoomCounts, p.service as Service);
        const cname: string = (p.clients as unknown as { name?: string } | null)?.name ?? "";
        return (
          <Link key={p.id} className="job" style={{ textDecoration: "none", color: "inherit" }} href={`/firma/objekte/${p.id}`}>
            <div className="row"><h3>{PROPERTY_TYPES[p.type as PropertyType].icon} {p.name}</h3><span className="time">{eur(Number(p.price))}{p.price_mode === "hourly" ? "/Std." : ""}</span></div>
            <p>{p.address}{cname ? ` · ${cname}` : ""}</p>
            <div className="pills"><span className="pill">{SERVICES[p.service as Service].short}</span><span className="pill grey">{list.length} Räume · {taskCount(list)} Aufgaben</span></div>
          </Link>); })}</div>
        : <div className="empty">Noch keine Objekte – <Link className="ghost" href="/firma/objekte/neu">lege dein erstes an</Link>.</div>}
    </main>
  );
}
