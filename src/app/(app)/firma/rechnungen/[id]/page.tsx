import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import DocumentPaper, { type Doc } from "@/components/DocumentPaper";
import { cancelInvoice } from "../actions";
import PrintButton from "./PrintButton";

export default async function Dokument({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession(["owner"]);
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: d } = await sb.from("documents").select("*").eq("id", id).eq("company_id", s.companyId).maybeSingle();
  if (!d) notFound();
  const cancels = d.cancels_document_id ? (await sb.from("documents").select("number").eq("id", d.cancels_document_id).single()).data?.number : null;
  return (
    <main className="narrow enter">
      <p className="noprint"><Link className="ghost" href="/firma/rechnungen">‹ Rechnungen &amp; Abrechnung</Link></p>
      <DocumentPaper d={d as Doc} cancelsNumber={cancels} />
      <div className="mact noprint" style={{ marginTop: 16 }}>
        <PrintButton />
        {!d.cancelled_by_document_id && d.kind !== "cancellation" && <form action={cancelInvoice.bind(null, d.id)}><button className="ghost" type="submit">Stornieren</button></form>}
      </div>
      <p className="hint noprint">„PDF / Drucken“ → „Als PDF speichern“ und per E-Mail verschicken.</p>
    </main>
  );
}
