"use client";
import { useActionState } from "react";
import { changePassword, saveMyProfile, type PState } from "./actions";

type M = { display_name: string; email: string; phone: string | null; street: string | null; zip: string | null; city: string | null; iban: string | null; tax_no: string | null; vat_id: string | null };

export function ProfileForm({ m, staff, freelance }: { m: M; staff: boolean; freelance: boolean }) {
  const [st, action, pending] = useActionState<PState, FormData>(saveMyProfile, {});
  return (
    <form action={action} className="card">
      <h3>Meine Daten</h3>
      <label className="f">Name</label><input name="display_name" defaultValue={m.display_name} required maxLength={80} />
      <label className="f">E-Mail <span className="dim">(Login, nicht änderbar)</span></label><input value={m.email} readOnly disabled />
      <label className="f">Telefon</label><input name="phone" type="tel" defaultValue={m.phone ?? ""} placeholder="+49 …" />
      {staff && <>
        <label className="f">Straße und Hausnummer</label><input name="street" defaultValue={m.street ?? ""} />
        <div className="grid2"><div><label className="f">PLZ</label><input name="zip" inputMode="numeric" defaultValue={m.zip ?? ""} /></div>
          <div><label className="f">Ort</label><input name="city" defaultValue={m.city ?? ""} /></div></div>
        <label className="f">IBAN <span className="dim">(für Auszahlungen)</span></label><input name="iban" defaultValue={m.iban ?? ""} placeholder="DE00 0000 0000 0000 0000 00" autoComplete="off" />
        {freelance && <div className="grid2">
          <div><label className="f">Steuernummer</label><input name="tax_no" defaultValue={m.tax_no ?? ""} /></div>
          <div><label className="f">USt-IdNr. <span className="dim">(optional)</span></label><input name="vat_id" defaultValue={m.vat_id ?? ""} /></div></div>}
        {freelance && <p className="hint">Anschrift und Steuernummer erscheinen auf Ihren Gutschriften.</p>}
      </>}
      {!staff && <><input type="hidden" name="street" value={m.street ?? ""} /><input type="hidden" name="zip" value={m.zip ?? ""} /><input type="hidden" name="city" value={m.city ?? ""} /><input type="hidden" name="iban" value={m.iban ?? ""} /></>}
      {!freelance && <><input type="hidden" name="tax_no" value={m.tax_no ?? ""} /><input type="hidden" name="vat_id" value={m.vat_id ?? ""} /></>}
      {st.error && <p className="lerr">{st.error}</p>}{st.ok && <p className="hint">✓ {st.ok}</p>}
      <button className="cta" style={{ marginTop: 12 }} disabled={pending}>{pending ? "Speichere …" : "Speichern"}</button>
    </form>
  );
}

export function PasswordForm() {
  const [st, action, pending] = useActionState<PState, FormData>(changePassword, {});
  return (
    <form action={action} className="card" key={st.ok ? "ok" : "f"}>
      <h3>Passwort ändern</h3>
      <label className="f">Neues Passwort</label><input type="password" name="pw" autoComplete="new-password" minLength={8} />
      <label className="f">Wiederholen</label><input type="password" name="pw2" autoComplete="new-password" minLength={8} />
      {st.error && <p className="lerr">{st.error}</p>}{st.ok && <p className="hint">✓ {st.ok}</p>}
      <button className="btn2" disabled={pending}>{pending ? "Ändere …" : "Passwort ändern"}</button>
    </form>
  );
}
