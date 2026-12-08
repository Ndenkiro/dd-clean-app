import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";
import { baseUrl } from "@/lib/baseUrl";

/** Ziel der Bestätigungs- und Passwort-Links aus Supabase-E-Mails. */
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const sb = await supabaseServer();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  let ok = false;
  if (code) ok = !(await sb.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await sb.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  const dest = new URL(ok ? (type === "recovery" ? "/login?reset=1" : "/") : "/login?link=expired", baseUrl(req));
  return NextResponse.redirect(dest);
}
