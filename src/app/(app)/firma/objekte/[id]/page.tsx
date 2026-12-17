import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { PROPERTY_TYPES, SERVICES, buildChecklist, taskCount, eur, type RoomCounts, type Service, type PropertyType } from "@/lib/catalog";
import PropertyForm from "../PropertyForm";
import DeleteProperty from "./DeleteProperty";
import InviteClient from "./InviteClient";
import SeriesForm from "../../einsaetze/SeriesForm";
import { stopSeries } from "../../einsaetze/actions";
import { WEEKDAYS } from "@/lib/series";
import PlanForm from "../../einsaetze/PlanForm";
import { StatusPill, dayLabel, hm, staleCutoff, type MissionRow } from "@/lib/missions";

export default async function PropertyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> }) {
  const s = await requireSession(["owner", "admin"]);
  const { id } = await params; const { edit } = await searchParams;
  const sb = await supabaseServer();
  const { data: p } = await sb.from("properties").select("*, clients(id,name,email)").eq("id", id).eq("company_id", s.companyId).is("archived_at", null).maybeSingle();
  if (!p) notFound();
  const client = p.clients as unknown as { id?: string; name?: string; email?: string } | null;
  if (edit) return <PropertyForm init={{ id: p.id, name: p.name, address: p.address ?? "", clientName: client?.name ?? "", clientEmail: client?.email ?? "",
    type: p.type as PropertyType, service: p.service as Service, rooms: p.rooms as RoomCounts, priceMode: p.price_mode, price: Number(p.price), access: p.access_notes ?? "" }} />;

  const list = buildChecklist(p.rooms as RoomCounts, p.service as Service);
  const [{ count: planned }, { data: staffRows }, { data: missions }] = await Promise.all([
    sb.from("missions").select("id", { count: "exact", head: true }).eq("property_id", id).eq("status", "planned"),
    sb.from("members").select("user_id,display_name,role").eq("company_id", s.companyId).eq("active", true).in("role", ["staff", "admin", "owner"]).order("display_name"),
    sb.from("missions").select("id,scheduled_date,scheduled_time,status,staff_user_id,checklist,checks,started_at,ended_at").eq("property_id", id).neq("status", "cancelled").or(`status.eq.done,scheduled_date.gte.${staleCutoff()}`).order("scheduled_date", { ascending: false }).limit(20),
  ]);
  const staff = (staffRows ?? []).sort((a, b) => (a.role === "staff" ? 0 : 1) - (b.role === "staff" ? 0 : 1)).map((r) => ({ id: r.user_id as string, name: r.display_name as string }));
  const nameOf = (uid: string | null) => staff.find((x) => x.id === uid)?.name ?? "–";
  return (
    <main className="narrow enter">
      <p><Link className="ghost" href="/firma">‹ Übersicht</Link></p>
      <h2>{PROPERTY_TYPES[p.type as PropertyType].icon} {p.name}</h2>
      <p className="sub">{p.address}</p>
      <div className="pills"><span className="pill">{SERVICES[p.service as Service].name}</span><span className="pill grey">{PROPERTY_TYPES[p.type as PropertyType].name}</span></div>
      <div className="report" style={{ marginTop: 14 }}>
        <div className="facts">
          <div><small>Räume</small><b>{list.length}</b></div>
          <div><small>Aufgaben</small><b>{taskCount(list)}</b></div>
          <div><small>Preis</small><b>{eur(Number(p.price))}{p.price_mode === "hourly" ? "/h" : ""}</b></div>
        </div>
        <div className="rsec"><ul className="rlist">{list.map((r) => <li key={r.key}><span>{r.icon} {r.name}</span><span>{r.items.length} Aufgaben</span></li>)}</ul></div>
        <div className="rsec"><h4><span>Kunde</span></h4><p style={{ margin: 0 }}>{client?.name ?? "–"}{client?.email ? ` · ${client.email}` : ""}</p>
          {p.access_notes && <p className="hint" style={{ marginTop: 6 }}>🔑 {p.access_notes}</p>}
          {client?.id && <InviteClient clientId={client.id} hasAccess={!!(await sb.from("members").select("user_id").eq("company_id", s.companyId).eq("client_id", client.id).limit(1)).data?.length} />}
          {!client?.id && <p className="hint" style={{ marginTop: 6 }}>👤 Kundenportal: zuerst über „Bearbeiten“ einen Kunden (Name + E-Mail) eintragen – dann erscheint hier der Einladungs-Button.</p>}</div>
      </div>
      <div className="grid2" style={{ marginTop: 16 }}>
        <Link className="btn2" style={{ textAlign: "center", textDecoration: "none", marginTop: 0 }} href={`/firma/objekte/${p.id}?edit=1`}>✏️ Bearbeiten</Link>
        <DeleteProperty id={p.id} name={p.name} planned={planned ?? 0} />
      </div>
      <PlanForm propertyId={p.id} staff={staff} airbnb={p.service === "airbnb"} />
      {(await sb.from("mission_series").select("id,weekdays,scheduled_time,interval_weeks,end_date,staff_user_id").eq("property_id", id).eq("active", true).order("created_at")).data?.map((r) => (
        <div key={r.id} className="job">
          <div className="row"><h3>🔁 {(r.weekdays as number[]).map((d) => WEEKDAYS[d - 1]).join(", ")} · {String(r.scheduled_time).slice(0, 5)}</h3>
            <form action={stopSeries.bind(null, r.id, p.id)}><button className="ghost" style={{ color: "#c0392b" }} type="submit">Serie beenden</button></form></div>
          <p>{r.interval_weeks === 1 ? "jede Woche" : `alle ${r.interval_weeks} Wochen`} · 👤 {nameOf(r.staff_user_id)}{r.end_date ? ` · bis ${new Date(r.end_date + "T12:00").toLocaleDateString("de-DE")}` : ""}</p>
        </div>))}
      <SeriesForm propertyId={p.id} staff={staff} />
      <div className="sec-h"><h3>Einsätze für dieses Objekt</h3><small>{missions?.length ?? 0}</small></div>
      {missions?.length ? (missions as MissionRow[]).map((m) => (
        <Link key={m.id} className="job" style={{ textDecoration: "none", color: "inherit" }} href={`/firma/einsaetze/${m.id}`}>
          <div className="row"><h3>👤 {nameOf(m.staff_user_id)}</h3><span className="time">{dayLabel(m.scheduled_date)} {hm(m.scheduled_time)}</span></div>
          <StatusPill m={m} />
        </Link>)) : <div className="empty">Noch kein Einsatz geplant.</div>}
    </main>
  );
}
