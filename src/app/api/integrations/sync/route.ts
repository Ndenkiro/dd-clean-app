import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { INTEGRATION_COLS, syncIntegration, type IntegrationRow } from "@/lib/integrations/sync";
import { MAIL_COLS, pollAccount, type MailAccount } from "@/lib/mail/poll";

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
  console.log("[sync]", JSON.stringify(results));
  return NextResponse.json({ ok: true, results });
}
