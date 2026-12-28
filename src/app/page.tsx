import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { requireSession, homeFor } from "@/lib/session";
import "./landing.css";

export const metadata = {
  title: "CleanPilot by D&D Clean – Software für Reinigungsfirmen: Einsätze, Checklisten, Berichte, Rechnungen",
  description: "Planen Sie Büroreinigung, Industrie- und Gewerbereinigung, Airbnb-Wechsel, Endreinigungen, Grundreinigungen und Unterhaltsreinigung. Digitale Checklisten mit Fotos, Live-Link für Kunden, Rechnungen und Gutschriften – in einer App. 30 Tage kostenlos testen.",
};

const FEATURES = [
  ["📋", "Einsatzplanung", "Einsätze in Sekunden anlegen, Reinigungskräfte zuweisen, wiederkehrende Reinigungen (z. B. jeden Mo + Do) automatisch 8 Wochen im Voraus planen."],
  ["✅", "Digitale Checklisten", "Objekte mit Räumen anlegen – die passende Checkliste entsteht automatisch. Schluss mit Papier und PDF-Listen."],
  ["📱", "App für Reinigungskräfte", "Auf dem Handy: Einsatz starten, Aufgaben abhaken, Fotos machen, Fundsachen und Nachfüllbedarf melden, unterschreiben. Zeit läuft automatisch mit."],
  ["🔗", "Live-Link & Berichte", "Eigentümer und Gastgeber verfolgen die Reinigung live und erhalten nach Abschluss automatisch den Bericht mit Fotos per E-Mail."],
  ["🏠", "Smoobu & Hostaway", "Buchungen werden automatisch übernommen: Check-out → Reinigung geplant, inklusive nächster Anreise. Stornos und Verschiebungen werden abgeglichen."],
  ["🤖", "KI-Posteingang", "Buchungs- und Auftragsmails werden von der KI gelesen und als fertiger Einsatz vorgeschlagen – ein Klick genügt."],
  ["💶", "Rechnungen & Gutschriften", "Kundenrechnungen, Stornos, Stundennachweise und Gutschriften für Mitarbeiter aus den erledigten Einsätzen – fortlaufend nummeriert, GoBD-konform."],
  ["👤", "Kundenportal", "Ihre Kunden sehen Termine, Berichte und Rechnungen an einem Ort und können neue Reinigungen direkt anfragen."],
];

const FAQ = [
  ["Für wen ist die App gedacht?", "Für Reinigungsfirmen und Selbstständige in der Büroreinigung, Industrie- und Gewerbereinigung, Ferienwohnungen (Airbnb), End- und Grundreinigung oder regelmäßigen Unterhaltsreinigung – vom Ein-Personen-Betrieb bis zum Team."],
  ["Muss ich etwas installieren?", "Nein. Die App läuft im Browser auf PC, Tablet und Handy. Reinigungskräfte öffnen ihre Einsätze einfach auf dem Smartphone."],
  ["Wie funktioniert die Testphase?", "Sie registrieren Ihre Firma und nutzen alle Funktionen 30 Tage kostenlos. Es ist keine Zahlungsmethode nötig. Danach können Sie das Abo starten oder einfach aufhören."],
  ["Wo liegen meine Daten?", "Die App läuft auf Servern in Deutschland (Hetzner, Falkenstein) und die Datenbank in der Region Frankfurt. Zugangsdaten zu Smoobu, Hostaway und Postfächern werden verschlüsselt gespeichert."],
  ["Kann ich Smoobu oder Hostaway anbinden?", "Ja. Mit einem eigenen API-Schlüssel werden Buchungen automatisch übernommen und regelmäßig abgeglichen."],
  ["Sind die Rechnungen rechtssicher?", "Rechnungen werden fortlaufend nummeriert und mit Ihren Firmendaten (Steuernummer, USt-IdNr., Bankverbindung) erstellt. Korrekturen erfolgen per Storno – wie es die GoBD verlangen. Kleinunternehmer nach § 19 UStG werden unterstützt."],
  ["Was sehen meine Kunden?", "Nur ihre eigenen Objekte, Termine, Berichte und Rechnungen – über einen persönlichen Zugang oder einen geheimen Link."],
  ["Kann ich jederzeit kündigen?", "Ja, das Abo ist monatlich kündbar – direkt in der App unter „Abo“."],
];

