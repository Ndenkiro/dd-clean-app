"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { requireSession } from "@/lib/session";

export type RState = { error?: string; ok?: string };

export async function saveCompany(_: RState, fd: FormData): Promise<RState> {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  const v = (k: string) => String(fd.get(k) ?? "").trim() || null;
  const { error } = await sb.from("companies").update({
    address: v("address"), tax_no: v("tax_no"), small_business: fd.get("small_business") === "on",
  }).eq("id", s.companyId);
  if (error) return { error: "Speichern fehlgeschlagen." };
  revalidatePath("/firma/rechnungen");
  return { ok: "Gespeichert." };
}

export async function saveClientAddress(clientId: string, fd: FormData) {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  await sb.from("clients").update({ address: String(fd.get("address") ?? "").trim() || null }).eq("id", clientId).eq("company_id", s.companyId);
  revalidatePath("/firma/rechnungen");
}

export async function createInvoice(clientId: string, from: string, to: string) {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("create_client_invoice", { c: s.companyId, p_client: clientId, p_from: from, p_to: to });
  if (error) { console.log("[createInvoice]", error.message); redirect(`/firma/rechnungen?from=${from}&to=${to}&err=1`); }
  revalidatePath("/firma/rechnungen");
  redirect(`/firma/rechnungen/${data}`);
}

export async function cancelInvoice(docId: string) {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  const { data } = await sb.rpc("cancel_document", { c: s.companyId, p_doc: docId });
  revalidatePath("/firma/rechnungen");
  redirect(`/firma/rechnungen/${data ?? docId}`);
}

export async function createStaffStatement(userId: string, from: string, to: string) {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("create_staff_statement", { c: s.companyId, p_user: userId, p_from: from, p_to: to });
  if (error) { console.log("[createStaffStatement]", error.message); redirect(`/firma/rechnungen?from=${from}&to=${to}&err=1`); }
  revalidatePath("/firma/rechnungen");
  redirect(`/firma/rechnungen/${data}`);
}

export async function deleteDocument(docId: string) {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  const { error } = await sb.rpc("delete_document", { c: s.companyId, p_doc: docId });
  if (error) redirect(`/firma/rechnungen/${docId}?del=${encodeURIComponent(error.message)}`);
  revalidatePath("/firma/rechnungen");
  redirect("/firma/rechnungen");
}
