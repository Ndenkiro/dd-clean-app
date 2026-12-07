import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

export type Role = "owner" | "admin" | "staff" | "client";
export type Session = {
  userId: string; email: string; name: string; role: Role; companyId: string; companyName: string; clientId: string | null;
};

/** Angemeldeter Benutzer + seine Firma/Rolle. Leitet ohne Login bzw. ohne Mitgliedschaft um. */
export async function requireSession(allowed?: Role[]): Promise<Session> {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");
  const { data: m } = await sb
    .from("members")
    .select("company_id, role, display_name, email, client_id, companies(name)")
    .eq("user_id", user.id).eq("active", true)
    .order("created_at").limit(1).maybeSingle();
  if (!m) redirect("/register?step=company");
  const s: Session = {
    userId: user.id, email: m.email, name: m.display_name, role: m.role as Role, companyId: m.company_id,
    companyName: (m.companies as unknown as { name?: string } | null)?.name ?? "", clientId: m.client_id,
  };
  if (allowed && !allowed.includes(s.role)) redirect("/");
  return s;
}

export const homeFor = (r: Role) => (r === "staff" ? "/team" : r === "client" ? "/kunde" : "/firma");
export const ROLE_LABEL: Record<Role, string> = { owner: "Inhaber", admin: "Disposition / Admin", staff: "Reinigungskraft", client: "Kunde" };
