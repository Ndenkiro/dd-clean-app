import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import DocumentPaper, { type Doc } from "@/components/DocumentPaper";
import PrintButton from "../../../firma/rechnungen/[id]/PrintButton";

/** Mitarbeiter sieht seine eigenen Stundennachweise / Gutschriften (RLS: nur eigene). */
export default async function MeineAbrechnung({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession(["staff", "admin", "owner"]);
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: d } = await sb.from("documents").select("*").eq("id", id).eq("staff_user_id", s.userId).maybeSingle();
  if (!d) notFound();
  return (
    <main className="narrow enter">
      <p className="noprint"><Link className="ghost" href="/team">‹ Meine Einsätze</Link></p>
      <DocumentPaper d={d as Doc} />
      <div className="mact noprint" style={{ marginTop: 16 }}><PrintButton /></div>
    </main>
  );
}
