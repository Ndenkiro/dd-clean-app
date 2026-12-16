"use server";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { stripe } from "@/lib/stripe";

const base = () => (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");

export async function startCheckout() {
  const s = await requireSession(["owner"], { skipBilling: true });
  const price = process.env.STRIPE_PRICE_ID;
  if (!price) redirect("/firma/abo?err=config");
  const { data: c } = await supabaseAdmin().from("companies").select("stripe_customer_id,email").eq("id", s.companyId).single();
  let url: string;
  try {
    const session = await stripe<{ url: string }>("checkout/sessions", {
      mode: "subscription", client_reference_id: s.companyId,
      line_items: { 0: { price, quantity: 1 } },
      ...(c?.stripe_customer_id ? { customer: c.stripe_customer_id, customer_update: { address: "auto", name: "auto" } } : { customer_email: c?.email || s.email }),
      subscription_data: { metadata: { company_id: s.companyId } }, metadata: { company_id: s.companyId },
      billing_address_collection: "required", tax_id_collection: { enabled: true }, allow_promotion_codes: true, locale: "de",
      success_url: `${base()}/firma/abo?ok=1`, cancel_url: `${base()}/firma/abo`,
    });
    url = session.url;
  } catch (e) { console.log("[checkout]", e); redirect("/firma/abo?err=stripe"); }
  redirect(url);
}

export async function openPortal() {
  const s = await requireSession(["owner"], { skipBilling: true });
  const { data: c } = await supabaseAdmin().from("companies").select("stripe_customer_id").eq("id", s.companyId).single();
  if (!c?.stripe_customer_id) redirect("/firma/abo");
  let url: string;
  try { url = (await stripe<{ url: string }>("billing_portal/sessions", { customer: c.stripe_customer_id, return_url: `${base()}/firma/abo`, locale: "de" })).url; }
  catch (e) { console.log("[portal]", e); redirect("/firma/abo?err=stripe"); }
  redirect(url);
}
