"use client";
import { useActionState } from "react";
import { saveSettings, type AState } from "./actions";

export type Settings = { name: string; address: string | null; tax_no: string | null; iban: string | null; small_business: boolean };

export default function SettingsForm({ s }: { s: Settings }) {
  const [st, action, pending] = useActionState<AState, FormData>(saveSettings, {});
  return (
    <form action={action} className="card">
      <h3>Rechnungsaussteller (Plattform)</h3>
      <label className="f">Firmenname</label><input type="text" name="name" defaultValue={s.name} />
      <label className="f">Anschrift</label><input type="text" name="address" defaultValue={s.address ?? ""} placeholder="Straße, PLZ Ort" />
      <div className="grid2">
        <div><label className="f">Steuernummer / USt-IdNr.</label><input type="text" name="tax_no" defaultValue={s.tax_no ?? ""} /></div>
        <div><label className="f">IBAN</label><input type="text" name="iban" defaultValue={s.iban ?? ""} /></div>
      </div>
      <label className="rem" style={{ marginTop: 12, color: "inherit" }}><input type="checkbox" name="small_business" defaultChecked={s.small_business} /> Kleinunternehmer (§ 19 UStG) – ohne Umsatzsteuer</label>
      {st.error && <p className="lerr">{st.error}</p>}{st.ok && <p className="hint">{st.ok}</p>}
      <button className="btn2" disabled={pending}>Speichern</button>
    </form>
  );
}
