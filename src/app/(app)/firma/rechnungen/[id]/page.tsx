import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import DocumentPaper, { type Doc } from "@/components/DocumentPaper";
import { cancelInvoice, deleteDocument, emailDocument } from "../actions";
import PrintButton from "./PrintButton";

export default async function Dokument({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ del?: string; mail?: string }> }) {
  const s = await requireSession(["owner"]);
  const { id } = await params; const { del, mail } = await searchParams;
  const sb = await supabaseServer();
  const { data: d } = await sb.from("documents").select("*").eq("id", id).eq("company_id", s.companyId).maybeSingle();
  if (!d) notFound();
  // Löschbar? Stundennachweis immer; Rechnung/Gutschrift nur jüngste Nummer und < 24 h
  let deletable = !d.cancelled_by_document_id && d.kind !== "cancellation";
  if (deletable && (d.kind === "invoice" || d.kind === "credit_note")) {
    const { data: newest } = await sb.from("documents").select("id").eq("company_id", s.companyId).eq("kind", d.kind).order("created_at", { ascending: false }).limit(1).single();
    deletable = newest?.id === d.id && Date.now() - new Date(d.created_at).getTime() < 24 * 3600e3;
  }
  const cancels = d.cancels_document_id ? (await sb.from("documents").select("number").eq("id", d.cancels_document_id).single()).data?.number : null;
  return (
    <main className="narrow enter">
      <p className="noprint"><Link className="ghost" href="/firma/rechnungen">‹ Rechnungen &amp; Abrechnung</Link></p>
      <DocumentPaper d={d as Doc} cancelsNumber={cancels} />
      <div className="mact noprint" style={{ marginTop: 16 }}>
        <PrintButton />
        {(d.kind === "invoice" || d.kind === "cancellation") && <form action={emailDocument.bind(null, d.id)}><button className="ghost" type="submit">📧 {d.sent_at ? "Erneut senden" : "An Kunden senden"}</button></form>}
        {!d.cancelled_by_document_id && d.kind !== "cancellation" && <form action={cancelInvoice.bind(null, d.id)}><button className="ghost" type="submit">Stornieren</button></form>}
        {deletable && <form action={deleteDocument.bind(null, d.id)}><button className="ghost" style={{ color: "#c0392b" }} type="submit">🗑 Löschen</button></form>}
      </div>
      {(d.kind === "invoice" || d.kind === "cancellation") && <p className="hint noprint">{mail === "ok" ? "✓ E-Mail gesendet. " : ""}{d.sent_at ? `📧 Gesendet am ${new Date(d.sent_at).toLocaleString("de-DE")}` : "📧 Noch nicht per E-Mail gesendet."}</p>}
      {mail && mail !== "ok" && <p className="lerr noprint">E-Mail nicht gesendet: {mail}</p>}
      {d.send_error && !d.sent_at && !mail && <p className="lerr noprint">Letzter Versandfehler: {d.send_error}</p>}
      {del && <p className="lerr noprint">Löschen nicht möglich: {del.includes("too old") ? "älter als 24 Stunden – bitte stornieren." : del.includes("not last") ? "es gibt bereits eine neuere Nummer – bitte stornieren." : "bitte stornieren."}</p>}
      {!deletable && !d.cancelled_by_document_id && d.kind !== "cancellation" && (d.kind === "invoice" || d.kind === "credit_note") &&
        <p className="hint noprint">Löschen ist nur für die jüngste Nummer innerhalb von 24 Stunden möglich (GoBD). Sonst bitte stornieren.</p>}
      
    </main>
  );
}
