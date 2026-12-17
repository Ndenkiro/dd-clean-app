"use client";
import { useActionState, useState, useTransition } from "react";
import { connectMailbox, pollNow, importOlder, planFromMail, moveFromMail, type EState } from "./actions";

const PRESETS = [
  { name: "Hetzner (konsoleH)", host: "mail.your-server.de", port: 993 },
  { name: "Gmail (App-Passwort)", host: "imap.gmail.com", port: 993 },
  { name: "GMX", host: "imap.gmx.net", port: 993 },
  { name: "WEB.DE", host: "imap.web.de", port: 993 },
  { name: "IONOS", host: "imap.ionos.de", port: 993 },
  { name: "Strato", host: "imap.strato.de", port: 993 },
];

export function MailboxForm() {
  const [st, action, pending] = useActionState<EState, FormData>(connectMailbox, {});
  const [host, setHost] = useState(""); const [port, setPort] = useState(993);
  return (
    <form action={action} className="card">
      <h3>Postfach verbinden</h3>
      <div className="chips">{PRESETS.map((p) => <button type="button" key={p.host} className="chip" aria-pressed={host === p.host} onClick={() => { setHost(p.host); setPort(p.port); }}>{p.name}</button>)}</div>
      <label className="f">Bezeichnung</label><input type="text" name="label" placeholder="z. B. Aufträge D&D" />
      <div className="grid2" style={{ gridTemplateColumns: "2fr 1fr" }}>
        <div><label className="f">IMAP-Server</label><input type="text" name="host" value={host} onChange={(e) => setHost(e.target.value)} placeholder="mail.your-server.de" /></div>
        <div><label className="f">Port</label><input type="number" name="port" value={port} onChange={(e) => setPort(Number(e.target.value))} /></div>
      </div>
      <label className="f">E-Mail-Adresse / Benutzer</label><input type="text" name="username" autoComplete="off" />
      <label className="f">Passwort <span className="dim">(bei Gmail: App-Passwort)</span></label><input type="password" name="password" autoComplete="new-password" />
      <label className="f">Ordner</label><input type="text" name="folder" defaultValue="INBOX" />
      <p className="hint">Empfehlung: ein eigenes Postfach wie <b>auftraege@deine-firma.de</b> anlegen und im Hauptpostfach eine Weiterleitungsregel für Buchungs- und Reinigungsmails einrichten. Das Passwort wird verschlüsselt gespeichert. Gelesen werden nur E-Mails, die nach Reinigung/Buchung aussehen.</p>
      {st.error && <p className="lerr">{st.error}</p>}{st.ok && <p className="hint">✓ {st.ok}</p>}
      <button className="cta" disabled={pending}>{pending ? "Prüfe Anmeldung …" : "Verbinden"}</button>
    </form>
  );
}

export function ImportOlder({ id }: { id: string }) {
  const [pending, start] = useTransition(); const [m, setM] = useState<EState>({});
  return (<div style={{ width: "100%", marginTop: 8 }}>
    <button type="button" className="ghost" disabled={pending || !!m.ok} onClick={() => start(async () => setM(await importOlder(id, 90)))}>{pending ? "Starte …" : "📥 Ältere Mails importieren (90 Tage)"}</button>
    {m.ok && <p className="hint">✓ {m.ok}</p>}{m.error && <p className="lerr">{m.error}</p>}
  </div>);
}

export function PollButton({ id }: { id: string }) {
  const [pending, start] = useTransition(); const [m, setM] = useState<EState>({});
  return (<>
    <button type="button" className="btn2" style={{ marginTop: 0, width: "auto", padding: "10px 14px" }} disabled={pending} onClick={() => start(async () => setM(await pollNow(id)))}>{pending ? "Rufe ab …" : "⟳ Jetzt abrufen"}</button>
    {m.ok && <p className="hint" style={{ width: "100%" }}>✓ {m.ok}</p>}{m.error && <p className="lerr" style={{ width: "100%" }}>{m.error}</p>}
  </>);
}

type Opt = { id: string; name: string };
export function PlanForm({ mailId, props, staff, init }: { mailId: string; props: Opt[]; staff: Opt[];
  init: { property: string; date: string; time: string; checkin: string; note: string } }) {
  const [st, action, pending] = useActionState<EState, FormData>(planFromMail.bind(null, mailId), {});
  return (
    <form action={action}>
      <div className="grid2">
        <div><label className="f">Objekt</label><select name="property" defaultValue={init.property}><option value="">– wählen –</option>{props.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        <div><label className="f">Reinigungskraft</label><select name="staff" defaultValue=""><option value="">automatisch</option>{staff.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
      </div>
      <div className="grid2" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
        <div><label className="f">Datum</label><input type="date" name="date" defaultValue={init.date} /></div>
        <div><label className="f">Uhrzeit</label><input type="time" name="time" defaultValue={init.time} /></div>
        <div><label className="f">Gast-Check-in</label><input type="time" name="checkin" defaultValue={init.checkin} /></div>
      </div>
      <label className="f">Hinweis</label><input type="text" name="note" defaultValue={init.note} />
      {st.error && <p className="lerr">{st.error}</p>}{st.ok && <p className="hint">✓ {st.ok}</p>}
      <button className="cta" style={{ marginTop: 12 }} disabled={pending}>{pending ? "Lege an …" : "Einsatz anlegen"}</button>
    </form>
  );
}

export function MoveForm({ mailId, missionId, date, time }: { mailId: string; missionId: string; date: string; time: string }) {
  const [st, action, pending] = useActionState<EState, FormData>(moveFromMail.bind(null, mailId, missionId), {});
  return (
    <form action={action}>
      <div className="grid2"><div><label className="f">Neues Datum</label><input type="date" name="date" defaultValue={date} /></div>
        <div><label className="f">Uhrzeit</label><input type="time" name="time" defaultValue={time} /></div></div>
      {st.error && <p className="lerr">{st.error}</p>}{st.ok && <p className="hint">✓ {st.ok}</p>}
      <button className="cta" style={{ marginTop: 12 }} disabled={pending}>Änderung übernehmen</button>
    </form>
  );
}
