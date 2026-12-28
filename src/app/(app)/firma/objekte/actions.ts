"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { requireSession } from "@/lib/session";
import { ROOM_ORDER, ROOMS, buildChecklist } from "@/lib/catalog";

const Prop = z.object({
  name: z.string().trim().min(1, "Bitte einen Namen eingeben.").max(120),
  address: z.string().trim().max(200).optional().default(""),
  clientName: z.string().trim().max(120).optional().default(""),
  clientEmail: z.union([z.literal(""), z.string().trim().toLowerCase().email("Ungültige E-Mail des Kunden.")]).default(""),
  type: z.enum(["apartment", "house", "studio", "room", "office", "industry"]),
  service: z.enum(["airbnb", "weekly", "final", "deep"]),
  priceMode: z.enum(["flat", "hourly"]),
  price: z.coerce.number().min(0).max(100000),
  access: z.string().trim().max(1000).optional().default(""),
  rooms: z.string(),
});

export type PropState = { error?: string };

function parseRooms(json: string) {
  const raw = JSON.parse(json || "{}") as Record<string, unknown>;
  const out: Record<string, number> = {};
  for (const k of ROOM_ORDER) { const n = Math.round(Number(raw[k] ?? 0)); if (n > 0) out[k] = Math.min(n, ROOMS[k].max); }
  return out;
}

/** Kunde per Name/E-Mail finden oder anlegen. */
async function upsertClient(sb: Awaited<ReturnType<typeof supabaseServer>>, companyId: string, name: string, email: string) {
  if (!name && !email) return null;
  let q = sb.from("clients").select("id").eq("company_id", companyId);
  q = email ? q.eq("email", email) : q.eq("name", name);
  const { data } = await q.limit(1).maybeSingle();
  if (data) { if (name) await sb.from("clients").update({ name }).eq("id", data.id); return data.id as string; }
  const { data: c, error } = await sb.from("clients").insert({ company_id: companyId, name: name || email, email: email || null }).select("id").single();
  if (error) throw error;
  return c.id as string;
}

export async function saveProperty(id: string | null, _: PropState, fd: FormData): Promise<PropState> {
  const s = await requireSession(["owner", "admin"]);
  const p = Prop.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  let rooms: Record<string, number>;
  try { rooms = parseRooms(p.data.rooms); } catch { return { error: "Ungültige Raumangaben." }; }
  if (!buildChecklist(rooms, p.data.service).length) return { error: "Mindestens einen Raum wählen." };
  const sb = await supabaseServer();
  const clientId = await upsertClient(sb, s.companyId, p.data.clientName, p.data.clientEmail);
  const row = {
    company_id: s.companyId, client_id: clientId, name: p.data.name, address: p.data.address || null, type: p.data.type,
    service: p.data.service, rooms, price_mode: p.data.priceMode, price: p.data.price, access_notes: p.data.access || null,
  };
  const res = id
    ? await sb.from("properties").update(row).eq("id", id).eq("company_id", s.companyId).select("id").single()
    : await sb.from("properties").insert(row).select("id").single();
  if (res.error) return { error: "Speichern fehlgeschlagen." };
  revalidatePath("/firma");
  redirect(`/firma/objekte/${res.data.id}`);
}

/** „Löschen“ = archivieren: geplante Einsätze werden storniert, Historie/Rechnungen bleiben (GoBD). */
export async function archiveProperty(id: string) {
  const s = await requireSession(["owner", "admin"]);
  const sb = await supabaseServer();
  await sb.from("missions").update({ status: "cancelled" }).eq("property_id", id).eq("company_id", s.companyId).eq("status", "planned");
  await sb.from("listing_links").update({ property_id: null }).eq("property_id", id).eq("company_id", s.companyId);
  await sb.from("properties").update({ archived_at: new Date().toISOString() }).eq("id", id).eq("company_id", s.companyId);
  revalidatePath("/firma");
  redirect("/firma");
}
