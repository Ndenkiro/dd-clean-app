import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

export type Role = "owner" | "admin" | "staff" | "client";
export type Session = {
  userId: string; email: string; name: string; role: Role; companyId: string; companyName: string; clientId: string | null;
  platformAdmin: boolean; companyLogo: string | null; billing: Billing;
};

export type Billing = { exempt: boolean; trialEndsAt: string | null; status: string | null; periodEnd: string | null; access: boolean; trialDaysLeft: number | null };

/** Zugang: befreit, aktives Abo (inkl. Zahlung in Klärung) oder Testphase läuft. */
export function billingOf(c: { billing_exempt?: boolean; trial_ends_at?: string | null; sub_status?: string | null; current_period_end?: string | null }): Billing {
  const trialLeft = c.trial_ends_at ? Math.ceil((new Date(c.trial_ends_at).getTime() - Date.now()) / 864e5) : null;
  const subOk = ["active", "trialing", "past_due"].includes(c.sub_status ?? "");
  return { exempt: !!c.billing_exempt, trialEndsAt: c.trial_ends_at ?? null, status: c.sub_status ?? null, periodEnd: c.current_period_end ?? null,
    access: !!c.billing_exempt || subOk || (trialLeft ?? 0) > 0, trialDaysLeft: trialLeft };
}

async function isPlatformAdmin(sb: Awaited<ReturnType<typeof supabaseServer>>) {
  const { data } = await sb.rpc("is_platform_admin");
  return data === true;
}

/** Angemeldeter Benutzer + seine Firma/Rolle. Leitet ohne Login, ohne Firma oder bei gesperrter Firma um. */
export async function requireSession(allowed?: Role[], opts?: { skipBilling?: boolean }): Promise<Session> {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");
  await sb.rpc("accept_pending_invites"); // offene Einladungen für diese (bestätigte) E-Mail annehmen
  const [{ data: m, error: memErr }, platformAdmin] = await Promise.all([
    sb.from("members").select("company_id, role, display_name, email, client_id, companies(name,logo_path,billing_exempt,trial_ends_at,sub_status,current_period_end)")
      .eq("user_id", user.id).eq("active", true).order("created_at").limit(1).maybeSingle(),
    isPlatformAdmin(sb),
  ]);
  if (!m) { console.log("[session] keine Firma für", user.email, "platformAdmin:", platformAdmin, memErr?.message ?? ""); redirect(platformAdmin ? "/admin" : "/register?step=company"); }
  const company = m.companies as unknown as { name?: string; logo_path?: string | null; billing_exempt?: boolean; trial_ends_at?: string | null; sub_status?: string | null; current_period_end?: string | null } | null;
  if (!company) { console.log("[session] Firma nicht lesbar/gesperrt für", user.email); redirect(platformAdmin ? "/admin" : "/gesperrt"); } // Firma gesperrt → keine Leserechte mehr
  const s: Session = {
    userId: user.id, email: m.email, name: m.display_name, role: m.role as Role, companyId: m.company_id,
    companyName: company.name ?? "", clientId: m.client_id, platformAdmin, companyLogo: company.logo_path ?? null, billing: billingOf(company),
  };
  if (!opts?.skipBilling && !s.billing.access && !platformAdmin) redirect(s.role === "owner" ? "/firma/abo" : "/gesperrt?abo=1");
  if (allowed && !allowed.includes(s.role)) redirect("/");
  return s;
}

/** Nur für Plattform-Admins (Super-Admin). */
export async function requirePlatformAdmin() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");
  if (!(await isPlatformAdmin(sb))) redirect("/");
  return { sb, userId: user.id, email: user.email ?? "" };
}

export const homeFor = (r: Role) => (r === "staff" ? "/team" : r === "client" ? "/kunde" : "/firma");
export const ROLE_LABEL: Record<Role, string> = { owner: "Inhaber", admin: "Disposition / Admin", staff: "Reinigungskraft", client: "Kunde" };
