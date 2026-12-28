import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { INTEGRATION_COLS, syncIntegration, type IntegrationRow } from "@/lib/integrations/sync";
import { MAIL_COLS, pollAccount, type MailAccount } from "@/lib/mail/poll";
import { notifyPendingMissions } from "@/lib/push";
import { SERIES_COLS, generateSeries, type Series } from "@/lib/series";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Regelmäßiger Abgleich aller Integrationen (Cron-Container, alle 30 Min.). */
export async function POST(req: NextRequest) {
  const want = process.env.CRON_SECRET ?? "", got = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (want.length < 24 || got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want)))
    return NextResponse.json({ ok: false }, { status: 401 });
  const admin = supabaseAdmin();
  const { data } = await admin.from("integrations").select(INTEGRATION_COLS).eq("active", true);
  const results = [];
  for (const i of (data ?? []) as IntegrationRow[]) results.push({ id: i.id, ...(await syncIntegration(admin, i)) });
  const { data: accs } = await admin.from("mail_accounts").select(MAIL_COLS).eq("active", true);
  for (const a of (accs ?? []) as MailAccount[]) results.push({ id: a.id, mail: true, ...(await pollAccount(admin, a)) });
  // Wiederkehrende Einsätze fortschreiben (immer 8 Wochen im Voraus)
  const { data: series } = await admin.from("mission_series").select(SERIES_COLS).eq("active", true);
  for (const sr of (series ?? []) as Series[]) {
    try { const n = await generateSeries(admin, sr); if (n) results.push({ id: sr.id, series: n }); }
    catch (e) { results.push({ id: sr.id, series_error: e instanceof Error ? e.message : String(e) }); }
  }
  // Reinigungskräfte über neue Einsätze (Smoobu, Hostaway, Mail, Serien) benachrichtigen
  try { const n = await notifyPendingMissions(admin); if (n) results.push({ id: "push", sent: n }); } catch (e) { console.log("[push]", e); }
  console.log("[sync]", JSON.stringify(results));
  return NextResponse.json({ ok: true, results });
}
