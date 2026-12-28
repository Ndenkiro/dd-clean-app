import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Push-Abo des angemeldeten Benutzers speichern (POST) oder entfernen (DELETE). */
export async function POST(req: NextRequest) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "login" }, { status: 401 });
  const b = await req.json().catch(() => null) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null;
  if (!b?.endpoint?.startsWith("https://") || !b.keys?.p256dh || !b.keys?.auth || b.endpoint.length > 1000) return NextResponse.json({ error: "bad" }, { status: 400 });
  await sb.from("push_subscriptions").delete().eq("endpoint", b.endpoint); // falls Gerät vorher jemand anderem gehörte (nur eigene Zeilen löschbar)
  const { error } = await sb.from("push_subscriptions").upsert({ user_id: user.id, endpoint: b.endpoint, p256dh: b.keys.p256dh, auth: b.keys.auth,
    user_agent: (req.headers.get("user-agent") ?? "").slice(0, 200) }, { onConflict: "endpoint" });
  if (error) return NextResponse.json({ error: "save" }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const sb = await supabaseServer();
  const { endpoint } = await req.json().catch(() => ({})) as { endpoint?: string };
  if (endpoint) await sb.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return NextResponse.json({ ok: true });
}
