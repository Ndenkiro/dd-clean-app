import Link from "next/link";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { eur } from "@/lib/catalog";
import FirmaNav from "../FirmaNav";
import { createInvoice, saveClientAddress, createStaffStatement } from "./actions";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default async function Rechnungen({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; err?: string }> }) {
  const s = await requireSession(["owner"]);
  const sp = await searchParams;
  const now = new Date();
  const from = sp.from ?? iso(new Date(now.getFullYear(), now.getMonth() - (now.getDate() < 8 ? 1 : 0), 1));
  const to = sp.to ?? iso(now);
  const sb = await supabaseServer();
  const [{ data: co }, { data: open }, { data: docs }, { data: clients }, { data: staff }] = await Promise.all([
    sb.from("companies").select("street,city,tax_no,small_business,iban").eq("id", s.companyId).single(),
    sb.rpc("billing_preview", { c: s.companyId, p_from: from, p_to: to }),
    sb.from("documents").select("id,number,kind,recipient_name,gross,created_at,cancelled_by_document_id").eq("company_id", s.companyId)
      .in("kind", ["invoice", "cancellation", "timesheet", "credit_note"]).order("created_at", { ascending: false }).limit(50),
    sb.from("clients").select("id,address").eq("company_id", s.companyId),
    sb.rpc("staff_preview", { c: s.companyId, p_from: from, p_to: to }),
  ]);
  const small = co?.small_business ?? true;
  const missingCo = !co?.street || !co?.city || !co?.tax_no;
  return (
    <main className="enter">
      <FirmaNav active="rechnungen" owner />
      <h2>Rechnungen &amp; Abrechnung</h2>
      <p className="sub">Aus erledigten, noch nicht berechneten Einsätzen. {small ? "Ohne USt (§ 19 UStG)." : "Mit 19 % USt."}</p>
      {sp.err && <p className="lerr">Rechnung konnte nicht erstellt werden – keine offenen Einsätze im Zeitraum?</p>}
      <form className="grid2" style={{ alignItems: "end" }}>
        <div><label className="f">Zeitraum von</label><input type="date" name="from" defaultValue={from} /></div>
        <div style={{ display: "flex", gap: 8, alignItems: "end" }}><div style={{ flex: 1 }}><label className="f">bis</label><input type="date" name="to" defaultValue={to} /></div>
          <button className="btn2" style={{ width: "auto", padding: "11px 14px" }}>Anzeigen</button></div>
      </form>
      <div className="cols">
        <section>
          <div className="sec-h"><h3>Offen zu berechnen</h3><small>{open?.length ?? 0} Kunden</small></div>
          {missingCo && <p className="hint warn">Bitte zuerst Anschrift und Steuernummer im <Link className="ghost" href="/firma/profil">Firmenprofil</Link> eintragen.</p>}
          {open?.length ? (open as { client_id: string; client_name: string; missions: number; net: number }[]).map((o) => {
            const addr = clients?.find((c) => c.id === o.client_id)?.address ?? "";
            const gross = small ? Number(o.net) : Math.round(Number(o.net) * 119) / 100;
            return (
              <div key={o.client_id} className="card bill">
                <div className="row" style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <div><b>{o.client_name}</b><small>{o.missions} erledigte Einsätze</small></div>
                  <span className="amt">{eur(gross)}</span></div>
                <form action={saveClientAddress.bind(null, o.client_id)} className="pw" style={{ marginTop: 10 }}>
                  <input type="text" name="address" defaultValue={addr} placeholder="Rechnungsadresse des Kunden" aria-label="Rechnungsadresse" />
                  <button className="ghost" type="submit">Speichern</button></form>
                <form action={createInvoice.bind(null, o.client_id, from, to)}>
                  <button className="btn2" disabled={missingCo}>Rechnung erstellen</button></form>
              </div>);
          }) : <div className="empty">Keine offenen Einsätze im Zeitraum.</div>}

          <div className="sec-h"><h3>Mitarbeiter-Abrechnung</h3><small>Stunden × Stundensatz</small></div>
          {staff?.length ? (staff as { user_id: string; name: string; status: string; rate: number; missions: number; hours: number; amount: number }[]).map((m) => {
            const isEmp = m.status === "employee";
            const total = m.status === "freelance_vat" ? Math.round(Number(m.amount) * 119) / 100 : Number(m.amount);
            return (
              <div key={m.user_id} className="card bill">
                <div className="row" style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <div><b>{m.name}</b>
                    <small>{isEmp ? "Angestellt / Minijob" : m.status === "freelance_vat" ? "Selbstständig (mit USt)" : "Selbstständig (Kleinunternehmer)"} · {Number(m.rate).toFixed(2)} €/Std.</small>
                    <small>{m.missions} Einsätze · {Number(m.hours).toLocaleString("de-DE")} Std.</small></div>
                  <span className="amt">{eur(total)}</span></div>
                {!Number(m.rate) && <p className="hint warn">Kein Stundensatz hinterlegt (Team → Einladung/Mitglied).</p>}
                <form action={createStaffStatement.bind(null, m.user_id, from, to)}>
                  <button className="btn2" disabled={missingCo}>{isEmp ? "Stundennachweis erstellen" : "Gutschrift erstellen"}</button></form>
              </div>);
          }) : <div className="empty">Keine offenen Einsätze von Mitarbeitern im Zeitraum.</div>}
        </section>
        <section>
          <div className="card">
            <h3>Rechnungsdaten</h3>
            <p className="hint" style={{ margin: 0 }}>{co?.street ? `${co.street}, ${co.city}` : "Anschrift fehlt"} · {co?.tax_no ? `Steuernr. ${co.tax_no}` : "Steuernummer fehlt"} · {co?.iban ? "IBAN hinterlegt" : "keine IBAN"}</p>
            <Link className="btn2" style={{ display: "block", textAlign: "center", textDecoration: "none" }} href="/firma/profil">🏢 Firmenprofil bearbeiten</Link>
          </div>
          <div className="sec-h"><h3>Erstellte Rechnungen</h3><small>{docs?.length ?? 0}</small></div>
          {docs?.length ? docs.map((d) => (
            <Link key={d.id} className="job" style={{ textDecoration: "none", color: "inherit" }} href={`/firma/rechnungen/${d.id}`}>
              <div className="row"><h3>{d.number}</h3><span className="time">{eur(Number(d.gross))}</span></div>
              <p>{d.recipient_name} · {new Date(d.created_at).toLocaleDateString("de-DE")}</p>
              {d.cancelled_by_document_id ? <span className="pill warn">Storniert</span> : <span className={`pill ${d.kind === "cancellation" ? "grey" : "ok"}`}>{({ invoice: "Rechnung", cancellation: "Storno", timesheet: "Stundennachweis", credit_note: "Gutschrift" } as Record<string, string>)[d.kind]}</span>}
            </Link>)) : <div className="empty">Noch keine Rechnungen.</div>}
        </section>
      </div>
    </main>
  );
}
