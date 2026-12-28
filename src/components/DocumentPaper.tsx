import { eur } from "@/lib/catalog";
import { logoUrl } from "@/lib/logo";

export type Doc = {
  kind: string; number: string; created_at: string; recipient_name: string; recipient_address: string | null; period_from: string; period_to: string;
  lines: { date: string; desc: string; qty: number; unit: string; price: number; total: number; from?: string; to?: string }[];
  net: number; vat: number; gross: number; cancelled_by_document_id: string | null;
  company_snapshot: { name: string; address: string | null; tax_no: string | null; small_business: boolean; hours?: number; staff_status?: string; staff_tax_no?: string; staff_vat_id?: string; staff_iban?: string; cancels_kind?: string;
    vat_id?: string; register_no?: string; phone?: string; email?: string; website?: string; iban?: string; bic?: string; bank?: string;
    logo_path?: string; brand_color?: string; payment_days?: number; invoice_note?: string };
};
const day = (d: string) => new Date(d.length === 10 ? d + "T12:00" : d).toLocaleDateString("de-DE");
const num = (n: number) => new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const TITLE: Record<string, string> = { invoice: "Rechnung", credit_note: "Gutschrift", timesheet: "Stundennachweis", cancellation: "Storno" };

/** Druckbares Dokument: Rechnung, Gutschrift, Stundennachweis oder Storno. */
export default function DocumentPaper({ d, cancelsNumber }: { d: Doc; cancelsNumber?: string | null }) {
  const co = d.company_snapshot;
  const kind = d.kind === "cancellation" ? (co.cancels_kind ?? "invoice") : d.kind;
  const isSZ = kind === "timesheet", isGS = kind === "credit_note", isStorno = d.kind === "cancellation";
  const title = isStorno ? `Storno – ${TITLE[kind]}` : TITLE[d.kind];
  const hours = d.lines.reduce((n, l) => n + Number(l.qty), 0);
  return (
    <article className="paper">
      {d.cancelled_by_document_id && <div className="stamp">STORNIERT</div>}
      <div className="ptop">
        <div>{co.logo_path ? <img className="plogoimg" src={logoUrl(co.logo_path)!} alt={co.name} /> : <div className="plogo" style={co.brand_color ? { color: co.brand_color } : undefined}>{co.name}</div>}
          <div className="pfrom">{co.logo_path && <>{co.name}<br /></>}{co.address ?? <i className="miss">Anschrift fehlt</i>}<br />
            {co.tax_no ? `Steuernr.: ${co.tax_no}` : <i className="miss">Steuernummer fehlt</i>}{co.vat_id && <><br />USt-IdNr.: {co.vat_id}</>}</div></div>
        <div className="pmeta"><b>{title}</b><br />Nr. {d.number}<br />Datum: {day(d.created_at)}</div>
      </div>
      <div className="pto"><small>{isSZ ? "Mitarbeiter/in" : isGS ? "Leistungserbringer (Gutschriftempfänger)" : "Rechnungsempfänger"}</small><br />
        <b>{d.recipient_name}</b>{d.recipient_address && <><br />{d.recipient_address}</>}{co.staff_tax_no && <><br />St.-Nr. {co.staff_tax_no}</>}{co.staff_vat_id && <><br />USt-IdNr. {co.staff_vat_id}</>}{co.staff_iban && kind === "credit_note" && <><br />Auszahlung auf IBAN {co.staff_iban}</>}</div>
      {isStorno && cancelsNumber && <p className="pper">Storno zu {cancelsNumber}</p>}
      <p className="pper">{isSZ ? "Zeitraum" : "Leistungszeitraum"}: {day(d.period_from)} – {day(d.period_to)}</p>
      <table className="ptab">
        <thead><tr>{isSZ ? <><th>Datum</th><th>Objekt</th><th>Beginn</th><th>Ende</th><th className="r">Std.</th></>
          : <><th>Datum</th><th>Leistung</th><th className="r">Menge</th><th className="r">Preis</th><th className="r">Betrag</th></>}</tr></thead>
        <tbody>{d.lines.map((l, i) => <tr key={i}>{isSZ
          ? <><td>{day(l.date)}</td><td>{l.desc}</td><td>{l.from}</td><td>{l.to}</td><td className="r">{num(l.qty)}</td></>
          : <><td>{day(l.date)}</td><td>{l.desc}{l.from ? <span className="dim"> ({l.from}–{l.to})</span> : null}</td><td className="r">{num(l.qty)} {l.unit}</td><td className="r">{eur(l.price)}</td><td className="r">{eur(l.total)}</td></>}</tr>)}</tbody>
      </table>
      <div className="ptot">
        {isSZ ? <>
          <div><span>Summe Stunden</span><b>{num(hours)} Std.</b></div>
          <div><span>Stundensatz (brutto)</span><span>{eur(d.lines[0]?.price ?? 0)}</span></div>
          <div className="big"><span>Bruttolohn (Vorschau)</span><b>{eur(Number(d.gross))}</b></div></>
        : <>
          {Number(d.vat) !== 0 && <><div><span>Nettobetrag</span><span>{eur(Number(d.net))}</span></div><div><span>Umsatzsteuer 19 %</span><span>{eur(Number(d.vat))}</span></div></>}
          <div className="big"><span>{isGS ? "Auszahlungsbetrag" : "Gesamtbetrag"}</span><b>{eur(Number(d.gross))}</b></div></>}
      </div>
      {kind === "invoice" && co.small_business && <p className="pnote">Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.</p>}
      {kind === "invoice" && !isStorno && <p className="pnote">{(co.payment_days ?? 14) === 0 ? "Zahlbar sofort ohne Abzug" : `Zahlbar innerhalb von ${co.payment_days ?? 14} Tagen ohne Abzug`}{co.iban ? ` auf das unten genannte Konto` : ""}. Bitte Rechnungsnummer {d.number} als Verwendungszweck angeben.</p>}
      {kind === "invoice" && !isStorno && co.invoice_note && <p className="pnote">{co.invoice_note}</p>}
      {isGS && <>
        <p className="pnote">Gutschrift im Sinne von § 14 Abs. 2 Satz 2 UStG – die Abrechnung erfolgt durch den Leistungsempfänger. Widerspricht der Leistungserbringer nicht, gilt sie als Rechnung.</p>
        {co.staff_status === "freelance_small" && <p className="pnote">Kein Ausweis von Umsatzsteuer, da der Leistungserbringer Kleinunternehmer gem. § 19 UStG ist.</p>}
        <p className="pnote">Steuernummer des Leistungserbringers: ______________________</p></>}
      {isSZ && <>
        <p className="pnote">Arbeitszeit aus der App-Zeiterfassung (Start bis Abschluss je Einsatz, auf ¼ Std. aufgerundet). Zur Weitergabe an Lohnbuchhaltung / Steuerberater – keine Rechnung.</p>
        <div className="psign"><div>Mitarbeiter/in</div><div>Arbeitgeber</div></div></>}
      <div className="pfoot">
        <span>{co.name}</span>
        {co.phone && <span>Tel. {co.phone}</span>}{co.email && <span>{co.email}</span>}{co.website && <span>{co.website}</span>}
        {co.iban && <span>IBAN {co.iban}{co.bic ? ` · BIC ${co.bic}` : ""}{co.bank ? ` · ${co.bank}` : ""}</span>}
        {co.register_no && <span>{co.register_no}</span>}
      </div>
    </article>
  );
}
