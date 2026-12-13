"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { encrypt } from "@/lib/crypto";
import * as smoobu from "@/lib/integrations/smoobu";
import * as hostaway from "@/lib/integrations/hostaway";
import { INTEGRATION_COLS, storeListings, syncIntegration, type IntegrationRow } from "@/lib/integrations/sync";

export type IState = { error?: string; ok?: string };

const Conn = z.object({
  provider: z.enum(["smoobu", "hostaway"]),
  label: z.string().trim().min(1, "Bitte eine Bezeichnung eingeben (z. B. Name des Vermieters).").max(80),
  apiKey: z.string().trim().min(8, "API-Key fehlt."),
  apiSecret: z.string().trim().optional(),
  accountId: z.string().trim().optional(),
});

export async function connect(_: IState, fd: FormData): Promise<IState> {
  const s = await requireSession(["owner"]);
  const p = Conn.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;
  if (d.provider === "smoobu" && !d.apiSecret) return { error: "Smoobu verlangt API-Key und API-Secret." };
  if (d.provider === "hostaway" && !d.accountId) return { error: "Hostaway verlangt die Account ID." };
  // Zugangsdaten prüfen, bevor etwas gespeichert wird
  let listings; let token: string | undefined;
  try {
    if (d.provider === "smoobu") listings = await smoobu.listListings({ apiKey: d.apiKey, apiSecret: d.apiSecret });
    else { token = await hostaway.fetchToken(d.accountId!, d.apiKey); listings = await hostaway.listListings({ apiKey: d.apiKey, token }); }
  } catch (e) {
    return { error: `Verbindung fehlgeschlagen: ${e instanceof Error ? e.message : "unbekannt"}` };
  }
  let admin;
  try { admin = supabaseAdmin(); encrypt("test"); } catch (e) { return { error: e instanceof Error ? e.message : "Serverkonfiguration fehlt." }; }
  const { data: row, error } = await admin.from("integrations").upsert({
    company_id: s.companyId, provider: d.provider, owner_label: d.label, account_id: d.accountId || null,
    secret_enc: encrypt(JSON.stringify({ apiKey: d.apiKey, apiSecret: d.apiSecret || undefined })),
    token_enc: token ? encrypt(token) : null, active: true, last_error: null, connected_at: new Date().toISOString(),
  }, { onConflict: "company_id,provider,owner_label" }).select(INTEGRATION_COLS).single();
  if (error || !row) return { error: "Speichern fehlgeschlagen." };
  await storeListings(admin, row as IntegrationRow, listings);
  revalidatePath("/firma/integrationen");
  return { ok: `Verbunden – ${listings.length} Inserate gefunden. Jetzt die Inserate den Objekten zuordnen.` };
}

async function own(id: string) {
  const s = await requireSession(["owner"]);
  const admin = supabaseAdmin();
  const { data } = await admin.from("integrations").select(INTEGRATION_COLS).eq("id", id).eq("company_id", s.companyId).maybeSingle();
  if (!data) throw new Error("not found");
  return { admin, i: data as IntegrationRow };
}

export async function syncNow(id: string): Promise<IState> {
  const { admin, i } = await own(id);
  const r = await syncIntegration(admin, i);
  revalidatePath("/firma/integrationen"); revalidatePath("/firma");
  return r.ok ? { ok: `Abgleich fertig: ${r.reservations} Buchungen geprüft, ${r.created} neue Einsätze.` } : { error: r.error };
}

export async function disconnect(id: string) {
  const { admin, i } = await own(id);
  await admin.from("integrations").delete().eq("id", i.id);
  revalidatePath("/firma/integrationen");
}

export async function saveLink(provider: string, listingId: string, fd: FormData) {
  const s = await requireSession(["owner", "admin"]);
  const sb = await supabaseServer();
  const prop = String(fd.get("property") ?? ""), staff = String(fd.get("staff") ?? ""), time = String(fd.get("checkout") ?? "10:00");
  await sb.from("listing_links").update({
    property_id: prop || null, default_staff: staff || null, checkout_time: /^\d{2}:\d{2}$/.test(time) ? time : "10:00",
  }).eq("company_id", s.companyId).eq("provider", provider).eq("listing_id", listingId);
  revalidatePath("/firma/integrationen");
}
