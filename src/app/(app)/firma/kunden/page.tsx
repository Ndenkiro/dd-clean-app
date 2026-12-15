import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import FirmaNav from "../FirmaNav";
import ClientCard from "./ClientCard";
import ClientForm from "./ClientForm";

export default async function Kunden() {
  const s = await requireSession(["owner", "admin"]);
  const sb = await supabaseServer();
  const [{ data: clients }, { data: props }, { data: members }] = await Promise.all([
    sb.from("clients").select("id,name,email,phone,address").eq("company_id", s.companyId).order("name"),
    sb.from("properties").select("name,client_id").eq("company_id", s.companyId).is("archived_at", null),
    sb.from("members").select("client_id").eq("company_id", s.companyId).eq("role", "client"),
  ]);
  return (
    <main className="enter">
      <FirmaNav active="kunden" owner={s.role === "owner"} />
      <h2>Kunden</h2>
      <p className="sub">Kunden anlegen und ins Kundenportal einladen – dort sehen sie Termine live, Reinigungsberichte, Rechnungen und können Reinigungen anfragen.</p>
      <div className="cols">
        <section>
          <div className="sec-h"><h3>Alle Kunden</h3><small>{clients?.length ?? 0}</small></div>
          {clients?.length ? clients.map((c) => (
            <ClientCard key={c.id} c={c} props={(props ?? []).filter((p) => p.client_id === c.id).map((p) => p.name)}
              hasAccess={!!members?.some((m) => m.client_id === c.id)} />
          )) : <div className="empty">Noch keine Kunden.</div>}
        </section>
        <section><div className="card"><h3>Neuer Kunde</h3><ClientForm /></div>
          <p className="hint">Tipp: Den Kunden einem Objekt zuordnen über Objekt → Bearbeiten (gleicher Name).</p></section>
      </div>
    </main>
  );
}
