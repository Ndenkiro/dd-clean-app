# D&D Clean – Reinigungs-App

Next.js 15 + Supabase (Auth, Postgres mit Row Level Security, Storage). Mandantenfähig: jede Reinigungsfirma sieht nur ihre Daten.

**Stand (Schritt 2):** Team-Einladungen, Einsatzplanung, Mitarbeiter-App (Checkliste, Fotos, Unterschrift, Zeit). Davor **Schritt 1:** Login / Logout / Passwort vergessen, Firma registrieren, Rollen (Inhaber, Admin, Mitarbeiter, Kunde), Objekte anlegen · bearbeiten · löschen (archivieren), öffentlicher Live-Status-Link, komplettes Datenbankschema für die nächsten Schritte.

## 1. Supabase einrichten
1. Projekt auf supabase.com anlegen – **Region: Frankfurt (eu-central-1)**.
2. *SQL Editor* → Inhalt von `supabase/migrations/0001_init.sql` ausführen.
3. *Authentication → URL Configuration*: Site URL `https://app.d-d-clean.de`, Redirect URL `https://app.d-d-clean.de/**`.
4. *Project Settings → API*: URL und `anon`-Key in `.env` eintragen (Vorlage: `.env.example`). Den `service_role`-Key nur auf dem Server, nie ins Git.

## Migrationen
Im SQL Editor der Reihe nach ausführen: `0001` … `0005` (jede nur einmal).

## 2. Lokal starten
```bash
cp .env.example .env   # Werte eintragen
npm install
npm run dev            # http://localhost:3000
```

## 3. Auf Hetzner deployen
Voraussetzung: Server mit Docker + Docker Compose; DNS-Eintrag `A app.d-d-clean.de → <Server-IP>`; Ports 80/443 offen.
```bash
git clone <repo> dd-clean-app && cd dd-clean-app
cp .env.example .env && nano .env
docker compose up -d --build
```
Caddy holt das HTTPS-Zertifikat automatisch. Update: `git pull && docker compose up -d --build`.
Läuft auf dem Server schon ein Webserver für d-d-clean.de (z. B. nginx), statt Caddy dort einen Proxy auf Port 3000 setzen (`ports: ["127.0.0.1:3000:3000"]` beim Service `app`).

## Plattform-Admin (Super-Admin)
Migration `0002_platform_admin.sql` im SQL Editor ausführen, dann sich selbst eintragen:
```sql
insert into platform_admins(user_id) select id from auth.users where email = 'romaricdief@yahoo.fr';
```
Danach unter `/admin`: alle Firmen, Tarif, Sperren/Entsperren, Löschen (mit Namensbestätigung), Rechnungen an Firmen (PL-Jahr-Nr., Storno als Gegenrechnung), Rechnungsaussteller-Daten.

## Smoobu & Hostaway
1. Migration `0011_integrations_sync.sql` ausführen.
2. In `.env` auf dem Server ergänzen: `SUPABASE_SERVICE_ROLE_KEY` (Secret key aus Supabase), `INTEGRATION_KEY` (`openssl rand -base64 32`), `CRON_SECRET` (`openssl rand -hex 24`).
3. `docker compose up -d --build` – der Dienst `cron` gleicht alle 30 Min. ab.
4. In der App: Buchungen → Konto verbinden → Inserate den Objekten zuordnen → Webhook-URL beim Vermieter eintragen.

## E-Mail-Eingang
1. Migration `0012_mail_inbox.sql` ausführen.
2. `.env`: `ANTHROPIC_API_KEY` (KI-Auswertung), dazu `INTEGRATION_KEY` und `SUPABASE_SERVICE_ROLE_KEY` wie oben.
3. App → Eingang → Postfach verbinden (IMAP). Abruf alle 10 Min. über den `cron`-Dienst.

## Rollen & Rechte (RLS)
| Rolle | Darf |
|---|---|
| owner | alles der eigenen Firma, Abrechnung, Integrationen |
| admin | Planung, Objekte, Kunden, Eingang, Buchungen – keine Abrechnung |
| staff | nur eigene Einsätze, Fotos dazu |
| client | eigene Objekte, erledigte Berichte, eigene Rechnungen |

Rechnungen werden nie gelöscht; Storno = eigenes Dokument (GoBD). Nummern fortlaufend über `next_doc_number()`.

## Nächste Schritte
2. Einsatzplanung + Mitarbeiter-App (Checkliste, Fotos in Storage, Signatur, Zeiterfassung)
3. Kundenberichte (Link + PDF per E-Mail), Kundenportal, Mitarbeiter/Kunden einladen
4. Abrechnung (Rechnungen, Stundennachweise, Gutschriften, Storno)
5. Smoobu/Hostaway (API + Webhooks), Eingang mit KI-Auswertung

Hinweis DSGVO: Schriften werden nicht von Google geladen (Systemschrift); für eine eigene Schrift diese selbst hosten.
