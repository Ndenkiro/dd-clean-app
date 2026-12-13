import { createHash, createHmac, randomUUID } from "crypto";
import { hhmm, type Creds, type Listing, type NormReservation } from "./types";

const BASE = "https://login.smoobu.com";
const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());

/** Kanonischer String laut docs.smoobu.com (HMAC-Signatur). Exportiert für Tests. */
export function canonical(method: string, path: string, query: Record<string, string>, ts: string, nonce: string, body: string, apiKey: string) {
  const q = Object.keys(query).sort().map((k) => `${enc(k)}=${enc(query[k])}`).join("&");
  const bodyHash = createHash("sha256").update(body).digest("hex");
  return [method, path, q, ts, nonce, bodyHash, apiKey].join("\n");
}

async function call<T>(c: Creds, method: string, path: string, query: Record<string, string> = {}, body = ""): Promise<T> {
  if (!c.apiSecret) throw new Error("Smoobu: API-Secret fehlt");
  const ts = new Date().toISOString().replace(/\.\d{3}Z$/, "Z"), nonce = randomUUID();
  const sig = createHmac("sha256", c.apiSecret).update(canonical(method, path, query, ts, nonce, body, c.apiKey)).digest("base64");
  const qs = new URLSearchParams(query).toString();
  const res = await fetch(`${BASE}${path}${qs ? "?" + qs : ""}`, {
    method, body: body || undefined, cache: "no-store",
    headers: { "X-API-Key": c.apiKey, "X-Timestamp": ts, "X-Nonce": nonce, "X-Signature": sig, ...(body ? { "Content-Type": "application/json" } : {}) },
  });
  if (!res.ok) throw new Error(`Smoobu ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<T>;
}

type SmoobuBooking = {
  id: number; type?: string; arrival?: string; departure?: string; apartment?: { id: number; name: string };
  channel?: { name?: string }; "guest-name"?: string; firstname?: string; adults?: number; children?: number;
  "check-in"?: string; "check-out"?: string; "is-blocked-booking"?: boolean;
};
export function normalize(b: SmoobuBooking): NormReservation {
  return {
    ref: String(b.id), listingId: String(b.apartment?.id ?? ""), listingName: b.apartment?.name ?? "",
    arrival: b.arrival ?? null, departure: b.departure ?? null,
    checkin: hhmm(b["check-in"]), checkout: hhmm(b["check-out"]),
    guests: (b.adults ?? 0) + (b.children ?? 0) || null, channel: b.channel?.name ?? null,
    guestFirst: b.firstname ?? (b["guest-name"]?.split(" ")[0] || null),
    cancelled: b.type === "cancellation" || !!b["is-blocked-booking"],
  };
}

export async function listListings(c: Creds): Promise<Listing[]> {
  const r = await call<{ apartments: { id: number; name: string }[] }>(c, "GET", "/api/apartments");
  return (r.apartments ?? []).map((a) => ({ id: String(a.id), name: a.name }));
}
export async function listReservations(c: Creds, from: string, to: string): Promise<NormReservation[]> {
  const out: NormReservation[] = [];
  for (let page = 1; page <= 20; page++) {
    const r = await call<{ bookings: SmoobuBooking[]; page_count?: number }>(c, "GET", "/api/reservations",
      { departureFrom: from, departureTo: to, showCancellation: "true", pageSize: "100", page: String(page) });
    out.push(...(r.bookings ?? []).map(normalize));
    if (!r.page_count || page >= r.page_count) break;
  }
  return out;
}
export async function getReservation(c: Creds, id: string): Promise<NormReservation> {
  return normalize(await call<SmoobuBooking>(c, "GET", `/api/reservations/${encodeURIComponent(id)}`));
}
