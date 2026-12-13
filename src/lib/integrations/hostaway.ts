import { hhmm, type Creds, type Listing, type NormReservation } from "./types";

const BASE = "https://api.hostaway.com/v1";

/** Zugriffstoken per Client-Credentials (Account ID + API-Key). */
export async function fetchToken(accountId: string, apiKey: string): Promise<string> {
  const res = await fetch(`${BASE}/accessTokens`, {
    method: "POST", cache: "no-store", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: accountId, client_secret: apiKey, scope: "general" }),
  });
  if (!res.ok) throw new Error(`Hostaway Login ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const j = await res.json() as { access_token?: string };
  if (!j.access_token) throw new Error("Hostaway: kein Zugriffstoken erhalten");
  return j.access_token;
}
async function call<T>(c: Creds, path: string, query: Record<string, string> = {}): Promise<T> {
  if (!c.token) throw new Error("Hostaway: Token fehlt");
  const qs = new URLSearchParams(query).toString();
  const res = await fetch(`${BASE}${path}${qs ? "?" + qs : ""}`, { cache: "no-store", headers: { Authorization: `Bearer ${c.token}` } });
  if (!res.ok) throw new Error(`Hostaway ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<T>;
}

type HaRes = {
  id: number; listingMapId?: number; listingName?: string; arrivalDate?: string; departureDate?: string;
  checkInTime?: number | string | null; checkOutTime?: number | string | null; numberOfGuests?: number;
  guestFirstName?: string; guestName?: string; channelName?: string; status?: string;
};
const CANCELLED = new Set(["cancelled", "declined", "expired", "inquiryDenied", "inquiryTimedout", "inquiryNotPossible"]);
export function normalize(r: HaRes): NormReservation {
  return {
    ref: String(r.id), listingId: String(r.listingMapId ?? ""), listingName: r.listingName ?? "",
    arrival: r.arrivalDate ?? null, departure: r.departureDate ?? null,
    checkin: hhmm(r.checkInTime), checkout: hhmm(r.checkOutTime),
    guests: r.numberOfGuests ?? null, channel: r.channelName ?? null,
    guestFirst: r.guestFirstName ?? (r.guestName?.split(" ")[0] || null),
    cancelled: CANCELLED.has(r.status ?? "") || (r.status ?? "").startsWith("inquiry"),
  };
}
export async function listListings(c: Creds): Promise<Listing[]> {
  const r = await call<{ result: { id: number; name?: string; internalListingName?: string }[] }>(c, "/listings", { limit: "200" });
  return (r.result ?? []).map((l) => ({ id: String(l.id), name: l.internalListingName || l.name || `Listing ${l.id}` }));
}
export async function listReservations(c: Creds, from: string, to: string): Promise<NormReservation[]> {
  const out: NormReservation[] = [];
  for (let offset = 0; offset < 2000; offset += 100) {
    const r = await call<{ result: HaRes[] }>(c, "/reservations", { departureStartDate: from, departureEndDate: to, limit: "100", offset: String(offset) });
    out.push(...(r.result ?? []).map(normalize));
    if ((r.result ?? []).length < 100) break;
  }
  return out;
}
export async function getReservation(c: Creds, id: string): Promise<NormReservation> {
  const r = await call<{ result: HaRes }>(c, `/reservations/${encodeURIComponent(id)}`);
  return normalize(r.result);
}
