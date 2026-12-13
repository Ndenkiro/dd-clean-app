import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { logoUrl } from "@/lib/logo";
import FirmaNav from "../FirmaNav";
import { LogoForm, ProfileForm, type Co } from "./ProfileForms";

export default async function Profil() {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  const { data: c } = await sb.from("companies")
    .select("name,street,zip,city,phone,email,website,tax_no,vat_id,register_no,iban,bic,bank,payment_days,invoice_note,brand_color,small_business,logo_path")
    .eq("id", s.companyId).single();
  return (
    <main className="enter">
      <FirmaNav active="profil" owner />
      <h2>Firmenprofil</h2>
      <p className="sub">Diese Angaben erscheinen auf Rechnungen, Gutschriften, Stundennachweisen und im Live-Link für Kunden.</p>
      <div className="cols">
        <section><LogoForm url={logoUrl(c?.logo_path)} /></section>
        <section><ProfileForm c={c as Co} /></section>
      </div>
    </main>
  );
}
