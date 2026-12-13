import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import FirmaNav from "../FirmaNav";
import { ConnectForm, SyncButton, CopyField } from "./Forms";
import { disconnect, saveLink } from "./actions";

const when = (t: string | null) => t ? new Date(t).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" }) : "noch nie";

export default async function Integrationen() {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  const [{ data: ints }, { data: links }, { data: props }, { data: staff }, { data: log }] = await Promise.all([
    sb.from("integrations").select("id,provider,owner_label,webhook_token,last_sync_at,last_error,active").eq("company_id", s.companyId).order("connected_at"),
    sb.from("listing_links").select("provider,listing_id,listing_name,property_id,checkout_time,default_staff,integration_id").eq("company_id", s.companyId).order("listing_name"),
    sb.from("properties").select("id,name").eq("company_id", s.companyId).is("archived_at", null).order("name"),
    sb.from("members").select("user_id,display_name").eq("company_id", s.companyId).eq("active", true).in("role", ["staff", "admin", "owner"]),
    sb.from("bookings").select("id,provider,booking_ref,event,guest_name,guests,channel,arrival,departure,status,result,received_at").eq("company_id", s.companyId).order("received_at", { ascending: false }).limit(30),
  ]);
  const base = process.env.NEXT_PUBLIC_APP_URL;
  return (
    <main className="enter">
      <FirmaNav active="integrationen" owner />
      <h2>Buchungen (Smoobu &amp; Hostaway)</h2>
      <p className="sub">Jede Buchung wird automatisch zu einer Reinigung am Abreisetag zur Check-out-Zeit. Änderungen verschieben den Einsatz, Stornierungen stornieren ihn (solange er nicht begonnen hat).</p>
      <div className="cols">
        <section>
          {ints?.length ? ints.map((i) => {
            const mine = (links ?? []).filter((l) => l.integration_id === i.id);
            return (
              <div key={i.id} className="card">
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}>
                  <h3 style={{ margin: 0 }}>{i.provider === "smoobu" ? "Smoobu" : "Hostaway"} · {i.owner_label}</h3>
                  <span className={`pill ${i.last_error ? "warn" : "ok"}`}>{i.last_error ? "Fehler" : "Verbunden"}</span>
                </div>
                <p className="hint">Letzter Abgleich: {when(i.last_sync_at)} · automatisch alle 30 Min.</p>
                {i.last_error && <p className="lerr">{i.last_error}</p>}
                <label className="f">Webhook-URL – beim Vermieter in {i.provider === "smoobu" ? "Smoobu (Erweitert → API-Schlüssel → Webhook URLs)" : "Hostaway (Settings → Integrations → Webhooks)"} eintragen</label>
                <CopyField value={`${base}/api/integrations/webhook/${i.webhook_token}`} />
                <div className="mact" style={{ flexWrap: "wrap" }}>
                  <SyncButton id={i.id} />
                  <form action={disconnect.bind(null, i.id)}><button className="ghost" type="submit" style={{ color: "#c0392b" }}>Trennen</button></form>
                </div>
                <label className="f">Inserate → Objekte</label>
                {mine.length ? mine.map((l) => (
                  <form key={l.listing_id} action={saveLink.bind(null, l.provider, l.listing_id)} className="maprow2">
                    <b>{l.listing_name || l.listing_id}</b>
                    <select name="property" defaultValue={l.property_id ?? ""} aria-label="Objekt">
                      <option value="">– nicht zuordnen –</option>{props?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                    <input type="time" name="checkout" defaultValue={(l.checkout_time ?? "10:00").slice(0, 5)} aria-label="Check-out" title="Standard-Check-out, falls die Buchung keine Zeit enthält" />
                    <select name="staff" defaultValue={l.default_staff ?? ""} aria-label="Standard-Reinigungskraft">
                      <option value="">Reinigungskraft: automatisch</option>{staff?.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}</select>
                    <button className="ghost" type="submit">Speichern</button>
                  </form>)) : <p className="hint">Keine Inserate gefunden.</p>}
              </div>);
          }) : <div className="empty">Noch kein Konto verbunden.</div>}
        </section>
        <section>
          <ConnectForm />
          <div className="sec-h"><h3>Letzte Buchungen</h3><small>{log?.length ?? 0}</small></div>
          {log?.length ? log.map((b) => (
            <div key={b.id} className="job">
              <div className="row"><h3 style={{ fontSize: 15 }}>{b.event === "cancel" ? "Storno" : b.event === "new" ? "Neue Buchung" : "Buchung"} · {b.provider === "smoobu" ? "Smoobu" : "Hostaway"}</h3>
                <span className="time" style={{ fontSize: 13 }}>{when(b.received_at)}</span></div>
              <p>{b.guest_name ?? "Gast"}{b.guests ? ` · ${b.guests} Gäste` : ""}{b.channel ? ` · ${b.channel}` : ""} · {b.arrival ?? "?"} → <b>{b.departure ?? "?"}</b></p>
              <span className={`pill ${b.status === "unmapped" || b.status === "error" ? "warn" : "grey"}`}>{b.result}</span>
            </div>)) : <div className="empty">Noch keine Buchungen empfangen.</div>}
        </section>
      </div>
    </main>
  );
}
