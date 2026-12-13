"use client";
import { useActionState } from "react";
import { saveCompany, type RState } from "./actions";

export default function CompanyForm({ address, taxNo, small }: { address: string; taxNo: string; small: boolean }) {
  const [st, action, pending] = useActionState<RState, FormData>(saveCompany, {});
  return (
    <form action={action} className="card">
      <h3>Rechnungsdaten deiner Firma</h3>
      <p className="hint" style={{ marginTop: 0 }}>Pflichtangaben auf jeder Rechnung (§ 14 UStG).</p>
      <label className="f">Anschrift</label><input type="text" name="address" defaultValue={address} placeholder="Straße Nr., PLZ Ort" />
      <label className="f">Steuernummer oder USt-IdNr.</label><input type="text" name="tax_no" defaultValue={taxNo} />
      <label className="rem" style={{ marginTop: 12, color: "inherit" }}><input type="checkbox" name="small_business" defaultChecked={small} /> Kleinunternehmer (§ 19 UStG) – ohne Umsatzsteuer</label>
      {st.error && <p className="lerr">{st.error}</p>}{st.ok && <p className="hint">✓ {st.ok}</p>}
      <button className="btn2" disabled={pending}>Speichern</button>
    </form>
  );
}
