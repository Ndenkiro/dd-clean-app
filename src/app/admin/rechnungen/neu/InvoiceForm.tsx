"use client";
import { useActionState } from "react";
import { createInvoice, type AState } from "../../actions";

export default function InvoiceForm({ companies, preset, small }: { companies: { id: string; name: string }[]; preset?: string; small: boolean }) {
  const [st, action, pending] = useActionState<AState, FormData>(createInvoice, {});
  const d = new Date(), first = new Date(d.getFullYear(), d.getMonth(), 1), last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  return (
    <form action={action}>
      <label className="f">Firma</label>
      <select name="company" defaultValue={preset ?? ""}><option value="" disabled>– wählen –</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <label className="f">Leistung</label>
      <input type="text" name="description" defaultValue={`Nutzung app.d-d-clean.de – ${d.toLocaleDateString("de-DE", { month: "long", year: "numeric" })}`} />
      <div className="grid2">
        <div><label className="f">Zeitraum von</label><input type="date" name="from" defaultValue={iso(first)} /></div>
        <div><label className="f">bis</label><input type="date" name="to" defaultValue={iso(last)} /></div>
      </div>
      <label className="f">Nettobetrag</label>
      <div className="eurin"><input type="number" name="net" min={0} step={0.01} placeholder="29.00" /><span>€ {small ? "(§ 19 UStG, ohne USt)" : "+ 19 % USt"}</span></div>
      {st.error && <p className="lerr">{st.error}</p>}
      <button className="cta" style={{ marginTop: 16 }} disabled={pending}>{pending ? "Erstelle …" : "Rechnung erstellen"}</button>
      <p className="hint">Die Nummer wird fortlaufend vergeben (PL-Jahr-Nr.). Rechnungen können nicht gelöscht, nur storniert werden.</p>
    </form>
  );
}
