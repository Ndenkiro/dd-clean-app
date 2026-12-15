"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { requireSession } from "@/lib/session";

export type TState = { error?: string; link?: string; name?: string };

const Inv = z.object({
  name: z.string().trim().min(2, "Bitte den Namen eingeben."),
  email: z.string().trim().toLowerCase().email("Bitte eine gültige E-Mail eingeben."),
  role: z.enum(["staff", "admin"]),
  rate: z.union([z.literal(""), z.coerce.number().min(0).max(500)]).optional(),
  status: z.enum(["employee", "freelance_small", "freelance_vat"]),
});

export async function invite(_: TState, fd: FormData): Promise<TState> {
  const s = await requireSession(["owner", "admin"]);
  const p = Inv.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  if (p.data.role === "admin" && s.role !== "owner") return { error: "Nur der Inhaber kann Admins einladen." };
  const sb = await supabaseServer();
  const { data: exists } = await sb.from("members").select("user_id").eq("company_id", s.companyId).ilike("email", p.data.email).maybeSingle();
  if (exists) return { error: "Diese Person ist schon im Team." };
  const { data, error } = await sb.from("invites").insert({
    company_id: s.companyId, email: p.data.email, display_name: p.data.name, role: p.data.role,
    hourly_rate: p.data.rate === "" || p.data.rate === undefined ? null : p.data.rate, staff_status: p.data.status,
  }).select("token").single();
  let token = data?.token as string | undefined;
  if (error) {
    // offene Einladung existiert schon → deren Link zurückgeben
    const { data: old } = await sb.from("invites").select("token").eq("company_id", s.companyId).ilike("email", p.data.email).is("accepted_at", null).maybeSingle();
    if (!old) return { error: "Einladung konnte nicht erstellt werden." };
    token = old.token;
  }
  revalidatePath("/firma/team");
  return { link: `${process.env.NEXT_PUBLIC_APP_URL}/register?invite=${token}`, name: p.data.name };
}

export async function revokeInvite(id: string) {
  const s = await requireSession(["owner", "admin"]);
  const sb = await supabaseServer();
  await sb.from("invites").delete().eq("id", id).eq("company_id", s.companyId).is("accepted_at", null);
  revalidatePath("/firma/team");
}

export async function setActive(userId: string, active: boolean) {
  const s = await requireSession(["owner"]);
  if (userId === s.userId) return;
  const sb = await supabaseServer();
  await sb.from("members").update({ active }).eq("company_id", s.companyId).eq("user_id", userId);
  revalidatePath("/firma/team");
}

export async function setRate(userId: string, fd: FormData) {
  const s = await requireSession(["owner"]);
  const rate = Number(String(fd.get("rate") ?? "").replace(",", "."));
  const status = String(fd.get("status") ?? "employee");
  if (!["employee", "freelance_small", "freelance_vat"].includes(status) || !(rate >= 0 && rate <= 500)) return;
  const sb = await supabaseServer();
  await sb.from("members").update({ hourly_rate: rate, staff_status: status }).eq("company_id", s.companyId).eq("user_id", userId);
  revalidatePath("/firma/team");
}

/** Kunden ins Kundenportal einladen (über die Kunden-E-Mail aus dem Objekt). */
export async function inviteClient(clientId: string): Promise<TState> {
  const s = await requireSession(["owner", "admin"]);
  const sb = await supabaseServer();
  const { data: cl } = await sb.from("clients").select("id,name,email").eq("id", clientId).eq("company_id", s.companyId).maybeSingle();
  if (!cl) return { error: "Kunde nicht gefunden." };
  if (!cl.email) return { error: "Beim Kunden ist keine E-Mail hinterlegt (Objekt bearbeiten → E-Mail für Berichte)." };
  const email = String(cl.email).toLowerCase();
  const { data: open } = await sb.from("invites").select("token").eq("company_id", s.companyId).ilike("email", email).is("accepted_at", null).maybeSingle();
  let token = open?.token as string | undefined;
  if (!token) {
    const { data, error } = await sb.from("invites").insert({ company_id: s.companyId, email, display_name: cl.name, role: "client", client_id: cl.id }).select("token").single();
    if (error) return { error: "Einladung konnte nicht erstellt werden." };
    token = data.token;
  }
  return { link: `${process.env.NEXT_PUBLIC_APP_URL}/register?invite=${token}`, name: cl.name };
}
