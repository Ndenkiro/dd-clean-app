import { requireSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import FirmaNav from "../FirmaNav";
import { openPortal, startCheckout } from "./actions";

const STATUS: Record<string, string> = { active: "Aktiv ✓", trialing: "Testphase (Abo)", past_due: "Zahlung offen ⚠", canceled: "Gekündigt", unpaid: "Unbezahlt", incomplete: "Unvollständig", incomplete_expired: "Abgelaufen", paused: "Pausiert" };
const de = (d: string) => new Date(d).toLocaleDateString("de-DE");

export default async function Abo({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const s = await requireSession(["owner"], { skipBilling: true });
  const { ok, err } = await searchParams;
  const b = s.billing;
  const { data: c } = await supabaseAdmin().from("companies").select("stripe_customer_id,cancel_at_period_end").eq("id", s.companyId).single();
  const subActive = ["active", "trialing", "past_due"].includes(b.status ?? "");
  return (
    <main className="narrow enter">
      {b.access && <FirmaNav active="abo" owner />}
      <h2>Abo</h2>
      <p className="sub">{process.env.STRIPE_PRICE_LABEL || "Monatliches Abo"} · Alle Funktionen, unbegrenzte Objekte, Mitarbeiter und Kunden. Monatlich kündbar.</p>
      {ok && <p className="hint">✓ Danke! Die Zahlung wird bestätigt – das kann einige Sekunden dauern. Seite ggf. neu laden.</p>}
      {err && <p className="lerr">{err === "config" ? "Stripe ist auf dem Server noch nicht eingerichtet (STRIPE_PRICE_ID)." : "Stripe ist gerade nicht erreichbar – bitte später erneut versuchen."}</p>}
      <div className="card">
        {b.exempt ? <p>✓ Ihre Firma ist vom Abo befreit.</p>
        : subActive ? <>
            <p><b>Status:</b> {STATUS[b.status!] ?? b.status}</p>
            {b.periodEnd && <p>{c?.cancel_at_period_end ? `Endet am ${de(b.periodEnd)}` : `Nächste Abrechnung: ${de(b.periodEnd)}`}</p>}
            {b.status === "past_due" && <p className="lerr">Die letzte Zahlung ist fehlgeschlagen. Bitte Zahlungsmethode aktualisieren.</p>}
          </>
        : <>
            {(b.trialDaysLeft ?? 0) > 0
              ? <p><b>Testphase:</b> noch {b.trialDaysLeft} Tag(e) (bis {de(b.trialEndsAt!)}).</p>
              : <p className="lerr"><b>Ihre Testphase ist abgelaufen.</b> Starten Sie das Abo, um die App weiter zu nutzen – Ihre Daten bleiben erhalten.</p>}
            {b.status && <p className="dim">Letzter Abo-Status: {STATUS[b.status] ?? b.status}</p>}
          </>}
        {!b.exempt && !subActive && <form action={startCheckout}><button className="cta" style={{ marginTop: 12 }}>Abo starten</button></form>}
        {!b.exempt && c?.stripe_customer_id && <form action={openPortal}><button className="ghost" style={{ marginTop: 12 }}>Rechnungen, Zahlungsmethode &amp; Kündigung verwalten ›</button></form>}
      </div>
      <p className="hint">Sichere Zahlung über Stripe (Karte, SEPA-Lastschrift u. a.). Rechnungen erhalten Sie automatisch per E-Mail.</p>
      {!b.access && <form action="/auth/logout" method="post"><button className="ghost" type="submit">Abmelden</button></form>}
    </main>
  );
}
