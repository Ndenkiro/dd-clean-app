import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/session";
import { cancelInvoice } from "../../actions";
import PrintButton from "./PrintButton";

const eur = (n: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(n || 0);
const day = (d: string) => new Date(d).toLocaleDateString("de-DE");

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { sb } = await requirePlatformAdmin();
  const { id } = await params;
  const { data: i } = await sb.from("platform_invoices").select("*").eq("id", id).maybeSingle();
  if (!i) notFound();
  const iss = i.issuer as { name: string; address: string | null; tax_no: string | null; iban: string | null; small_business: boolean };
  const isStorno = !!i.cancels_id;
  return (
    <main className="narrow enter">
      <p className="noprint"><Link className="ghost" href="/admin">‹ Plattform-Übersicht</Link></p>
      <article className="paper">
        {i.cancelled_by_id && <div className="stamp">STORNIERT</div>}
        <div className="ptop">
          <div><div className="plogo">D&amp;D CLEAN</div>
            <div className="pfrom">{iss.name}<br />{iss.address ?? <i className="miss">Anschrift in den Einstellungen eintragen</i>}<br />
              {iss.tax_no ? `Steuernr.: ${iss.tax_no}` : <i className="miss">Steuernummer eintragen</i>}</div></div>
          <div className="pmeta"><b>{isStorno ? "Stornorechnung" : "Rechnung"}</b><br />Nr. {i.number}<br />Datum: {day(i.created_at)}</div>
        </div>
        <div className="pto"><small>Rechnungsempfänger</small><br /><b>{i.company_name}</b>{i.company_address && <><br />{i.company_address}</>}</div>
        <p className="pper">Leistungszeitraum: {day(i.period_from)} – {day(i.period_to)}</p>
        <table className="ptab"><thead><tr><th>Leistung</th><th className="r">Betrag</th></tr></thead>
          <tbody><tr><td>{i.description}</td><td className="r">{eur(Number(i.net))}</td></tr></tbody></table>
        <div className="ptot">
          {Number(i.vat) !== 0 ? <>
            <div><span>Nettobetrag</span><span>{eur(Number(i.net))}</span></div>
            <div><span>Umsatzsteuer 19 %</span><span>{eur(Number(i.vat))}</span></div></> : null}
          <div className="big"><span>Gesamtbetrag</span><b>{eur(Number(i.gross))}</b></div>
        </div>
        {iss.small_business && <p className="pnote">Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.</p>}
        {!isStorno && <p className="pnote">Zahlbar innerhalb von 14 Tagen ohne Abzug{iss.iban ? ` auf IBAN ${iss.iban}` : ""}.</p>}
      </article>
      <div className="mact noprint" style={{ marginTop: 16 }}>
        <PrintButton />
        {!i.cancelled_by_id && !isStorno && <form action={cancelInvoice.bind(null, i.id)}><button className="ghost" type="submit">Stornieren</button></form>}
      </div>
    </main>
  );
}
