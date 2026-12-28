import webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";

let ready: boolean | null = null;
function init() {
  if (ready !== null) return ready;
  const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  ready = !!(pub && priv);
  if (ready) webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:info@d-d-clean.de", pub!, priv!);
  return ready;
}
export const pushPublicKey = () => process.env.VAPID_PUBLIC_KEY ?? "";

type Payload = { title: string; body: string; url: string; tag?: string };

export async function sendToUser(admin: SupabaseClient, userId: string, p: Payload) {
  if (!init()) return 0;
  const { data: subs } = await admin.from("push_subscriptions").select("id,endpoint,p256dh,auth").eq("user_id", userId);
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(p), { TTL: 6 * 3600 });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("id", s.id); // Abo abgelaufen
      else console.log("[push]", code, (e as Error).message);
    }
  }
  return sent;
}

const hm = (t: string) => String(t).slice(0, 5);
const day = (d: string) => new Date(d + "T12:00").toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" });

/** Neue/zugewiesene Einsätze melden (gebündelt je Reinigungskraft). */
export async function notifyPendingMissions(admin: SupabaseClient, companyId?: string) {
  if (!init()) return 0;
  const today = new Date().toISOString().slice(0, 10);
  let q = admin.from("missions").select("id,staff_user_id,scheduled_date,scheduled_time,properties(name)")
    .is("notified_at", null).eq("status", "planned").not("staff_user_id", "is", null).gte("scheduled_date", today)
    .order("scheduled_date").limit(200);
  if (companyId) q = q.eq("company_id", companyId);
  const { data } = await q;
  if (!data?.length) return 0;
  const byUser = new Map<string, typeof data>();
  for (const m of data) byUser.set(m.staff_user_id!, [...(byUser.get(m.staff_user_id!) ?? []), m]);
  let sent = 0;
  for (const [uid, ms] of byUser) {
    const first = ms[0], name = (first.properties as unknown as { name?: string } | null)?.name ?? "Objekt";
    const p: Payload = ms.length === 1
      ? { title: "Neuer Einsatz 🧹", body: `${name} · ${day(first.scheduled_date)} ${hm(first.scheduled_time)}`, url: `/team/einsatz/${first.id}`, tag: `m-${first.id}` }
      : { title: `${ms.length} neue Einsätze 🧹`, body: `Nächster: ${name} · ${day(first.scheduled_date)} ${hm(first.scheduled_time)}`, url: "/team", tag: "missions" };
    sent += await sendToUser(admin, uid, p);
    await admin.from("missions").update({ notified_at: new Date().toISOString() }).in("id", ms.map((m) => m.id));
  }
  return sent;
}

/** Nicht blockierend aus Server-Actions aufrufen. */
export function notifySoon(companyId: string) {
  import("./supabase/admin").then(({ supabaseAdmin }) => notifyPendingMissions(supabaseAdmin(), companyId))
    .catch((e) => console.log("[push] notify", e instanceof Error ? e.message : e));
}
