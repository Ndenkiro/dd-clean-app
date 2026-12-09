import AuthShell from "@/components/AuthShell";
import RegisterForm from "./RegisterForm";
import InviteRegisterForm from "./InviteRegisterForm";
import { supabaseServer } from "@/lib/supabase/server";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const { invite } = await searchParams;
  const sb = await supabaseServer();
  if (invite) {
    const { data } = await sb.rpc("invite_info", { tok: invite });
    const i = data as null | { company: string; email: string; name: string };
    if (!i) return <AuthShell><div className="lcard"><h2>Einladung ungültig</h2><p className="sub">Der Link ist abgelaufen oder wurde schon benutzt. Haben Sie schon ein Konto, melden Sie sich einfach an.</p><a className="cta" style={{ display: "block", textAlign: "center", textDecoration: "none" }} href="/login">Zur Anmeldung</a></div></AuthShell>;
    return <AuthShell><InviteRegisterForm token={invite} company={i.company} email={i.email} name={i.name} /></AuthShell>;
  }
  const { data: { user } } = await sb.auth.getUser();
  return <AuthShell><RegisterForm companyOnly={!!user} /></AuthShell>;
}
