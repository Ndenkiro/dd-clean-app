import Link from "next/link";
import { requireSession, homeFor, ROLE_LABEL } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { pushPublicKey } from "@/lib/push";
import PushSetup from "@/components/PushSetup";
import { PasswordForm, ProfileForm } from "./Forms";

export default async function MeinProfil() {
  const s = await requireSession(undefined, { skipBilling: true });
  const sb = await supabaseServer();
  const { data: m } = await sb.from("members").select("display_name,email,phone,street,zip,city,iban,tax_no,vat_id,staff_status,hourly_rate")
    .eq("company_id", s.companyId).eq("user_id", s.userId).single();
  const staff = s.role !== "client";
  const freelance = !!m?.staff_status && m.staff_status !== "employee";
  return (
    <main className="narrow enter">
      <p><Link className="ghost" href={homeFor(s.role)}>‹ Zurück</Link></p>
      <h2>Mein Profil</h2>
      <p className="sub">{ROLE_LABEL[s.role]} bei {s.companyName}{m?.hourly_rate && s.role === "staff" ? ` · Stundensatz ${Number(m.hourly_rate).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}` : ""}</p>
      <PushSetup vapid={pushPublicKey()} />
      {m && <ProfileForm m={m} staff={staff} freelance={freelance} />}
      <div style={{ height: 16 }} />
      <PasswordForm />
      {s.role === "staff" && <p className="hint">Stundensatz und Beschäftigungsart legt Ihre Firma fest.</p>}
    </main>
  );
}
