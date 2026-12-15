"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";

export type CState = { error?: string; ok?: string };

export async function saveClient(_: CState, fd: FormData): Promise<CState> {
  const s = await requireSession(["owner", "admin"]);
  const v = (k: string) => String(fd.get(k) ?? "").trim();
  const name = v("name"), email = v("email").toLowerCase(), id = v("id");
  if (!name) return { error: "Name fehlt." };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "E-Mail ungültig." };
  const row = { name, email: email || null, phone: v("phone") || null, address: v("address") || null };
  const sb = await supabaseServer();
  const { error } = id
    ? await sb.from("clients").update(row).eq("id", id).eq("company_id", s.companyId)
    : await sb.from("clients").insert({ ...row, company_id: s.companyId });
  if (error) return { error: "Speichern fehlgeschlagen." };
  revalidatePath("/firma/kunden");
  return { ok: "Gespeichert." };
}
