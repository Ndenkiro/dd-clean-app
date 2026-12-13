import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

export type Role = "owner" | "admin" | "staff" | "client";
export type Session = {
  userId: string; email: string; name: string; role: Role; companyId: string; companyName: string; clientId: string | null;
  platformAdmin: boolean; companyLogo: string | null;
};

async function isPlatformAdmin(sb: Awaited<ReturnType<typeof supabaseServer>>) {
  const { data } = await sb.rpc("is_platform_admin");
  return data === true;
}

/** Angemeldeter Benutzer + seine Firma/Rolle. Leitet ohne Login, ohne Firma oder bei gesperrter Firma um. */
export async function requireSession(allowed?: Role[]): Promise<Session> {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");
  await sb.rpc("accept_pending_invites"); // offene Einladungen für diese (bestätigte) E-Mail annehmen
  const [{ data: m, error: memErr }, platformAdmin] = await Promise.all([
    sb.from("members").select("company_id, role, display_name, email, client_id, companies(name,logo_path)")
      .eq("user_id", user.id).eq("active", true).order("created_at").limit(1).maybeSingle(),
    isPlatformAdmin(sb),
  ]);
  if (!m) { console.log("[session] keine Firma für", user.email, "platformAdmin:", platformAdmin, memErr?.message ?? ""); redirect(platformAdmin ? "/admin" : "/register?step=company"); }
  const company = m.companies as unknown as { name?: string; logo_path?: string | null } | null;
  if (!company) { console.log("[session] Firma nicht lesbar/gesperrt für", user.email); redirect(platformAdmin ? "/admin" : "/gesperrt"); } // Firma gesperrt → keine Leserechte mehr
  const s: Session = {
    userId: user.id, email: m.email, name: m.display_name, role: m.role as Role, companyId: m.company_id,
    companyName: company.name ?? "", clientId: m.client_id, platformAdmin, companyLogo: company.logo_path ?? null,
  };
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
