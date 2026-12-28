"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";

export type PState = { error?: string; ok?: string };

export async function saveMyProfile(_: PState, fd: FormData): Promise<PState> {
  await requireSession(undefined, { skipBilling: true });
  const v = (k: string) => String(fd.get(k) ?? "").trim();
  if (!v("display_name")) return { error: "Bitte einen Namen angeben." };
  const iban = v("iban").replace(/\s/g, "").toUpperCase();
  if (iban && !/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return { error: "IBAN sieht nicht korrekt aus." };
  if (v("zip") && !/^\d{4,5}$/.test(v("zip"))) return { error: "PLZ bitte mit 5 Ziffern." };
  const sb = await supabaseServer();
  const { error } = await sb.rpc("update_my_profile", { p: {
    display_name: v("display_name"), phone: v("phone"), street: v("street"), zip: v("zip"), city: v("city"), iban, tax_no: v("tax_no"), vat_id: v("vat_id") } });
  if (error) return { error: "Speichern fehlgeschlagen." };
  revalidatePath("/", "layout");
  return { ok: "Profil gespeichert." };
}

export async function changePassword(_: PState, fd: FormData): Promise<PState> {
  await requireSession(undefined, { skipBilling: true });
  const a = String(fd.get("pw") ?? ""), b = String(fd.get("pw2") ?? "");
  if (a.length < 8) return { error: "Mindestens 8 Zeichen." };
  if (a !== b) return { error: "Die Passwörter stimmen nicht überein." };
  const sb = await supabaseServer();
  const { error } = await sb.auth.updateUser({ password: a });
  if (error) return { error: error.message.includes("different") ? "Bitte ein neues, anderes Passwort wählen." : "Passwort konnte nicht geändert werden." };
  return { ok: "Passwort geändert." };
}
