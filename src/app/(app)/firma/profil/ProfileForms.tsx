"use client";
import { useActionState, useState } from "react";
import { saveProfile, uploadLogo, removeLogo, type PState } from "./actions";

export type Co = { name: string; street: string | null; zip: string | null; city: string | null; phone: string | null; email: string | null;
  website: string | null; tax_no: string | null; vat_id: string | null; register_no: string | null; iban: string | null; bic: string | null;
  bank: string | null; payment_days: number; invoice_note: string | null; brand_color: string | null; small_business: boolean };

export function LogoForm({ url }: { url: string | null }) {
  const [st, action, pending] = useActionState<PState, FormData>(uploadLogo, {});
  const [preview, setPreview] = useState<string | null>(null);
  return (
    <form action={action} className="card">
      <h3>Logo</h3>
      <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <div className="logobox">{preview || url ? <img src={preview ?? url!} alt="Firmenlogo" /> : <span>Kein Logo</span>}</div>
        <div style={{ flex: 1, minWidth: 200 }}>
          <input type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={(e) => { const f = e.target.files?.[0]; setPreview(f ? URL.createObjectURL(f) : null); }} />
          <p className="hint">PNG mit transparentem Hintergrund ist ideal · max. 2 MB. Erscheint in der App, auf Rechnungen und im Kunden-Link.</p>
        </div>
      </div>
      {st.error && <p className="lerr">{st.error}</p>}{st.ok && <p className="hint">✓ {st.ok}</p>}
      <div className="mact">
        <button className="btn2" style={{ marginTop: 0 }} disabled={pending}>{pending ? "Lade hoch …" : "Logo speichern"}</button>
        {url && <button type="button" className="ghost" onClick={() => removeLogo()}>Entfernen</button>}
      </div>
    </form>
  );
}

export function ProfileForm({ c }: { c: Co }) {
  const [st, action, pending] = useActionState<PState, FormData>(saveProfile, {});
  const v = (x: string | null) => x ?? "";
  return (
    <form action={action}>
      <div className="card">
        <h3>Firma &amp; Adresse</h3>
        <label className="f">Firmenname</label><input type="text" name="name" defaultValue={c.name} />
        <label className="f">Straße und Hausnummer</label><input type="text" name="street" defaultValue={v(c.street)} autoComplete="street-address" />
        <div className="grid2" style={{ gridTemplateColumns: "1fr 2fr" }}>
          <div><label className="f">PLZ</label><input type="text" name="zip" defaultValue={v(c.zip)} inputMode="numeric" /></div>
          <div><label className="f">Ort</label><input type="text" name="city" defaultValue={v(c.city)} /></div>
        </div>
      </div>
      <div className="card">
        <h3>Kontakt</h3>
        <div className="grid2">
          <div><label className="f">Telefon</label><input type="text" name="phone" defaultValue={v(c.phone)} inputMode="tel" /></div>
          <div><label className="f">E-Mail</label><input type="email" name="email" defaultValue={v(c.email)} /></div>
        </div>
        <label className="f">Website</label><input type="text" name="website" defaultValue={v(c.website)} placeholder="www.…" />
      </div>
      <div className="card">
        <h3>Steuern</h3>
        <div className="grid2">
          <div><label className="f">Steuernummer</label><input type="text" name="tax_no" defaultValue={v(c.tax_no)} /></div>
          <div><label className="f">USt-IdNr. <span className="dim">(optional)</span></label><input type="text" name="vat_id" defaultValue={v(c.vat_id)} placeholder="DE…" /></div>
        </div>
        <label className="f">Handelsregister <span className="dim">(optional)</span></label><input type="text" name="register_no" defaultValue={v(c.register_no)} placeholder="z. B. HRB 12345, AG Nürnberg" />
        <label className="rem" style={{ marginTop: 12, color: "inherit" }}><input type="checkbox" name="small_business" defaultChecked={c.small_business} /> Kleinunternehmer (§ 19 UStG) – Rechnungen ohne Umsatzsteuer</label>
      </div>
      <div className="card">
        <h3>Bank &amp; Rechnungen</h3>
        <label className="f">IBAN</label><input type="text" name="iban" defaultValue={v(c.iban)} />
        <div className="grid2">
          <div><label className="f">BIC</label><input type="text" name="bic" defaultValue={v(c.bic)} /></div>
          <div><label className="f">Bank</label><input type="text" name="bank" defaultValue={v(c.bank)} /></div>
        </div>
        <div className="grid2">
          <div><label className="f">Zahlungsziel (Tage)</label><input type="number" name="payment_days" min={0} max={90} defaultValue={c.payment_days} /></div>
          <div><label className="f">Markenfarbe</label><input type="color" name="brand_color" defaultValue={c.brand_color ?? "#1593d8"} style={{ height: 46, width: "100%" }} /></div>
        </div>
        <label className="f">Zusatztext auf Rechnungen <span className="dim">(optional)</span></label>
        <textarea name="invoice_note" defaultValue={v(c.invoice_note)} placeholder="z. B. Vielen Dank für Ihren Auftrag!" />
      </div>
      {st.error && <p className="lerr">{st.error}</p>}{st.ok && <p className="hint">✓ {st.ok}</p>}
      <div className="dock"><div className="in"><button className="cta" disabled={pending}>{pending ? "Speichere …" : "Profil speichern"}</button></div></div>
    </form>
  );
}
