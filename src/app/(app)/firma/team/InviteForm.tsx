"use client";
import { useActionState, useState } from "react";
import { invite, type TState } from "./actions";

export default function InviteForm({ canAdmin }: { canAdmin: boolean }) {
  const [st, action, pending] = useActionState<TState, FormData>(invite, {});
  const [copied, setCopied] = useState(false);
  return (
    <form action={action} className="card">
      <h3>Person einladen</h3>
      <div className="grid2">
        <div><label className="f">Name</label><input type="text" name="name" placeholder="z. B. Amina K." /></div>
        <div><label className="f">E-Mail</label><input type="email" name="email" placeholder="amina@…" /></div>
      </div>
      <div className="grid2">
        <div><label className="f">Rolle</label>
          <select name="role" defaultValue="staff"><option value="staff">Reinigungskraft</option>{canAdmin && <option value="admin">Admin / Disposition</option>}</select></div>
        <div><label className="f">Stundensatz (€)</label><input type="number" name="rate" min={0} step={0.5} placeholder="15" /></div>
      </div>
      <label className="f">Status</label>
      <select name="status" defaultValue="employee">
        <option value="employee">Angestellt / Minijob</option>
        <option value="freelance_small">Selbstständig (Kleinunternehmer)</option>
        <option value="freelance_vat">Selbstständig (mit USt)</option>
      </select>
      {st.error && <p className="lerr">{st.error}</p>}
      <button className="cta" style={{ marginTop: 14 }} disabled={pending}>{pending ? "Erstelle …" : "Einladungslink erstellen"}</button>
      {st.link && (
        <div className="preview" style={{ marginTop: 14 }}>
          <b>Link für {st.name}</b>
          <p>Per WhatsApp oder E-Mail schicken. Die Person registriert sich mit genau dieser E-Mail-Adresse und ist danach automatisch im Team.</p>
          <div className="pw"><input type="text" readOnly value={st.link} onFocus={(e) => e.target.select()} style={{ color: "#0f1a2e" }} />
            <button type="button" className="btn2" style={{ marginTop: 0, width: "auto", padding: "10px 14px" }}
              onClick={() => { navigator.clipboard?.writeText(st.link!).then(() => setCopied(true)); }}>{copied ? "Kopiert ✓" : "Kopieren"}</button></div>
          <a className="ghost" style={{ color: "#8fd3f7" }} href={`https://wa.me/?text=${encodeURIComponent(`Hallo ${st.name}, hier dein Zugang zu CleanPilot (by D&D Clean): ${st.link}`)}`} target="_blank" rel="noreferrer">Per WhatsApp senden ›</a>
        </div>)}
    </form>
  );
}
