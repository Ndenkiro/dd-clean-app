"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { encrypt } from "@/lib/crypto";
import { notifySoon } from "@/lib/push";
import { MAIL_COLS, pollAccount, testLogin, createMissionFromMail, type MailAccount } from "@/lib/mail/poll";

export type EState = { error?: string; ok?: string };

const Acc = z.object({
  label: z.string().trim().min(1, "Bitte eine Bezeichnung eingeben.").max(80),
  host: z.string().trim().min(3, "IMAP-Server fehlt.").max(120).regex(/^[a-z0-9.-]+$/i, "Ungültiger Servername."),
  port: z.coerce.number().int().min(1).max(65535),
  username: z.string().trim().min(3, "Benutzername fehlt.").max(160),
  password: z.string().min(1, "Passwort fehlt.").max(300),
  folder: z.string().trim().max(120).default("INBOX"),
});

export async function connectMailbox(_: EState, fd: FormData): Promise<EState> {
  const s = await requireSession(["owner"]);
  const p = Acc.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;
  let folders: string[];
  try { folders = await testLogin(d.host, d.port, d.username, d.password); }
  catch (e) {
    const m = e instanceof Error ? e.message : "unbekannt";
    const gmail = /gmail|googlemail/i.test(d.host);
    if (/command failed|auth|login|credentials/i.test(m)) return { error: gmail
      ? "Anmeldung abgelehnt. Gmail akzeptiert nur ein App-Passwort (16 Zeichen) – nicht das normale Google-Passwort."
      : "Anmeldung abgelehnt: E-Mail-Adresse oder Passwort falsch." };
    if (/ENOTFOUND|EAI_AGAIN/i.test(m)) return { error: "IMAP-Server nicht gefunden – Servername prüfen." };
    if (/timeout|ECONNREFUSED|ETIMEDOUT/i.test(m)) return { error: "Server nicht erreichbar – Port prüfen (meist 993)." };
    return { error: `Anmeldung am Postfach fehlgeschlagen: ${m}` };
  }
  const folder = d.folder || "INBOX";
  if (!folders.includes(folder)) return { error: `Ordner „${folder}“ nicht gefunden. Vorhanden: ${folders.slice(0, 8).join(", ")}` };
  let admin, password_enc: string;
  try { admin = supabaseAdmin(); password_enc = encrypt(d.password); }
  catch (e) { console.log("[connectMailbox]", e); return { error: `Server nicht fertig eingerichtet: ${e instanceof Error ? e.message : "Konfiguration fehlt"}` }; }
  const { error } = await admin.from("mail_accounts").insert({
    company_id: s.companyId, label: d.label, host: d.host, port: d.port, username: d.username, password_enc, folder,
  });
  if (error) console.log("[connectMailbox]", error.message);
  if (error) return { error: "Speichern fehlgeschlagen." };
  revalidatePath("/firma/eingang");
  return { ok: "Postfach verbunden. Klicke auf „Jetzt abrufen“ – danach automatisch alle 10 Minuten." };
}

export async function pollNow(id: string): Promise<EState> {
  const s = await requireSession(["owner", "admin"]);
  const admin = supabaseAdmin();
  const { data } = await admin.from("mail_accounts").select(MAIL_COLS).eq("id", id).eq("company_id", s.companyId).maybeSingle();
  if (!data) return { error: "Postfach nicht gefunden." };
  const r = await pollAccount(admin, data as MailAccount);
  revalidatePath("/firma/eingang"); revalidatePath("/firma");
  return r.ok ? { ok: `${r.stored} neue Anfrage(n), ${r.planned} automatisch eingeplant.` } : { error: r.error };
}

export async function setAuto(id: string, on: boolean) {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  await sb.from("mail_accounts").update({ auto_plan: on }).eq("id", id).eq("company_id", s.companyId);
  revalidatePath("/firma/eingang");
}
export async function removeMailbox(id: string) {
  const s = await requireSession(["owner"]);
  const sb = await supabaseServer();
  await sb.from("mail_accounts").delete().eq("id", id).eq("company_id", s.companyId);
  revalidatePath("/firma/eingang");
}

