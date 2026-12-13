import type { SupabaseClient } from "@supabase/supabase-js";
import { decrypt, encrypt } from "../crypto";
import { buildChecklist, type RoomCounts, type Service } from "../catalog";
import * as smoobu from "./smoobu";
import * as hostaway from "./hostaway";
import type { Creds, Listing, NormReservation, Provider } from "./types";

export type IntegrationRow = {
  id: string; company_id: string; provider: Provider; owner_label: string; account_id: string | null;
  secret_enc: string | null; token_enc: string | null; active: boolean;
};

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (n: number) => iso(new Date(Date.now() + n * 864e5));

/** Entschlüsselte Zugangsdaten; Hostaway-Token wird bei Bedarf geholt und verschlüsselt gespeichert. */
export async function credsFor(admin: SupabaseClient, i: IntegrationRow): Promise<Creds> {
  const s = JSON.parse(decrypt(i.secret_enc!)) as { apiKey: string; apiSecret?: string };
  if (i.provider === "smoobu") return { apiKey: s.apiKey, apiSecret: s.apiSecret };
  let token = i.token_enc ? decrypt(i.token_enc) : "";
  if (!token) {
    token = await hostaway.fetchToken(i.account_id!, s.apiKey);
    await admin.from("integrations").update({ token_enc: encrypt(token) }).eq("id", i.id);
  }
  return { apiKey: s.apiKey, accountId: i.account_id ?? undefined, token };
}
const api = (p: Provider) => (p === "smoobu" ? smoobu : hostaway);

export async function fetchListings(admin: SupabaseClient, i: IntegrationRow): Promise<Listing[]> {
  return api(i.provider).listListings(await credsFor(admin, i));
}

/** Inserate in listing_links eintragen/aktualisieren (Zuordnung bleibt erhalten). */
export async function storeListings(admin: SupabaseClient, i: IntegrationRow, listings: Listing[]) {
  for (const l of listings) {
    await admin.from("listing_links").upsert(
      { company_id: i.company_id, provider: i.provider, listing_id: l.id, listing_name: l.name, integration_id: i.id },
      { onConflict: "company_id,provider,listing_id", ignoreDuplicates: false });
  }
}

type Outcome = { status: string; result: string; missionId?: string };

/** Eine Buchung verarbeiten: Stand speichern, Einsatz am Abreisetag anlegen / verschieben / stornieren. */
export async function processReservation(admin: SupabaseClient, i: IntegrationRow, r: NormReservation, event: "new" | "change" | "cancel"): Promise<Outcome> {
  const c = i.company_id, today = iso(new Date());
  await admin.from("reservations").upsert({
    company_id: c, integration_id: i.id, provider: i.provider, ref: r.ref, listing_id: r.listingId,
    arrival: r.arrival, departure: r.departure, checkin_time: r.checkin, checkout_time: r.checkout,
    guests: r.guests, channel: r.channel, guest_first: r.guestFirst, cancelled: r.cancelled, updated_at: new Date().toISOString(),
  }, { onConflict: "company_id,provider,ref" });

  const outcome = await decide(admin, i, r, today);
  await admin.from("bookings").insert({
    company_id: c, integration_id: i.id, provider: i.provider, listing_id: r.listingId, booking_ref: r.ref,
    event: r.cancelled ? "cancel" : event, guest_name: r.guestFirst, guests: r.guests, channel: r.channel,
    arrival: r.arrival, departure: r.departure, status: outcome.status, result: outcome.result,
  });
  return outcome;
}

