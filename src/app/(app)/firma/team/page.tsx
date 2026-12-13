import Link from "next/link";
import { requireSession, ROLE_LABEL, type Role } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import InviteForm from "./InviteForm";
import { revokeInvite, setActive, setRate } from "./actions";
import FirmaNav from "../FirmaNav";

export default async function TeamPage() {
  const s = await requireSession(["owner", "admin"]);
  const sb = await supabaseServer();
  const [{ data: members }, { data: invites }] = await Promise.all([
    sb.from("members").select("user_id,display_name,email,role,hourly_rate,staff_status,active").eq("company_id", s.companyId).neq("role", "client").order("created_at"),
    sb.from("invites").select("id,display_name,email,role,created_at").eq("company_id", s.companyId).is("accepted_at", null).order("created_at", { ascending: false }),
  ]);
  return (
    <main className="enter">
      <FirmaNav active="team" owner={s.role === "owner"} />
      <h2>Team</h2>
      <p className="sub">Mitarbeiter und Admins einladen. Sie sehen nur ihre eigenen Einsätze.</p>
      <div className="cols">
        <section>
          <div className="sec-h"><h3>Mitglieder</h3><small>{members?.length ?? 0}</small></div>
          {members?.map((m) => (
            <div key={m.user_id} className="tm" style={{ marginBottom: 8, opacity: m.active ? 1 : .55 }}>
              <span className="avatar sm r-staff">{m.display_name.split(/\s+/).map((x: string) => x[0]).join("").slice(0, 2).toUpperCase()}</span>
              <div className="tmi"><b>{m.display_name}</b><small>{ROLE_LABEL[m.role as Role]} · {m.email}{m.hourly_rate ? ` · ${Number(m.hourly_rate).toFixed(2)} €/h` : ""}{!m.active ? " · deaktiviert" : ""}</small></div>
              {s.role === "owner" && m.user_id !== s.userId && m.role !== "owner" && (
                <form action={setActive.bind(null, m.user_id, !m.active)}><button className="ghost" type="submit">{m.active ? "Deaktivieren" : "Aktivieren"}</button></form>)}
            </div>))}
          {s.role === "owner" && members?.filter((m) => m.role !== "client").map((m) => (
            <form key={"r" + m.user_id} action={setRate.bind(null, m.user_id)} className="pw" style={{ margin: "-2px 0 10px 48px", flexWrap: "wrap" }}>
              <input type="number" name="rate" min={0} step={0.5} defaultValue={m.hourly_rate ?? ""} placeholder="€/Std." aria-label={`Stundensatz ${m.display_name}`} style={{ maxWidth: 110 }} />
              <select name="status" defaultValue={m.staff_status ?? "employee"} aria-label={`Status ${m.display_name}`} style={{ maxWidth: 230 }}>
                <option value="employee">Angestellt / Minijob</option><option value="freelance_small">Selbstständig (Kleinunt.)</option><option value="freelance_vat">Selbstständig (mit USt)</option>
              </select>
              <button className="ghost" type="submit">Speichern</button>
            </form>))}
          {!!invites?.length && <>
            <div className="sec-h"><h3>Offene Einladungen</h3><small>{invites.length}</small></div>
            {invites.map((i) => (
              <div key={i.id} className="tm" style={{ marginBottom: 8 }}>
                <span className="avatar sm" style={{ background: "var(--line)", color: "var(--muted)" }}>…</span>
                <div className="tmi"><b>{i.display_name}</b><small>{ROLE_LABEL[i.role as Role]} · {i.email} · seit {new Date(i.created_at).toLocaleDateString("de-DE")}</small></div>
                <form action={revokeInvite.bind(null, i.id)}><button className="ghost" type="submit">Zurückziehen</button></form>
              </div>))}
          </>}
        </section>
        <section><InviteForm canAdmin={s.role === "owner"} /></section>
      </div>
      <p className="hint">Hat jemand die Einladung schon angenommen, aber sieht nichts? Er muss sich mit genau der eingeladenen E-Mail-Adresse registrieren. <Link className="ghost" href="/firma">Zur Übersicht</Link></p>
    </main>
  );
}
