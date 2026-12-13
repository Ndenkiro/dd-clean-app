import { createClient } from "@supabase/supabase-js";

/** Server-only Client mit Service-Role (umgeht RLS) – nur für Webhooks und Hintergrund-Sync. */
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY fehlt im .env des Servers");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
