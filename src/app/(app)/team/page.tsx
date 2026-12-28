import Link from "next/link";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import PushSetup from "@/components/PushSetup";
import { pushPublicKey } from "@/lib/push";
import { StatusPill, dayLabel, hm, progress, staleCutoff, type MissionRow } from "@/lib/missions";

export default async function TeamHome() {
  const s = await requireSession(["staff", "admin", "owner"]);
  const sb = await supabaseServer();
  const since = staleCutoff();
  const { data } = await sb.from("missions")
    .select("id,scheduled_date,scheduled_time,status,staff_user_id,checklist,checks,started_at,ended_at,guest_checkin,properties(name,address)")
    .eq("staff_user_id", s.userId).neq("status", "cancelled").gte("scheduled_date", since)
    .order("scheduled_date").order("scheduled_time").limit(30);
  const { data: docs } = await sb.from("documents").select("id,number,kind,gross,period_from,period_to,cancelled_by_document_id")
    .eq("staff_user_id", s.userId).in("kind", ["timesheet", "credit_note"]).order("created_at", { ascending: false }).limit(12);
  const ms = (data ?? []) as unknown as (MissionRow & { guest_checkin: string | null; properties: { name: string; address: string } })[];
  const today = new Date().toISOString().slice(0, 10);
  const open = ms.filter((m) => m.status !== "done"), done = ms.filter((m) => m.status === "done");
  return (
    <main className="enter">
      <h2>Hallo {s.name.split(" ")[0]}</h2>
      <p className="sub">{new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })} · {open.filter((m) => m.scheduled_date === today).length} Einsätze heute</p>
      <PushSetup vapid={pushPublicKey()} />
      <div className="sec-h"><h3>Meine Einsätze</h3><small>{open.length}</small></div>
      {open.length ? open.map((m) => (
        <Link key={m.id} className="job" style={{ textDecoration: "none", color: "inherit" }} href={`/team/einsatz/${m.id}`}>
          <div className="row"><h3>{m.properties.name}</h3><span className="time">{dayLabel(m.scheduled_date)} {hm(m.scheduled_time)}</span></div>
          <p>{m.properties.address}{m.guest_checkin ? ` · Check-in Gast ${hm(m.guest_checkin)}` : ""} · {progress(m).total} Aufgaben</p>
          <StatusPill m={m} />
        </Link>)) : <div className="empty">Keine offenen Einsätze. 🎉</div>}
      {!!done.length && <><div className="sec-h"><h3>Erledigt</h3></div>
        {done.map((m) => <div key={m.id} className="job"><div className="row"><h3>{m.properties.name}</h3><span className="time">{dayLabel(m.scheduled_date)}</span></div><StatusPill m={m} /></div>)}</>}
      {!!docs?.length && <><div className="sec-h"><h3>Meine Abrechnungen</h3></div>
        {docs.map((d) => <Link key={d.id} className="job" style={{ textDecoration: "none", color: "inherit" }} href={`/team/abrechnung/${d.id}`}>
          <div className="row"><h3>{d.kind === "timesheet" ? "Stundennachweis" : "Gutschrift"} {d.number}</h3><span className="time">{Number(d.gross).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}</span></div>
          <p>{new Date(d.period_from + "T12:00").toLocaleDateString("de-DE")} – {new Date(d.period_to + "T12:00").toLocaleDateString("de-DE")}</p>
          {d.cancelled_by_document_id && <span className="pill warn">Storniert</span>}</Link>)}</>}
    </main>
  );
}
