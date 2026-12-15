"use server";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import { supabaseServer } from "@/lib/supabase/server";
import { requireSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendReport } from "@/lib/mail/send";

async function ctx() {
  const s = await requireSession(["staff", "admin", "owner"]);
  return { s, sb: await supabaseServer() };
}

export async function startMission(id: string) {
  const { sb } = await ctx();
  const { error } = await sb.rpc("start_mission", { mid: id });
  if (error) return { error: "Start nicht möglich." };
  revalidatePath(`/team/einsatz/${id}`);
  return { ok: true };
}

export async function toggleCheck(id: string, room: string, idx: number, val: boolean) {
  const { sb } = await ctx();
  const { data, error } = await sb.rpc("set_check", { mid: id, room, idx, val });
  if (error) return { error: "Nicht gespeichert – bitte erneut versuchen." };
  return { arr: data as boolean[] };
}

export async function uploadPhoto(id: string, room: string, fd: FormData) {
  const { s, sb } = await ctx();
  const file = fd.get("file");
  if (!(file instanceof File) || !file.type.startsWith("image/")) return { error: "Bitte ein Foto wählen." };
  if (file.size > 8 * 1024 * 1024) return { error: "Foto ist zu groß (max. 8 MB)." };
  const path = `${s.companyId}/${id}/${randomUUID()}.jpg`;
  const up = await sb.storage.from("photos").upload(path, file, { contentType: "image/jpeg", upsert: false });
  if (up.error) return { error: "Upload fehlgeschlagen." };
  const { error } = await sb.from("mission_photos").insert({ company_id: s.companyId, mission_id: id, room_key: room, storage_path: path });
  if (error) { await sb.storage.from("photos").remove([path]); return { error: "Foto konnte nicht zugeordnet werden." }; }
  const { data } = await sb.storage.from("photos").createSignedUrl(path, 3600);
  return { url: data?.signedUrl ?? "", path };
}

export async function finishMission(id: string, sigDataUrl: string, refill: string[], found: string, remarks: string, handover: string) {
  const { s, sb } = await ctx();
  let sigPath: string | null = null;
  const m = /^data:image\/png;base64,(.+)$/.exec(sigDataUrl);
  if (!m) return { error: "Bitte unterschreiben." };
  sigPath = `${s.companyId}/${id}/signature.png`;
  const up = await sb.storage.from("signatures").upload(sigPath, Buffer.from(m[1], "base64"), { contentType: "image/png", upsert: true });
  if (up.error) return { error: "Unterschrift konnte nicht gespeichert werden." };
  const { error } = await sb.rpc("finish_mission", { mid: id, sig: sigPath, p_refill: refill, p_found: found, p_remarks: remarks, p_handover: handover });
  if (error) {
    const miss = /incomplete: (.+)/.exec(error.message)?.[1];
    return { error: miss ? `Noch offen: ${miss}` : "Abschluss nicht möglich." };
  }
  // Bericht automatisch an den Kunden senden (Fehler blockieren den Abschluss nicht)
  sendReport(supabaseAdmin(), id).then((r) => { if ("error" in r && r.error) console.log("[sendReport]", r.error); })
    .catch((e) => console.log("[sendReport]", e instanceof Error ? e.message : e));
  revalidatePath("/team");
  return { ok: true };
}
