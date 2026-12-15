import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import DocumentPaper, { type Doc } from "@/components/DocumentPaper";
import PrintButton from "../../../firma/rechnungen/[id]/PrintButton";

/** Kunde sieht nur eigene Rechnungen (RLS: documents.client_id = eigener Kunde). */
export default async function KundenRechnung({ params }: { params: Promise<{ id: string }> }) {
  await requireSession(["client"]);
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: d } = await sb.from("documents").select("*").eq("id", id).in("kind", ["invoice", "cancellation"]).maybeSingle();
  if (!d) notFound();
  return (
    <main className="narrow enter">
      <p className="noprint"><Link className="ghost" href="/kunde">‹ Kundenportal</Link></p>
      <DocumentPaper d={d as Doc} />
      <div className="mact noprint" style={{ marginTop: 16 }}><PrintButton /></div>
    </main>
  );
}