async function decide(admin: SupabaseClient, i: IntegrationRow, r: NormReservation, today: string): Promise<Outcome> {
  const c = i.company_id;
  const { data: link } = await admin.from("listing_links").select("property_id,checkout_time,default_staff")
    .eq("company_id", c).eq("provider", i.provider).eq("listing_id", r.listingId).maybeSingle();
  const { data: existing } = await admin.from("missions").select("id,status,scheduled_date,scheduled_time,guest_checkin,property_id")
    .eq("company_id", c).eq("source", i.provider).eq("source_ref", r.ref).neq("status", "cancelled").maybeSingle();

  if (r.cancelled) {
    if (existing?.status === "planned") {
      await admin.from("missions").update({ status: "cancelled" }).eq("id", existing.id);
      return { status: "done", result: "Buchung storniert → Einsatz storniert", missionId: existing.id };
    }
    return { status: "done", result: existing ? "Buchung storniert – Einsatz läuft/erledigt, unverändert" : "Buchung storniert – kein Einsatz betroffen" };
  }
  if (!link?.property_id) return { status: "unmapped", result: "Inserat keinem Objekt zugeordnet" };
  if (!r.departure) return { status: "done", result: "Kein Abreisedatum" };

  const { data: prop } = await admin.from("properties").select("id,rooms,service,archived_at").eq("id", link.property_id).single();
  if (!prop || prop.archived_at) return { status: "unmapped", result: "Zugeordnetes Objekt existiert nicht mehr" };

  const time = r.checkout ?? (link.checkout_time as string | null)?.slice(0, 5) ?? "10:00";
  // Folgebuchung am Abreisetag → Gast-Check-in als Frist
  const { data: next } = await admin.from("reservations").select("checkin_time").eq("company_id", c).eq("provider", i.provider)
    .eq("listing_id", r.listingId).eq("arrival", r.departure).eq("cancelled", false).neq("ref", r.ref).limit(1).maybeSingle();
  const checkin = (next?.checkin_time as string | null) ?? null;
  // Diese Buchung ist selbst die Folgebuchung eines anderen Einsatzes → dessen Frist setzen
  if (r.arrival) await admin.from("missions").update({ guest_checkin: r.checkin ?? "15:00" })
    .eq("company_id", c).eq("property_id", prop.id).eq("scheduled_date", r.arrival).eq("status", "planned");
  const note = [r.guests ? `${r.guests} Gäste` : null, r.channel, r.guests ? `${r.guests} Handtuch-Sets bereitlegen` : null].filter(Boolean).join(" · ");

  if (existing) {
    if (existing.status !== "planned") return { status: "done", result: "Einsatz läuft/erledigt – unverändert", missionId: existing.id };
    const changed = existing.scheduled_date !== r.departure || (existing.scheduled_time as string).slice(0, 5) !== time;
    await admin.from("missions").update({ scheduled_date: r.departure, scheduled_time: time, guest_checkin: checkin, note }).eq("id", existing.id);
    return { status: "done", result: changed ? `Einsatz verschoben → ${r.departure} ${time}` : "Einsatz aktualisiert", missionId: existing.id };
  }
  if (r.departure < today) return { status: "done", result: "Abreise liegt in der Vergangenheit – kein Einsatz" };

  let staff = link.default_staff as string | null;
  if (!staff) {
    const { data: last } = await admin.from("missions").select("staff_user_id").eq("property_id", prop.id).not("staff_user_id", "is", null)
      .order("scheduled_date", { ascending: false }).limit(1).maybeSingle();
    staff = (last?.staff_user_id as string | null) ?? null;
  }
  const checklist = buildChecklist(prop.rooms as RoomCounts, prop.service as Service);
  const { data: m, error } = await admin.from("missions").insert({
    company_id: c, property_id: prop.id, staff_user_id: staff, scheduled_date: r.departure, scheduled_time: time,
    guest_checkin: checkin, service: prop.service, checklist, note, source: i.provider, source_ref: r.ref,
    checks: Object.fromEntries(checklist.map((x) => [x.key, x.items.map(() => false)])),
  }).select("id").single();
  if (error) return { status: "error", result: `Einsatz konnte nicht angelegt werden: ${error.message}` };
  return { status: "done", result: `Einsatz angelegt: ${r.departure} ${time}${staff ? "" : " (noch niemand zugewiesen)"}`, missionId: m.id };
}

/** Vollabgleich einer Integration: Abreisen von gestern bis in 60 Tagen. */
export async function syncIntegration(admin: SupabaseClient, i: IntegrationRow) {
  try {
    const creds = await credsFor(admin, i);
    const p = api(i.provider);
    await storeListings(admin, i, await p.listListings(creds));
    const list = await p.listReservations(creds, addDays(-1), addDays(60));
    let created = 0;
    for (const r of list) { const o = await processReservation(admin, i, r, "change"); if (o.result.startsWith("Einsatz angelegt")) created++; }
    await admin.from("integrations").update({ last_sync_at: new Date().toISOString(), last_error: null }).eq("id", i.id);
    return { ok: true, reservations: list.length, created };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // abgelaufenes Hostaway-Token beim nächsten Lauf neu holen
    if (i.provider === "hostaway" && /\b(401|403)\b/.test(msg)) await admin.from("integrations").update({ token_enc: null }).eq("id", i.id);
    await admin.from("integrations").update({ last_error: msg.slice(0, 300) }).eq("id", i.id);
    return { ok: false, error: msg };
  }
}

export async function reservationById(admin: SupabaseClient, i: IntegrationRow, id: string) {
  return api(i.provider).getReservation(await credsFor(admin, i), id);
}
export const INTEGRATION_COLS = "id,company_id,provider,owner_label,account_id,secret_enc,token_enc,active";
