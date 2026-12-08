import Link from "next/link";
import { requirePlatformAdmin } from "@/lib/session";
import InvoiceForm from "./InvoiceForm";

export default async function NewInvoice({ searchParams }: { searchParams: Promise<{ company?: string }> }) {
  const { sb } = await requirePlatformAdmin();
  const { company } = await searchParams;
  const [{ data: cos }, { data: s }] = await Promise.all([sb.rpc("admin_companies"), sb.from("platform_settings").select("small_business").maybeSingle()]);
  return (
    <main className="narrow enter">
      <p><Link className="ghost" href="/admin">‹ Plattform-Übersicht</Link></p>
      <h2>Rechnung an eine Firma</h2>
      <InvoiceForm companies={(cos ?? []).map((c: { id: string; name: string }) => ({ id: c.id, name: c.name }))} preset={company} small={s?.small_business ?? true} />
    </main>
  );
}
