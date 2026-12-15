"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { requireSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendInvoice } from "@/lib/mail/send";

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
  try { await sendInvoice(supabaseAdmin(), data as string); } catch (e) { console.log("[sendInvoice]", e); }
  revalidatePath("/firma/rechnungen");
  redirect(`/firma/rechnungen/${data}`);
}

export async function cancelInvoice(docId: string) {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  const { data } = await sb.rpc("cancel_document", { c: s.companyId, p_doc: docId });
  if (data) { try { await sendInvoice(supabaseAdmin(), data as string); } catch (e) { console.log("[sendInvoice]", e); } }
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

/** Manuell (erneut) per E-Mail an den Kunden senden. */
export async function emailDocument(docId: string) {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  const { data: d } = await sb.from("documents").select("id").eq("id", docId).eq("company_id", s.companyId).maybeSingle();
  if (!d) redirect("/firma/rechnungen");
  let r: { ok?: boolean; error?: string; skipped?: boolean };
  try { r = await sendInvoice(supabaseAdmin(), docId, true); } catch (e) { r = { error: e instanceof Error ? e.message : String(e) }; }
  revalidatePath(`/firma/rechnungen/${docId}`);
  redirect(`/firma/rechnungen/${docId}?mail=${r.ok ? "ok" : encodeURIComponent(r.error ?? "Nicht gesendet")}`);
}

export async function saveMailSettings(fd: FormData) {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  await sb.from("companies").update({ auto_send_reports: fd.get("reports") === "on", auto_send_invoices: fd.get("invoices") === "on" }).eq("id", s.companyId);
  revalidatePath("/firma/profil");
}
