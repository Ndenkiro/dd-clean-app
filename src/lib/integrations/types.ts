export type Provider = "smoobu" | "hostaway";
/** Einheitliche Buchung aus Smoobu oder Hostaway. */
export type NormReservation = {
  ref: string; listingId: string; listingName: string;
  arrival: string | null; departure: string | null;   // YYYY-MM-DD
  checkin: string | null; checkout: string | null;    // HH:MM
  guests: number | null; channel: string | null; guestFirst: string | null; cancelled: boolean;
};
export type Listing = { id: string; name: string };
export type Creds = { apiKey: string; apiSecret?: string; accountId?: string; token?: string };
export const hhmm = (v: unknown): string | null => {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return `${String(Math.max(0, Math.min(23, v))).padStart(2, "0")}:00`;
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v));
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
};
