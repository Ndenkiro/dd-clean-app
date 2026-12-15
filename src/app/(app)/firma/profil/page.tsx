import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { logoUrl } from "@/lib/logo";
import FirmaNav from "../FirmaNav";
import { saveMailSettings } from "../rechnungen/actions";
import { LogoForm, ProfileForm, type Co } from "./ProfileForms";

export default async function Profil() {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  const { data: c } = await sb.from("companies")
    .select("name,street,zip,city,phone,email,website,tax_no,vat_id,register_no,iban,bic,bank,payment_days,invoice_note,brand_color,small_business,logo_path,auto_send_reports,auto_send_invoices")
    .eq("id", s.companyId).single();
  return (
    <main className="enter">
      <FirmaNav active="profil" owner />
      <h2>Firmenprofil</h2>
      <p className="sub">Diese Angaben erscheinen auf Rechnungen, Gutschriften, Stundennachweisen und im Live-Link für Kunden.</p>
      <div className="cols">
        <section><LogoForm url={logoUrl(c?.logo_path)} />
          <form action={saveMailSettings} className="card" style={{ marginTop: 16 }}>
            <h3>Automatischer E-Mail-Versand</h3>
            <p className="hint">Gesendet wird über das unter „Eingang“ verbundene Postfach an die E-Mail des Kunden.</p>
            <label className="rem" style={{ marginTop: 10, color: "inherit", display: "block" }}><input type="checkbox" name="reports" defaultChecked={c?.auto_send_reports ?? true} /> Reinigungsbericht nach Abschluss senden</label>
            <label className="rem" style={{ marginTop: 10, color: "inherit", display: "block" }}><input type="checkbox" name="invoices" defaultChecked={c?.auto_send_invoices ?? true} /> Rechnungen &amp; Stornos automatisch senden</label>
            <button className="cta" style={{ marginTop: 10 }}>Speichern</button>
          </form></section>
        <section><ProfileForm c={c as Co} /></section>
      </div>
    </main>
  );
}
