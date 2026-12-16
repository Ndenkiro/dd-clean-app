import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { stripe, verifyStripeSignature } from "@/lib/stripe";

export const dynamic = "force-dynamic";

type Sub = { id: string; customer: string; status: string; cancel_at_period_end: boolean; current_period_end?: number;
  items?: { data?: { current_period_end?: number }[] }; metadata?: { company_id?: string } };

async function applySub(sub: Sub, companyHint?: string) {
  const admin = supabaseAdmin();
  const end = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  const row = { stripe_customer_id: sub.customer, stripe_subscription_id: sub.id, sub_status: sub.status,
    cancel_at_period_end: !!sub.cancel_at_period_end, current_period_end: end ? new Date(end * 1000).toISOString() : null,
    plan: ["active", "trialing", "past_due"].includes(sub.status) ? "pro" : "trial" };
  const cid = sub.metadata?.company_id ?? companyHint;
  const q = admin.from("companies").update(row);
  const { error } = cid ? await q.eq("id", cid) : await q.eq("stripe_customer_id", sub.customer);
  if (error) throw new Error(error.message);
}

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const raw = await req.text();
  if (!verifyStripeSignature(raw, req.headers.get("stripe-signature"), secret)) return NextResponse.json({ error: "bad signature" }, { status: 400 });
  const ev = JSON.parse(raw) as { type: string; data: { object: Record<string, unknown> } };
  try {
    if (ev.type === "checkout.session.completed") {
      const s = ev.data.object as { client_reference_id?: string; subscription?: string; customer?: string };
      if (s.subscription && s.client_reference_id) await applySub(await stripe<Sub>(`subscriptions/${s.subscription}`), s.client_reference_id);
    } else if (ev.type.startsWith("customer.subscription.")) {
      // Immer den aktuellen Stand holen (Reihenfolge der Events ist nicht garantiert)
      const s = ev.data.object as unknown as Sub;
      await applySub(ev.type === "customer.subscription.deleted" ? s : await stripe<Sub>(`subscriptions/${s.id}`));
    }
  } catch (e) {
    console.log("[stripe webhook]", ev.type, e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "processing failed" }, { status: 500 }); // Stripe versucht es erneut
  }
  return NextResponse.json({ received: true });
}
