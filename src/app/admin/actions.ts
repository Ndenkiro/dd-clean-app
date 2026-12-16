"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/session";

export type AState = { error?: string; ok?: string };

export async function setBlocked(companyId: string, blocked: boolean) {
  const { sb } = await requirePlatformAdmin();
  await sb.rpc("admin_set_blocked", { c: companyId, blocked });
  revalidatePath("/admin");
}

export async function setPlan(companyId: string, plan: string) {
  const { sb } = await requirePlatformAdmin();
  await sb.rpc("admin_set_plan", { c: companyId, p: plan });
  revalidatePath("/admin");
}

export async function deleteCompany(companyId: string, _: AState, fd: FormData): Promise<AState> {
  const { sb } = await requirePlatformAdmin();
  const { error } = await sb.rpc("admin_delete_company", { c: companyId, confirm_name: String(fd.get("confirm") ?? "") });
  if (error) return { error: error.message.includes("mismatch") ? "Der Name stimmt nicht überein." : error.message.includes("last") ? "Die letzte Firma kann nicht gelöscht werden." : "Löschen fehlgeschlagen." };
  revalidatePath("/admin");
  return { ok: "Firma gelöscht." };
}

const Inv = z.object({
  company: z.string().uuid("Bitte eine Firma wählen."),
  description: z.string().trim().min(2, "Bitte eine Leistungsbeschreibung eingeben.").max(300),
  from: z.string().min(10, "Zeitraum fehlt."),
  to: z.string().min(10, "Zeitraum fehlt."),
  net: z.coerce.number().positive("Betrag muss größer als 0 sein.").max(1000000),
});

export async function createInvoice(_: AState, fd: FormData): Promise<AState> {
  const { sb } = await requirePlatformAdmin();
  const p = Inv.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  if (p.data.to < p.data.from) return { error: "Das Enddatum liegt vor dem Startdatum." };
  const { data, error } = await sb.rpc("admin_create_invoice", { c: p.data.company, descr: p.data.description, p_from: p.data.from, p_to: p.data.to, net_amount: p.data.net });
  if (error) return { error: "Rechnung konnte nicht erstellt werden." };
  revalidatePath("/admin");
  redirect(`/admin/rechnungen/${data}`);
}

export async function cancelInvoice(id: string) {
  const { sb } = await requirePlatformAdmin();
  const { data } = await sb.rpc("admin_cancel_invoice", { i: id });
  revalidatePath("/admin");
  if (data) redirect(`/admin/rechnungen/${data}`);
}

export async function saveSettings(_: AState, fd: FormData): Promise<AState> {
  const { sb } = await requirePlatformAdmin();
  const v = (k: string) => String(fd.get(k) ?? "").trim() || null;
  const { error } = await sb.from("platform_settings").update({
    name: v("name") ?? "D&D Clean", address: v("address"), tax_no: v("tax_no"), iban: v("iban"), small_business: fd.get("small_business") === "on",
  }).eq("id", true);
  if (error) return { error: "Speichern fehlgeschlagen." };
  revalidatePath("/admin");
  return { ok: "Gespeichert." };
}

export async function setExempt(companyId: string, v: boolean) {
  const { sb } = await requirePlatformAdmin();
  await sb.rpc("admin_set_exempt", { c: companyId, v });
  revalidatePath("/admin");
}