export default async function Start() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (user) { const s = await requireSession(); redirect(homeFor(s.role)); }
  const price = process.env.STRIPE_PRICE_LABEL;
  const impressum = process.env.NEXT_PUBLIC_IMPRESSUM_URL || "https://d-d-clean.de/impressum.html";
  const agb = process.env.NEXT_PUBLIC_AGB_URL || "https://d-d-clean.de/agb.html";
  const datenschutz = process.env.NEXT_PUBLIC_DATENSCHUTZ_URL || "https://d-d-clean.de/datenschutz.html";
  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-wrap lp-navin">
          <Link href="/" className="lp-logo">Clean<span>Pilot</span><small>by D&amp;D Clean</small></Link>
          <nav aria-label="Hauptmenü">
            <a href="#branchen">Branchen</a><a href="#funktionen">Funktionen</a><a href="#ablauf">So funktioniert’s</a><a href="#preise">Preise</a><a href="#faq">FAQ</a>
          </nav>
          <div className="lp-navcta"><Link href="/login" className="lp-ghost">Anmelden</Link><Link href="/register" className="lp-btn sm">Kostenlos testen</Link></div>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-wrap lp-herogrid">
          <div>
            <p className="lp-eyebrow">Software für Reinigungsfirmen</p>
            <h1>Vom Einsatz zum Bericht zur Rechnung – <em>in einer App.</em></h1>
            <p className="lp-lead">Planen Sie Büro- und Industriereinigung, Airbnb-Wechsel, End- und Grundreinigungen, lassen Sie Ihr Team digitale Checklisten mit Fotos abarbeiten und schicken Sie Kunden Berichte und Rechnungen automatisch.</p>
            <ul className="lp-checks">
              <li>Checklisten automatisch aus den Räumen des Objekts</li>
              <li>Live-Link und Bericht mit Fotos für Eigentümer</li>
              <li>Buchungen aus Smoobu &amp; Hostaway automatisch übernehmen</li>
              <li>Rechnungen, Stundennachweise und Gutschriften per Klick</li>
            </ul>
            <div className="lp-ctas"><Link href="/register" className="lp-btn">30 Tage kostenlos testen</Link><a href="#ablauf" className="lp-btn alt">So funktioniert’s</a></div>
            <p className="lp-small">Keine Installation · keine Zahlungsdaten nötig · Server in Deutschland</p>
          </div>
          <div className="lp-shots" aria-hidden="true">
            <div className="lp-plan">
              <div className="lp-plan-h"><b>Planung</b><small>Diese Woche</small></div>
              {[["Mo", "Loft Altstadt", "10:00", "Anna", "ok"], ["Mo", "Apartment #4", "11:30", "Mehmet", "run"], ["Di", "Büro Südstadt", "07:00", "Anna", ""], ["Do", "Endreinigung Fürth", "09:00", "Lena", ""]].map(([d, n, t, w, st]) => (
                <div key={n} className="lp-row"><span className="lp-day">{d}</span><span className="lp-n">{n}<small>👤 {w}</small></span><span className={`lp-st ${st}`}>{st === "ok" ? "✓ Fertig" : st === "run" ? "65 %" : t}</span></div>))}
            </div>
            <div className="lp-phone">
              <div className="lp-ph-top">Apartment #4 · Endreinigung</div>
              <div className="lp-prog"><i style={{ width: "65%" }} /></div>
              {[["Bad", true], ["Küche", true], ["Schlafzimmer", true], ["Wohnzimmer", false], ["Balkon", false]].map(([r, d]) => (
                <div key={String(r)} className={`lp-task ${d ? "done" : ""}`}><span>{d ? "✓" : "○"}</span>{r}</div>))}
              <div className="lp-photo">📷 3 Fotos</div>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-sec" id="branchen">
        <div className="lp-wrap">
          <h2>Für jede Art von Reinigung</h2>
          <p className="lp-sub">Passende Checklisten je Objekt und Leistung – vom Ferienapartment bis zur Produktionshalle.</p>
          <div className="lp-grid">
            {[["💼", "Büroreinigung", ["Büros, Praxen, Kanzleien", "Unterhaltsreinigung im festen Rhythmus", "Leistungsnachweis mit Unterschrift"]],
              ["🏭", "Industrie & Gewerbe", ["Hallen, Lager, Produktion", "Sozial- und Sanitärbereiche", "Abrechnung pauschal oder nach Stunden"]],
              ["🏖️", "Ferienwohnungen & Airbnb", ["Reinigung nach jedem Check-out", "Nächste Anreise immer im Blick", "Bericht mit Fotos an den Gastgeber"]],
              ["🏠", "End- & Grundreinigung", ["Wohnungsübergabe & Auszug", "Intensivreinigung mit Detail-Checkliste", "Fotobeweis für Vermieter"]]].map(([i, t, l]) => (
              <div key={t as string} className="lp-feat"><span className="lp-ico">{i as string}</span><h3>{t as string}</h3>
                <ul className="lp-checks" style={{ margin: 0 }}>{(l as string[]).map((x) => <li key={x}>{x}</li>)}</ul></div>))}
          </div>
        </div>
      </section>

      <section className="lp-sec" id="funktionen">
        <div className="lp-wrap">
          <h2>Alles, was Ihr Reinigungsbetrieb braucht</h2>
          <p className="lp-sub">Statt Excel, WhatsApp und Papier-Checklisten: ein System für Büro, Team und Kunden.</p>
          <div className="lp-grid">{FEATURES.map(([i, t, d]) => <div key={t} className="lp-feat"><span className="lp-ico">{i}</span><h3>{t}</h3><p>{d}</p></div>)}</div>
        </div>
      </section>

      <section className="lp-sec lp-dark" id="ablauf">
        <div className="lp-wrap">
          <h2>In 4 Schritten startklar</h2>
          <ol className="lp-steps">
            <li><b>Firma registrieren</b><span>Logo, Adresse, Steuer- und Bankdaten hinterlegen – sie erscheinen auf allen Dokumenten.</span></li>
            <li><b>Objekte anlegen</b><span>Räume angeben (z. B. 2 Schlafzimmer, 1 Bad, Küche) – die Checkliste entsteht automatisch.</span></li>
            <li><b>Team einladen</b><span>Reinigungskräfte erhalten einen Link und sehen ihre Einsätze auf dem Handy.</span></li>
            <li><b>Einsätze planen</b><span>Manuell, wiederkehrend, aus Smoobu/Hostaway oder per E-Mail – Berichte und Rechnungen folgen automatisch.</span></li>
          </ol>
        </div>
      </section>

      <section className="lp-sec">
        <div className="lp-wrap lp-two">
          <div>
            <h2>Sicher und in Deutschland gehostet</h2>
            <p className="lp-sub" style={{ textAlign: "left" }}>Ihre Daten und die Ihrer Kunden sind bei uns gut aufgehoben.</p>
          </div>
          <ul className="lp-trust">
            <li>🇩🇪 Server in Deutschland, Datenbank in Frankfurt</li>
            <li>🔒 Verschlüsselte Verbindung (HTTPS) und verschlüsselte Zugangsdaten</li>
            <li>👥 Strikte Trennung: jeder sieht nur, was seine Rolle erlaubt</li>
            <li>🧾 Fortlaufende Belegnummern, Storno statt Löschen</li>
          </ul>
        </div>
      </section>

      <section className="lp-sec" id="preise">
        <div className="lp-wrap">
          <h2>Einfacher Preis</h2>
          <div className="lp-price">
            <p className="lp-eyebrow">Alles inklusive</p>
            <p className="lp-amount">{price || "Monatliches Abo"}</p>
            <ul className="lp-checks"><li>Alle Funktionen</li><li>Unbegrenzt Objekte, Einsätze und Kunden</li><li>App für Ihr ganzes Team</li><li>Monatlich kündbar</li></ul>
            <Link href="/register" className="lp-btn">30 Tage kostenlos testen</Link>
            <p className="lp-small">Zahlung per Karte oder SEPA-Lastschrift über Stripe. Es gelten unsere <a href={agb}>AGB</a>.</p>
          </div>
        </div>
      </section>

      <section className="lp-sec" id="faq">
        <div className="lp-wrap lp-narrow">
          <h2>Häufige Fragen</h2>
          {FAQ.map(([q, a]) => <details key={q} className="lp-faq"><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>

      <section className="lp-sec lp-final">
        <div className="lp-wrap">
          <h2>Bereit für weniger Papierkram?</h2>
          <p className="lp-sub">In wenigen Minuten eingerichtet. Läuft im Browser – keine Installation.</p>
          <Link href="/register" className="lp-btn">Jetzt kostenlos testen</Link>
        </div>
      </section>

      <footer className="lp-foot">
        <div className="lp-wrap lp-footin">
          <div><b>CleanPilot</b> <small>by D&amp;D Clean</small><br /><small>Software für Reinigungsfirmen · Nürnberg</small></div>
          <nav aria-label="Rechtliches"><a href={impressum}>Impressum</a><a href={datenschutz}>Datenschutz</a><a href={agb}>AGB</a><Link href="/login">Anmelden</Link></nav>
          <small>© {new Date().getFullYear()} CleanPilot by D&amp;D Clean</small>
        </div>
      </footer>
    </div>
  );
}
