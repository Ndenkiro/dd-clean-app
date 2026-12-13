import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { SERVICES, type Service } from "@/lib/catalog";
import { StatusPill, dayLabel, hm, clock, progress, type MissionRow } from "@/lib/missions";
import { cancelMission, reassignMission } from "../actions";
import CopyLink from "./CopyLink";
import DeleteMission from "./DeleteMission";

export default async function MissionPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession(["owner", "admin"]);
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: m } = await sb.from("missions").select("*, properties(id,name,address)").eq("id", id).eq("company_id", s.companyId).maybeSingle();
  if (!m) notFound();
  const mission = m as MissionRow & { properties: { id: string; name: string; address: string }; guest_checkin: string | null; note: string | null;
    service: Service; status_token: string; refill: string[]; found_items: string | null; remarks: string | null; handover: string | null; signature_path: string | null;
    billed_invoice_id: string | null; billed_staff_doc_id: string | null };
  const [{ data: staffRows }, { data: photos }] = await Promise.all([
    sb.from("members").select("user_id,display_name").eq("company_id", s.companyId).eq("active", true).in("role", ["staff", "admin", "owner"]),
    sb.from("mission_photos").select("room_key,storage_path").eq("mission_id", id),
  ]);
  const paths = (photos ?? []).map((p) => p.storage_path as string);
  const signed = paths.length ? (await sb.storage.from("photos").createSignedUrls(paths, 3600)).data ?? [] : [];
  const urlOf = (p: string) => signed.find((x) => x.path === p)?.signedUrl;
  const sig = mission.signature_path ? (await sb.storage.from("signatures").createSignedUrl(mission.signature_path, 3600)).data?.signedUrl : null;
  const pr = progress(mission);
  const staffName = staffRows?.find((x) => x.user_id === mission.staff_user_id)?.display_name ?? "–";
  const statusUrl = `${process.env.NEXT_PUBLIC_APP_URL}/status/${mission.status_token}`;
  return (
    <main className="narrow enter">
      <p><Link className="ghost" href={`/firma/objekte/${mission.properties.id}`}>‹ {mission.properties.name}</Link></p>
      <h2>{mission.properties.name}</h2>
      <p className="sub">{mission.properties.address} · {SERVICES[mission.service].name}</p>
      <StatusPill m={mission} />
      <div className="report" style={{ marginTop: 14 }}>
        <div className="facts">
          <div><small>Termin</small><b>{dayLabel(mission.scheduled_date)} {hm(mission.scheduled_time)}</b></div>
          <div><small>Zeit</small><b>{clock(mission.started_at)}–{clock(mission.ended_at)}</b></div>
          <div><small>Aufgaben</small><b>{pr.done}/{pr.total}</b></div>
        </div>
        <div className="rsec"><h4><span>Reinigungskraft</span><span>{staffName}</span></h4>
          {mission.guest_checkin && <p className="hint" style={{ margin: 0 }}>Gast-Check-in {hm(mission.guest_checkin)}</p>}
          {mission.note && <p className="hint" style={{ margin: 0 }}>📝 {mission.note}</p>}</div>
        {mission.checklist.map((r) => { const c = mission.checks?.[r.key] ?? []; const ph = (photos ?? []).filter((p) => p.room_key === r.key);
          return <div className="rsec" key={r.key}><h4><span>{r.icon} {r.name}</span><span style={{ color: c.filter(Boolean).length === r.items.length ? "var(--ok)" : "var(--muted)" }}>{c.filter(Boolean).length}/{r.items.length}</span></h4>
            {!!ph.length && <div className="photos">{ph.map((p) => { const u = urlOf(p.storage_path); return u ? <a key={p.storage_path} href={u} target="_blank" rel="noreferrer"><img src={u} alt={r.name} /></a> : null; })}</div>}</div>; })}
        {(mission.refill?.length || mission.found_items || mission.remarks) ? <div className="rsec"><h4>Hinweise</h4>
          {!!mission.refill?.length && <p style={{ margin: "4px 0" }}><b>Nachfüllen:</b> {mission.refill.join(", ")}</p>}
          {mission.found_items && <p style={{ margin: "4px 0" }}><b>Fundsache:</b> {mission.found_items}</p>}
          {mission.remarks && <p style={{ margin: "4px 0" }}><b>Anmerkung:</b> {mission.remarks}</p>}</div> : null}
        {mission.status === "done" && <div className="rsec"><h4>Bestätigt von {staffName}</h4>
          {sig && <img className="signimg" src={sig} alt="Unterschrift" />}{mission.handover && <p className="hint">Schlüssel: {mission.handover}</p>}</div>}
      </div>
      <div className="grid2" style={{ marginTop: 16 }}>
        <CopyLink url={statusUrl} label="🔗 Live-Link für Kunden kopieren" />
        <a className="btn2" style={{ marginTop: 0, textAlign: "center", textDecoration: "none" }} href={statusUrl} target="_blank" rel="noreferrer">Live-Status öffnen</a>
      </div>
      {mission.status === "planned" && <>
        <form action={reassignMission.bind(null, mission.id)} className="card">
          <label className="f" style={{ marginTop: 0 }}>Andere Reinigungskraft</label>
          <div className="pw"><select name="staff" defaultValue={mission.staff_user_id ?? ""}>{staffRows?.map((x) => <option key={x.user_id} value={x.user_id}>{x.display_name}</option>)}</select>
            <button className="btn2" style={{ marginTop: 0, width: "auto", padding: "10px 14px" }}>Ändern</button></div>
        </form>
        <form action={cancelMission.bind(null, mission.id)}><button className="reset" type="submit">Einsatz stornieren</button></form>
      </>}
      <div style={{ marginTop: 18 }}><DeleteMission id={mission.id} propertyId={mission.properties.id} billed={!!(mission.billed_invoice_id || mission.billed_staff_doc_id)} /></div>
    </main>
  );
}
