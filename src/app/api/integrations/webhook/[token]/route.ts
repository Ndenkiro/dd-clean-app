import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { INTEGRATION_COLS, processReservation, reservationById, type IntegrationRow } from "@/lib/integrations/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Webhook von Smoobu / Hostaway. Die URL enthält ein geheimes Token je Integration.
 * Der Inhalt wird NICHT vertraut: die Buchung wird per API neu geladen.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/.test(token)) return NextResponse.json({ ok: false }, { status: 404 });
  const admin = supabaseAdmin();
  const { data: i } = await admin.from("integrations").select(INTEGRATION_COLS).eq("webhook_token", token).eq("active", true).maybeSingle();
  if (!i) return NextResponse.json({ ok: false }, { status: 404 });
  const integ = i as IntegrationRow;

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* leer */ }
  const data = (body.data ?? body.payload ?? body) as Record<string, unknown>;
  const action = String(body.action ?? body.event ?? "");
  const id = data?.id ?? data?.reservationId ?? (data?.booking as { id?: unknown } | undefined)?.id;
  if (!id) return NextResponse.json({ ok: true, ignored: action || "no id" });
  if (integ.provider === "smoobu" && !/Reservation$/.test(action)) return NextResponse.json({ ok: true, ignored: action });

  try {
    let r = await reservationById(admin, integ, String(id)).catch((e) => {
      if (/deleteReservation/.test(action)) return null; // gelöschte Buchung ist per API nicht mehr abrufbar
      throw e;
    });
    if (!r) r = { ref: String(id), listingId: String((data.apartment as { id?: unknown } | undefined)?.id ?? ""), listingName: "", arrival: null, departure: null,
      checkin: null, checkout: null, guests: null, channel: null, guestFirst: null, cancelled: true };
    const event = r.cancelled || /cancel|delete/i.test(action) ? "cancel" : /new|created/i.test(action) ? "new" : "change";
    if (event === "cancel") r.cancelled = true;
    const out = await processReservation(admin, integ, r, event);
    return NextResponse.json({ ok: true, result: out.result });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.log("[webhook]", integ.provider, id, msg);
    await admin.from("integrations").update({ last_error: msg.slice(0, 300) }).eq("id", integ.id);
    return NextResponse.json({ ok: false }, { status: 502 }); // Anbieter versucht es erneut
  }
}
