"use client";
import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { setBlocked, setPlan, setExempt, deleteCompany, type AState } from "./actions";

export type Co = { id: string; name: string; created_at: string; blocked_at: string | null; plan: string;
  owner_name: string | null; owner_email: string | null; members: number; properties: number; missions: number; invoiced: number;
  billing_exempt?: boolean; trial_ends_at?: string | null; sub_status?: string | null };

const eur = (n: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(n || 0);

export default function CompanyRow({ c }: { c: Co }) {
  const [pending, start] = useTransition();
  const [ask, setAsk] = useState(false);
  const [st, del, delPending] = useActionState<AState, FormData>(deleteCompany.bind(null, c.id), {});
  if (st.ok) return null;
  return (
    <div className={`card ${c.blocked_at ? "delbox" : ""}`} style={{ margin: "0 0 12px" }}>
      <div className="row" style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <b style={{ fontSize: 17 }}>{c.name}</b>{" "}
          {c.blocked_at ? <span className="pill warn">Gesperrt</span> : <span className="pill ok">Aktiv</span>}
          <p className="hint" style={{ margin: "4px 0 0" }}>Inhaber: {c.owner_name ?? "–"} · {c.owner_email ?? "–"} · seit {new Date(c.created_at).toLocaleDateString("de-DE")}</p>
          <p className="hint" style={{ margin: 0 }}>Abo: {c.billing_exempt ? "befreit" : c.sub_status ? `Stripe ${c.sub_status}` : c.trial_ends_at ? `Test bis ${new Date(c.trial_ends_at).toLocaleDateString("de-DE")}` : "–"}</p>
          <p className="hint" style={{ margin: 0 }}>{c.members} Mitglieder · {c.properties} Objekte · {c.missions} Einsätze · berechnet {eur(Number(c.invoiced))}</p>
        </div>
        <label className="hint" style={{ display: "flex", alignItems: "center", gap: 8 }}>Tarif
          <select defaultValue={c.plan} disabled={pending} onChange={(e) => start(() => setPlan(c.id, e.target.value))} style={{ width: "auto", padding: "6px 8px" }}>
            {["trial", "starter", "pro", "business", "intern"].map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
      </div>
      <div className="mact" style={{ flexWrap: "wrap" }}>
        <Link className="btn2" style={{ marginTop: 0, flex: "0 1 auto", textDecoration: "none", padding: "10px 14px" }} href={`/admin/rechnungen/neu?company=${c.id}`}>🧾 Rechnung</Link>
        <button className="btn2" style={{ marginTop: 0, flex: "0 1 auto", padding: "10px 14px" }} disabled={pending} onClick={() => start(() => setBlocked(c.id, !c.blocked_at))}>
          {c.blocked_at ? "✓ Entsperren" : "⛔ Sperren"}</button>
        <button className="btn2" style={{ marginTop: 0, flex: "0 1 auto", padding: "10px 14px" }} disabled={pending} onClick={() => start(() => setExempt(c.id, !c.billing_exempt))}>
          {c.billing_exempt ? "💳 Abo-Pflicht" : "🎁 Vom Abo befreien"}</button>
        <button className="btn2 danger" style={{ marginTop: 0, flex: "0 1 auto", padding: "10px 14px" }} onClick={() => setAsk(!ask)}>🗑 Löschen</button>
      </div>
      {ask && (
        <form action={del} style={{ marginTop: 12 }}>
          <p className="hint"><b>Endgültig:</b> löscht die Firma mit allen Objekten, Einsätzen, Fotos-Einträgen und Mitgliedschaften. Zur Bestätigung den Firmennamen <b>{c.name}</b> eingeben.</p>
          <div className="pw"><input type="text" name="confirm" placeholder={c.name} autoComplete="off" />
            <button className="cta" style={{ background: "#c0392b", width: "auto", padding: "12px 16px" }} disabled={delPending}>Löschen</button></div>
          {st.error && <p className="lerr">{st.error}</p>}
        </form>)}
    </div>
  );
}
