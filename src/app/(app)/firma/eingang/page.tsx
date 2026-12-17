import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import type { MailAnalysis } from "@/lib/mail/ai";
import FirmaNav from "../FirmaNav";
import { MailboxForm, PollButton, ImportOlder, PlanForm, MoveForm } from "./Forms";
import { saveSenderFilter, setAuto, removeMailbox, cancelFromMail, dismissMail, reanalyzeMail } from "./actions";

const when = (t: string | null) => t ? new Date(t).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" }) : "noch nie";
const KIND: Record<string, [string, string]> = { new: ["Neuer Auftrag", ""], change: ["Terminänderung", "warn"], cancel: ["Absage", "warn"], ignore: ["Kein Auftrag", "grey"] };

export default async function Eingang() {
  const s = await requireSession(["owner", "admin"]);
  const sb = await supabaseServer();
  const [{ data: accs }, { data: open }, { data: done }, { data: props }, { data: staff }] = await Promise.all([
    s.role === "owner" ? sb.from("mail_accounts").select("id,label,host,username,folder,last_poll_at,last_error,auto_plan,sender_filter").eq("company_id", s.companyId).order("created_at") : Promise.resolve({ data: [] }),
    sb.from("inbound_mails").select("id,from_name,from_address,subject,body,received_at,analysis,outcome").eq("company_id", s.companyId).eq("status", "new").order("received_at", { ascending: false }).limit(40),
    sb.from("inbound_mails").select("id,from_name,subject,received_at,outcome,status").eq("company_id", s.companyId).eq("status", "done").order("received_at", { ascending: false }).limit(15),
    sb.from("properties").select("id,name").eq("company_id", s.companyId).is("archived_at", null).order("name"),
    sb.from("members").select("user_id,display_name").eq("company_id", s.companyId).eq("active", true).in("role", ["staff", "admin", "owner"]),
  ]);
  const propOpts = (props ?? []).map((p) => ({ id: p.id as string, name: p.name as string }));
  const staffOpts = (staff ?? []).map((m) => ({ id: m.user_id as string, name: m.display_name as string }));
  // Passende Einsätze für Änderungen/Absagen
  const missionFor = async (a: MailAnalysis | null) => {
    if (!a?.property_id) return null;
    let q = sb.from("missions").select("id,scheduled_date,scheduled_time").eq("property_id", a.property_id).eq("status", "planned");
    if (a.old_date) q = q.eq("scheduled_date", a.old_date); else q = q.gte("scheduled_date", new Date().toISOString().slice(0, 10));
    const { data } = await q.order("scheduled_date").limit(1).maybeSingle();
    return data;
  };
  const rows = await Promise.all((open ?? []).map(async (m) => ({ m, a: m.analysis as MailAnalysis | null, target: await missionFor(m.analysis as MailAnalysis | null) })));
  // Nach Abreise-/Reinigungsdatum sortieren (nächstes zuerst), Mails ohne Datum ans Ende
  const keyOf = (a: MailAnalysis | null) => a?.date ?? a?.old_date ?? "9999-12-31";
  // Abreise schon vorbei → nicht mehr anzeigen und als erledigt markieren
  const todayIso = new Date().toISOString().slice(0, 10);
  const past = rows.filter((r) => keyOf(r.a) < todayIso).map((r) => r.m.id);
  if (past.length) await sb.from("inbound_mails").update({ status: "ignored", outcome: "Datum vorbei" }).in("id", past).eq("company_id", s.companyId);
  for (let i = rows.length - 1; i >= 0; i--) if (keyOf(rows[i].a) < todayIso) rows.splice(i, 1);
  rows.sort((x, y) => keyOf(x.a).localeCompare(keyOf(y.a)));
  return (
    <main className="enter">
      <FirmaNav active="eingang" owner={s.role === "owner"} />
      <h2>E-Mail-Eingang</h2>
      <p className="sub">Anfragen aus deinem Postfach werden alle 10 Minuten abgerufen und von der KI ausgewertet: Objekt, Datum, Uhrzeit, Hinweise.</p>
      <div className="cols">
        <section>
          <div className="sec-h"><h3>Zu prüfen</h3><small>{rows.length}</small></div>
          {rows.length ? rows.map(({ m, a, target }) => {
            const [kl, kc] = KIND[a?.kind ?? "new"] ?? KIND.new;
            return (
              <div key={m.id} className="card mail">
                <div className="mhead"><b>{m.from_name || m.from_address}</b><small>{when(m.received_at)}</small></div>
                <div className="msubj">{m.subject}</div>
                <details><summary>E-Mail anzeigen</summary><pre>{m.body}</pre></details>
                <div className="ai">
                  <div className="aihead">🤖 <span className={`pill ${kc}`}>{kl}</span>
                    {a && <><span className="conf"><i style={{ width: `${Math.round(a.confidence * 100)}%` }} /></span><small>{Math.round(a.confidence * 100)} %</small></>}</div>
                  {a ? <p className="hint" style={{ margin: "0 0 6px" }}>{a.summary}</p> : <p className="hint warn" style={{ margin: "0 0 6px" }}>{(m.outcome?.includes("401") || m.outcome?.includes("api-key")) && m.outcome?.startsWith("KI-Auswertung fehlgeschlagen") ? "Noch nicht ausgewertet (früherer KI-Fehler). Wird beim nächsten Abruf automatisch nachgeholt – oder jetzt:" : m.outcome ?? "Keine KI-Auswertung (ANTHROPIC_API_KEY fehlt?) – bitte manuell zuordnen."}</p>}
                  {!a && m.outcome?.startsWith("KI-Auswertung fehlgeschlagen") && <form action={reanalyzeMail.bind(null, m.id)} style={{ margin: "0 0 8px" }}><button className="ghost" type="submit">🔄 Alle erneut auswerten</button></form>}
                  {(!a || a.kind === "new") && <PlanForm mailId={m.id} props={propOpts} staff={staffOpts}
                    init={{ property: a?.property_id ?? "", date: a?.date ?? "", time: a?.time ?? "10:00", checkin: a?.guest_checkin ?? "", note: [a?.guests ? `${a.guests} Gäste` : "", a?.notes ?? ""].filter(Boolean).join(" · ") }} />}
                  {a?.kind === "change" && (target ? <><p className="hint">Bisher: {target.scheduled_date} {String(target.scheduled_time).slice(0, 5)}</p>
                    <MoveForm mailId={m.id} missionId={target.id} date={a.date ?? target.scheduled_date} time={a.time ?? String(target.scheduled_time).slice(0, 5)} /></>
                    : <p className="hint warn">Kein passender geplanter Einsatz gefunden.</p>)}
                  {a?.kind === "cancel" && (target ? <form action={cancelFromMail.bind(null, m.id, target.id)}>
                    <p className="hint">Betroffen: {target.scheduled_date} {String(target.scheduled_time).slice(0, 5)}</p>
                    <button className="cta" style={{ background: "var(--warn)" }}>Einsatz stornieren</button></form>
                    : <p className="hint warn">Kein passender geplanter Einsatz gefunden.</p>)}
                </div>
                <form action={dismissMail.bind(null, m.id)}><button className="ghost" type="submit">Verwerfen</button></form>
              </div>);
          }) : <div className="empty">Keine offenen Anfragen.</div>}
          {!!done?.length && <><div className="sec-h"><h3>Verarbeitet</h3></div>
            {done.map((m) => <div key={m.id} className="card mail done"><div className="mhead"><b>{m.subject}</b><small>{m.from_name}</small></div><p className="hint" style={{ margin: "6px 0 0" }}>{m.outcome ?? (m.status === "ignored" ? "Kein Auftrag" : "")}</p></div>)}</>}
        </section>
        <section>
          {s.role === "owner" && <>
            {(accs ?? []).map((a) => (
              <div key={a.id} className="card">
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><h3 style={{ margin: 0 }}>📮 {a.label}</h3><span className={`pill ${a.last_error ? "warn" : "ok"}`}>{a.last_error ? "Fehler" : "Verbunden"}</span></div>
                <p className="hint">{a.username} · {a.host} · Ordner {a.folder} · zuletzt {when(a.last_poll_at)}</p>
                {a.last_error && <p className="lerr">{a.last_error}</p>}
                <div className="step" style={{ border: 0, padding: "4px 0" }}><span className="nm"><b>Automatisch einplanen</b><small>Nur neue Aufträge mit sicherem Objekt + Datum (≥ 85 %). Änderungen und Absagen immer mit Bestätigung.</small></span>
                  <form action={setAuto.bind(null, a.id, !a.auto_plan)}><button className="sbtn tog" aria-pressed={a.auto_plan}>{a.auto_plan ? "An" : "Aus"}</button></form></div>
                <form action={saveSenderFilter.bind(null, a.id)} style={{ margin: "6px 0 10px" }}>
                  <label className="f">Nur diese Absender auswerten <span className="dim">(kommagetrennt, leer = alle)</span></label>
                  <div className="pw"><input type="text" name="filter" defaultValue={((a.sender_filter as string[] | null) ?? []).join(", ")} placeholder="smoobu, hostaway" />
                    <button className="ghost" type="submit">Speichern</button></div>
                </form>
                <div className="mact" style={{ flexWrap: "wrap" }}><PollButton id={a.id} /><ImportOlder id={a.id} />
                  <form action={removeMailbox.bind(null, a.id)}><button className="ghost" style={{ color: "#c0392b" }}>Trennen</button></form></div>
              </div>))}
            <MailboxForm />
          </>}
        </section>
      </div>
    </main>
  );
}
