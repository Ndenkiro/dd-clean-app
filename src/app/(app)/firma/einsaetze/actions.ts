"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { requireSession } from "@/lib/session";
import { buildChecklist, type RoomCounts, type Service } from "@/lib/catalog";

export type MState = { error?: string; ok?: string };

const Plan = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Bitte ein Datum wählen."),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Bitte eine Uhrzeit wählen."),
  staff: z.string().uuid("Bitte eine Reinigungskraft wählen."),
  checkin: z.union([z.literal(""), z.string().regex(/^\d{2}:\d{2}$/)]),
  note: z.string().trim().max(500),
});

export async function planMission(propertyId: string, _: MState, fd: FormData): Promise<MState> {
  const s = await requireSession(["owner", "admin"]);
  const p = Plan.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const sb = await supabaseServer();
  const { data: prop } = await sb.from("properties").select("rooms,service").eq("id", propertyId).eq("company_id", s.companyId).is("archived_at", null).maybeSingle();
  if (!prop) return { error: "Objekt nicht gefunden." };
  const { data: staff } = await sb.from("members").select("user_id").eq("company_id", s.companyId).eq("user_id", p.data.staff).eq("active", true).maybeSingle();
  if (!staff) return { error: "Diese Person ist nicht (mehr) im Team." };
  const checklist = buildChecklist(prop.rooms as RoomCounts, prop.service as Service);
  const { error } = await sb.from("missions").insert({
    company_id: s.companyId, property_id: propertyId, staff_user_id: p.data.staff, scheduled_date: p.data.date, scheduled_time: p.data.time,
    guest_checkin: p.data.checkin || null, service: prop.service, checklist, note: p.data.note || null,
    checks: Object.fromEntries(checklist.map((r) => [r.key, r.items.map(() => false)])),
  });
  if (error) return { error: "Einsatz konnte nicht angelegt werden." };
  revalidatePath(`/firma/objekte/${propertyId}`); revalidatePath("/firma");
  return { ok: "Einsatz angelegt." };
}

export async function cancelMission(id: string) {
  const s = await requireSession(["owner", "admin"]);
  const sb = await supabaseServer();
  await sb.from("missions").update({ status: "cancelled" }).eq("id", id).eq("company_id", s.companyId).eq("status", "planned");
  revalidatePath("/firma");
  redirect("/firma");
}

export async function reassignMission(id: string, fd: FormData) {
  const s = await requireSession(["owner", "admin"]);
  const staff = String(fd.get("staff") ?? "");
  const sb = await supabaseServer();
  await sb.from("missions").update({ staff_user_id: staff }).eq("id", id).eq("company_id", s.companyId).eq("status", "planned");
  revalidatePath(`/firma/einsaetze/${id}`);
}

export async function deleteMission(id: string, propertyId: string): Promise<MState> {
  const s = await requireSession(["owner", "admin"]);
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("delete_mission", { c: s.companyId, mid: id });
  if (error) return { error: error.message.includes("billed") ? "Bereits abgerechnet – zuerst die Rechnung/Abrechnung stornieren oder löschen." : "Löschen fehlgeschlagen." };
  const paths = (data as string[]) ?? [];
  const photos = paths.filter((p) => !p.endsWith("signature.png")), sigs = paths.filter((p) => p.endsWith("signature.png"));
  if (photos.length) await sb.storage.from("photos").remove(photos);
  if (sigs.length) await sb.storage.from("signatures").remove(sigs);
  revalidatePath("/firma"); revalidatePath(`/firma/objekte/${propertyId}`);
  redirect(`/firma/objekte/${propertyId}`);
}
