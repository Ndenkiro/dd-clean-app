import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { eur } from "@/lib/catalog";
import { cancelInvoice } from "../actions";
import PrintButton from "./PrintButton";

type Line = { date: string; desc: string; qty: number; unit: string; price: number; total: number };
const day = (d: string) => new Date(d.length === 10 ? d + "T12:00" : d).toLocaleDateString("de-DE");
const num = (n: number) => new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

export default async function Rechnung({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession(["owner"]);
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: d } = await sb.from("documents").select("*").eq("id", id).eq("company_id", s.companyId).maybeSingle();
  if (!d) notFound();
  const co = d.company_snapshot as { name: string; address: string | null; tax_no: string | null; small_business: boolean };
  const lines = d.lines as Line[];
  const isStorno = d.kind === "cancellation";
  let orig: string | null = null;
  if (d.cancels_document_id) orig = (await sb.from("documents").select("number").eq("id", d.cancels_document_id).single()).data?.number ?? null;
  return (
    <main className="narrow enter">
      <p className="noprint"><Link className="ghost" href="/firma/rechnungen">‹ Rechnungen</Link></p>
      <article className="paper">
        {d.cancelled_by_document_id && <div className="stamp">STORNIERT</div>}
        <div className="ptop">
          <div><div className="plogo">{co.name}</div>
            <div className="pfrom">{co.address ?? <i className="miss">Anschrift fehlt</i>}<br />{co.tax_no ? `Steuernr.: ${co.tax_no}` : <i className="miss">Steuernummer fehlt</i>}</div></div>
          <div className="pmeta"><b>{isStorno ? "Stornorechnung" : "Rechnung"}</b><br />Nr. {d.number}<br />Datum: {day(d.created_at)}</div>
        </div>
        <div className="pto"><small>Rechnungsempfänger</small><br /><b>{d.recipient_name}</b>{d.recipient_address && <><br />{d.recipient_address}</>}</div>
        {isStorno && orig && <p className="pper">Storno zur Rechnung {orig}</p>}
        <p className="pper">Leistungszeitraum: {day(d.period_from)} – {day(d.period_to)}</p>
        <table className="ptab">
          <thead><tr><th>Datum</th><th>Leistung</th><th className="r">Menge</th><th className="r">Preis</th><th className="r">Betrag</th></tr></thead>
          <tbody>{lines.map((l, i) => <tr key={i}><td>{day(l.date)}</td><td>{l.desc}</td><td className="r">{num(l.qty)} {l.unit}</td><td className="r">{eur(l.price)}</td><td className="r">{eur(l.total)}</td></tr>)}</tbody>
        </table>
        <div className="ptot">
          {Number(d.vat) !== 0 && <><div><span>Nettobetrag</span><span>{eur(Number(d.net))}</span></div><div><span>Umsatzsteuer 19 %</span><span>{eur(Number(d.vat))}</span></div></>}
          <div className="big"><span>Gesamtbetrag</span><b>{eur(Number(d.gross))}</b></div>
        </div>
        {co.small_business && <p className="pnote">Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.</p>}
        {!isStorno && <p className="pnote">Zahlbar innerhalb von 14 Tagen ohne Abzug.</p>}
      </article>
      <div className="mact noprint" style={{ marginTop: 16 }}>
        <PrintButton />
        {!d.cancelled_by_document_id && !isStorno && <form action={cancelInvoice.bind(null, d.id)}><button className="ghost" type="submit">Stornieren</button></form>}
      </div>
      <p className="hint noprint">Tipp: „PDF / Drucken“ → „Als PDF speichern“ und die Datei per E-Mail an den Kunden schicken.</p>
    </main>
  );
}
