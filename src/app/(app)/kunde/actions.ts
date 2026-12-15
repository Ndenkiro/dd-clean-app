"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";

export type KState = { error?: string; ok?: string };

export async function requestCleaning(_: KState, fd: FormData): Promise<KState> {
  await requireSession(["client"]);
  const v = (k: string) => String(fd.get(k) ?? "").trim();
  if (!v("property")) return { error: "Bitte ein Objekt wählen." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v("date"))) return { error: "Bitte ein Datum wählen." };
  if (!/^\d{2}:\d{2}$/.test(v("time"))) return { error: "Bitte eine Uhrzeit wählen." };
  const sb = await supabaseServer();
  const { error } = await sb.rpc("client_request", { p_property: v("property"), p_date: v("date"), p_time: v("time"),
    p_checkin: /^\d{2}:\d{2}$/.test(v("checkin")) ? v("checkin") : null, p_note: v("note").slice(0, 1000) });
  if (error) return { error: error.message.includes("past") ? "Das Datum liegt in der Vergangenheit." : "Anfrage konnte nicht gesendet werden." };
  revalidatePath("/kunde");
  return { ok: "Anfrage gesendet – wir bestätigen den Termin in Kürze." };
}
