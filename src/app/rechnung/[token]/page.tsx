import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import DocumentPaper, { type Doc } from "@/components/DocumentPaper";
import PrintButton from "../../(app)/firma/rechnungen/[id]/PrintButton";

export const metadata = { robots: { index: false } };

/** Öffentliche Rechnungsansicht per geheimem Link aus der E-Mail. */
export default async function OeffentlicheRechnung({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{32,}$/.test(token)) notFound();
  const sb = await supabaseServer();
  const { data } = await sb.rpc("public_document", { token });
  if (!data) notFound();
  return (
    <main className="narrow enter" style={{ padding: 16 }}>
      <DocumentPaper d={data as Doc} />
      <div className="mact noprint" style={{ marginTop: 16 }}><PrintButton /></div>
      <p className="hint noprint">Tipp: „PDF / Drucken“ → „Als PDF speichern“.</p>
    </main>
  );
}
