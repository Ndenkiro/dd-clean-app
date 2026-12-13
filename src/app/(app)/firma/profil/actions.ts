"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { requireSession } from "@/lib/session";

export type PState = { error?: string; ok?: string };
const opt = (max: number) => z.string().trim().max(max).transform((v) => v || null);
const Profile = z.object({
  name: z.string().trim().min(2, "Bitte den Firmennamen eingeben.").max(120),
  street: opt(160), zip: opt(10), city: opt(80),
  phone: opt(40), email: z.string().trim().max(120).refine((v) => !v || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Ungültige E-Mail.").transform((v) => v || null),
  website: opt(160), tax_no: opt(40), vat_id: opt(20), register_no: opt(60),
  iban: z.string().trim().max(40).transform((v) => v.replace(/\s+/g, " ").toUpperCase() || null),
  bic: z.string().trim().max(15).transform((v) => v.toUpperCase() || null), bank: opt(80),
  payment_days: z.coerce.number().int().min(0).max(90),
  invoice_note: opt(500),
  brand_color: z.string().trim().refine((v) => !v || /^#[0-9a-fA-F]{6}$/.test(v), "Ungültige Farbe.").transform((v) => v || null),
});

export async function saveProfile(_: PState, fd: FormData): Promise<PState> {
  const s = await requireSession(["owner"]);
  const p = Profile.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;
  const address = [d.street, [d.zip, d.city].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null;
  const sb = await supabaseServer();
  const { error } = await sb.from("companies").update({ ...d, address, small_business: fd.get("small_business") === "on" }).eq("id", s.companyId);
  if (error) return { error: "Speichern fehlgeschlagen." };
  revalidatePath("/", "layout");
  return { ok: "Profil gespeichert." };
}

export async function uploadLogo(_: PState, fd: FormData): Promise<PState> {
  const s = await requireSession(["owner"]);
  const f = fd.get("logo");
  if (!(f instanceof File) || !f.size) return { error: "Bitte eine Bilddatei wählen." };
  if (!["image/png", "image/jpeg", "image/webp", "image/svg+xml"].includes(f.type)) return { error: "Erlaubt: PNG, JPG, WebP oder SVG." };
  if (f.size > 2 * 1024 * 1024) return { error: "Logo ist zu groß (max. 2 MB)." };
  const ext = f.type === "image/svg+xml" ? "svg" : f.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${s.companyId}/logo-${Date.now()}.${ext}`;
  const sb = await supabaseServer();
  const { data: old } = await sb.from("companies").select("logo_path").eq("id", s.companyId).single();
  const up = await sb.storage.from("logos").upload(path, f, { contentType: f.type, cacheControl: "31536000" });
  if (up.error) return { error: "Upload fehlgeschlagen." };
  await sb.from("companies").update({ logo_path: path }).eq("id", s.companyId);
  if (old?.logo_path) await sb.storage.from("logos").remove([old.logo_path]);
  revalidatePath("/", "layout");
  return { ok: "Logo gespeichert." };
}

export async function removeLogo() {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  const { data: old } = await sb.from("companies").select("logo_path").eq("id", s.companyId).single();
  await sb.from("companies").update({ logo_path: null }).eq("id", s.companyId);
  if (old?.logo_path) await sb.storage.from("logos").remove([old.logo_path]);
  revalidatePath("/", "layout");
}
