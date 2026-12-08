import Link from "next/link";
import { requirePlatformAdmin } from "@/lib/session";
import CompanyRow, { type Co } from "./CompanyRow";
import SettingsForm, { type Settings } from "./SettingsForm";

const eur = (n: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(n || 0);

export default async function AdminHome() {
  const { sb } = await requirePlatformAdmin();
  const [{ data: cos }, { data: invs }, { data: settings }] = await Promise.all([
    sb.rpc("admin_companies"),
    sb.from("platform_invoices").select("id,number,company_name,description,gross,created_at,cancels_id,cancelled_by_id").order("created_at", { ascending: false }).limit(50),
    sb.from("platform_settings").select("*").maybeSingle(),
  ]);
  const companies = (cos ?? []) as Co[];
  const year = new Date().getFullYear();
  const revenue = (invs ?? []).filter((i) => new Date(i.created_at).getFullYear() === year).reduce((s, i) => s + Number(i.gross), 0);
  return (
    <main className="enter">
      <h2>Plattform-Übersicht</h2>
      <p className="sub">Alle Reinigungsfirmen auf app.d-d-clean.de</p>
      <div className="kpis">
        <div className="kpi"><small>Firmen</small><b>{companies.length}</b></div>
        <div className="kpi"><small>Aktiv</small><b>{companies.filter((c) => !c.blocked_at).length}</b></div>
        <div className="kpi"><small>Gesperrt</small><b>{companies.filter((c) => c.blocked_at).length}</b></div>
        <div className="kpi accent"><small>Umsatz {year}</small><b>{eur(revenue)}</b></div>
      </div>
      <div className="cols">
        <section>
          <div className="sec-h"><h3>Firmen (Inhaber)</h3><small>{companies.length}</small></div>
          {companies.length ? companies.map((c) => <CompanyRow key={c.id} c={c} />) : <div className="empty">Noch keine Firmen.</div>}
        </section>
        <section>
          <div className="sec-h"><h3>Rechnungen an Firmen</h3><Link className="ghost" href="/admin/rechnungen/neu">＋ Neue Rechnung</Link></div>
          {invs?.length ? invs.map((i) => (
            <Link key={i.id} className="job" style={{ textDecoration: "none", color: "inherit" }} href={`/admin/rechnungen/${i.id}`}>
              <div className="row"><h3>{i.number}</h3><span className="time">{eur(Number(i.gross))}</span></div>
              <p>{i.company_name} · {i.description}</p>
              {i.cancelled_by_id ? <span className="pill warn">Storniert</span> : i.cancels_id ? <span className="pill grey">Stornorechnung</span> : <span className="pill ok">{new Date(i.created_at).toLocaleDateString("de-DE")}</span>}
            </Link>)) : <div className="empty">Noch keine Rechnungen.</div>}
          {settings && <SettingsForm s={settings as Settings} />}
        </section>
      </div>
    </main>
  );
}