export async function planFromMail(mailId: string, _: EState, fd: FormData): Promise<EState> {
  const s = await requireSession(["owner", "admin"]);
  const v = (k: string) => String(fd.get(k) ?? "").trim();
  if (!v("property")) return { error: "Bitte ein Objekt wählen." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v("date")) || !/^\d{2}:\d{2}$/.test(v("time"))) return { error: "Datum und Uhrzeit prüfen." };
  const sb = await supabaseServer();
  try {
    const mid = await createMissionFromMail(sb, s.companyId, mailId, { property: v("property"), date: v("date"), time: v("time"),
      checkin: /^\d{2}:\d{2}$/.test(v("checkin")) ? v("checkin") : null, staff: v("staff") || null, note: v("note") });
    notifySoon(s.companyId);
    await sb.from("inbound_mails").update({ status: "done", outcome: `✓ Eingeplant: ${v("date")} ${v("time")}`, mission_id: mid, property_id: v("property") }).eq("id", mailId).eq("company_id", s.companyId);
  } catch (e) { return { error: e instanceof Error ? e.message : "Fehler" }; }
  revalidatePath("/firma/eingang"); revalidatePath("/firma");
  return { ok: "Einsatz angelegt." };
}

export async function moveFromMail(mailId: string, missionId: string, _: EState, fd: FormData): Promise<EState> {
  const s = await requireSession(["owner", "admin"]);
  const date = String(fd.get("date") ?? ""), time = String(fd.get("time") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return { error: "Datum und Uhrzeit prüfen." };
  const sb = await supabaseServer();
  const { data } = await sb.from("missions").update({ scheduled_date: date, scheduled_time: time }).eq("id", missionId).eq("company_id", s.companyId).eq("status", "planned").select("id");
  if (!data?.length) return { error: "Einsatz läuft schon oder existiert nicht mehr." };
  await sb.from("inbound_mails").update({ status: "done", outcome: `✓ Verschoben auf ${date} ${time}`, mission_id: missionId }).eq("id", mailId);
  revalidatePath("/firma/eingang"); revalidatePath("/firma");
  return { ok: "Verschoben." };
}

export async function cancelFromMail(mailId: string, missionId: string) {
  const s = await requireSession(["owner", "admin"]);
  const sb = await supabaseServer();
  await sb.from("missions").update({ status: "cancelled" }).eq("id", missionId).eq("company_id", s.companyId).eq("status", "planned");
  await sb.from("inbound_mails").update({ status: "done", outcome: "✓ Einsatz storniert", mission_id: missionId }).eq("id", mailId);
  revalidatePath("/firma/eingang"); revalidatePath("/firma");
}

export async function dismissMail(mailId: string) {
  const s = await requireSession(["owner", "admin"]);
  const sb = await supabaseServer();
  await sb.from("inbound_mails").update({ status: "ignored", outcome: "Verworfen" }).eq("id", mailId).eq("company_id", s.companyId);
  revalidatePath("/firma/eingang");
}

export async function reanalyzeMail(mailId: string) {
  const s = await requireSession(["owner", "admin"]);
  const { supabaseAdmin } = await import("@/lib/supabase/admin");
  const { reanalyzeFailed } = await import("@/lib/mail/poll");
  console.log("[reanalyze] manuell", mailId, "key:", (process.env.ANTHROPIC_API_KEY ?? "").slice(0, 10) || "FEHLT");
  // alle offenen Fehlschläge auf einmal neu auswerten (der geklickte ist dabei)
  const r = await reanalyzeFailed(supabaseAdmin(), s.companyId, undefined, 60);
  console.log("[reanalyze] Ergebnis", JSON.stringify(r));
  revalidatePath("/firma/eingang");
}

export async function saveSenderFilter(id: string, fd: FormData) {
  const s = await requireSession(["owner"]);
  const list = String(fd.get("filter") ?? "").split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter((x) => x.length >= 3).slice(0, 20);
  const sb = await supabaseServer();
  await sb.from("mail_accounts").update({ sender_filter: list }).eq("id", id).eq("company_id", s.companyId);
  revalidatePath("/firma/eingang");
}

/** Ältere Smoobu/Hostaway-Mails nachladen (läuft im Hintergrund, Duplikate werden übersprungen). */
export async function importOlder(id: string, days: number): Promise<EState> {
  const s = await requireSession(["owner"]);
  const admin = supabaseAdmin();
  const { data } = await admin.from("mail_accounts").select(MAIL_COLS).eq("id", id).eq("company_id", s.companyId).maybeSingle();
  if (!data) return { error: "Postfach nicht gefunden." };
  const d = Math.min(Math.max(Math.round(days), 7), 180);
  pollAccount(admin, data as MailAccount, { sinceDays: d })
    .then((r) => console.log("[import]", d, "Tage", JSON.stringify(r))).catch((e) => console.log("[import] Fehler", e));
  return { ok: `Import der letzten ${d} Tage läuft im Hintergrund (je nach Menge einige Minuten). Seite danach neu laden.` };
}
