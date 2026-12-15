"use client";
import { useState, useTransition } from "react";
import { inviteClient, type TState } from "../../team/actions";

export default function InviteClient({ clientId, hasAccess }: { clientId: string; hasAccess: boolean }) {
  const [st, setSt] = useState<TState>({}); const [pending, start] = useTransition(); const [copied, setCopied] = useState(false);
  if (hasAccess) return <p className="hint" style={{ margin: "6px 0 0" }}>✓ Kunde hat Zugang zum Kundenportal.</p>;
  return (<div style={{ marginTop: 8 }}>
    <button type="button" className="ghost" disabled={pending} onClick={() => start(async () => setSt(await inviteClient(clientId)))}>👤 Zum Kundenportal einladen</button>
    {st.error && <p className="lerr">{st.error}</p>}
    {st.link && <div className="pw" style={{ marginTop: 6 }}>
      <input type="text" readOnly value={st.link} onFocus={(e) => e.target.select()} />
      <button type="button" className="ghost" onClick={() => navigator.clipboard?.writeText(st.link!).then(() => setCopied(true))}>{copied ? "Kopiert ✓" : "Kopieren"}</button>
      <a className="ghost" href={`https://wa.me/?text=${encodeURIComponent(`Guten Tag, hier Ihr Zugang zu unserem Kundenportal (Termine, Reinigungsberichte, Rechnungen): ${st.link}`)}`} target="_blank" rel="noreferrer">WhatsApp</a>
    </div>}
  </div>);
}
