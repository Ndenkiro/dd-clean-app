import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decrypt } from "../crypto";
import { buildChecklist, type RoomCounts, type Service } from "../catalog";
import { analyzeMail, type MailAnalysis, type PropRef } from "./ai";

export type MailAccount = { id: string; company_id: string; host: string; port: number; username: string; password_enc: string; sender_filter?: string[] | null;
  folder: string; last_uid: number | null; uid_validity: number | null; auto_plan: boolean };
export const MAIL_COLS = "id,company_id,host,port,username,password_enc,folder,last_uid,uid_validity,auto_plan,sender_filter";

// Nur E-Mails, die nach Reinigung/Buchung aussehen, werden gespeichert und ausgewertet (Datensparsamkeit, KI-Kosten)
const RELEVANT = /reinig|putz|clean|ménage|nettoyage|buchung|booking|reservier|réserv|reservation|check-?out|abreise|auszug|übergabe|termin|storn|cancel|annul|airbnb|smoobu|hostaway|ferienwohnung|gäste|guest|endreinigung|grundreinigung|wohnungsübergabe/i;
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

export async function testLogin(host: string, port: number, user: string, pass: string) {
  const c = new ImapFlow({ host, port, secure: port === 993, auth: { user, pass }, logger: false, socketTimeout: 20000 });
  await c.connect(); const boxes = await c.list(); await c.logout();
  return boxes.map((b) => b.path);
}

export async function propsOf(admin: SupabaseClient, companyId: string): Promise<PropRef[]> {
  const { data } = await admin.from("properties").select("id,name,address,clients(name)").eq("company_id", companyId).is("archived_at", null);
  return (data ?? []).map((p) => ({ id: p.id, name: p.name, address: p.address, client: (p.clients as unknown as { name?: string } | null)?.name ?? null }));
}

/** Einsatz aus einer ausgewerteten E-Mail anlegen (gemeinsam für Auto-Planung und manuelles Übernehmen). */
export async function createMissionFromMail(sb: SupabaseClient, companyId: string, mailId: string,
  v: { property: string; date: string; time: string; checkin: string | null; staff: string | null; note: string }) {
  const { data: prop } = await sb.from("properties").select("id,rooms,service").eq("id", v.property).eq("company_id", companyId).single();
  if (!prop) throw new Error("Objekt nicht gefunden");
  let staff = v.staff;
  if (!staff) {
    const { data: last } = await sb.from("missions").select("staff_user_id").eq("property_id", prop.id).not("staff_user_id", "is", null)
      .order("scheduled_date", { ascending: false }).limit(1).maybeSingle();
    staff = (last?.staff_user_id as string | null) ?? null;
  }
  const checklist = buildChecklist(prop.rooms as RoomCounts, prop.service as Service);
  const { data: m, error } = await sb.from("missions").insert({
    company_id: companyId, property_id: prop.id, staff_user_id: staff, scheduled_date: v.date, scheduled_time: v.time,
    guest_checkin: v.checkin, service: prop.service, checklist, note: v.note || null, source: "mail", source_ref: mailId,
    checks: Object.fromEntries(checklist.map((x) => [x.key, x.items.map(() => false)])),
  }).select("id").single();
  if (error) throw new Error(error.message);
  return m.id as string;
}

async function maybeAutoPlan(admin: SupabaseClient, acc: MailAccount, mailId: string, a: MailAnalysis | null) {
  if (!acc.auto_plan || !a || a.kind !== "new" || !a.property_id || !a.date || a.date < today() || a.confidence < 0.85) return null;
  const { data: dup } = await admin.from("missions").select("id").eq("property_id", a.property_id).eq("scheduled_date", a.date).neq("status", "cancelled").limit(1);
  if (dup?.length) return null;
  const id = await createMissionFromMail(admin, acc.company_id, mailId,
    { property: a.property_id, date: a.date, time: a.time ?? "10:00", checkin: a.guest_checkin, staff: null, note: a.notes });
  await admin.from("inbound_mails").update({ status: "done", outcome: `🤖 Automatisch eingeplant: ${a.date} ${a.time ?? "10:00"}`, mission_id: id }).eq("id", mailId);
  return id;
}

/** Neue E-Mails eines Postfachs abrufen (beim ersten Mal: letzte 7 Tage). */
export async function pollAccount(admin: SupabaseClient, acc: MailAccount, opts?: { sinceDays?: number }) {
  const backfill = !!opts?.sinceDays;
  const c = new ImapFlow({ host: acc.host, port: acc.port, secure: acc.port === 993, auth: { user: acc.username, pass: decrypt(acc.password_enc) },
    logger: false, socketTimeout: 30000 });
  let stored = 0, planned = 0, maxUid = acc.last_uid ?? 0;
  try {
    await c.connect();
    const lock = await c.getMailboxLock(acc.folder || "INBOX");
    try {
      const box = c.mailbox as { uidValidity?: bigint | number } | false;
      const validity = box ? Number(box.uidValidity ?? 0) : 0;
      const fresh = backfill || !acc.last_uid || (acc.uid_validity && validity && acc.uid_validity !== validity);
      const uids = (fresh
        ? await c.search({ since: new Date(Date.now() - (opts?.sinceDays ?? 7) * 864e5) }, { uid: true })
        : await c.search({ uid: `${(acc.last_uid ?? 0) + 1}:*` }, { uid: true })) || [];
      const props = await propsOf(admin, acc.company_id);
      for (const uid of uids.slice(backfill ? -400 : -50)) {
        if (!fresh && uid <= (acc.last_uid ?? 0)) continue;
        maxUid = Math.max(maxUid, uid);
        // Zuerst nur den Absender (Umschlag) lesen – fremde Mails werden gar nicht erst geöffnet
        const filterEnv = (acc.sender_filter ?? []).map((x) => x.toLowerCase()).filter(Boolean);
        if (filterEnv.length) {
          const env = await c.fetchOne(String(uid), { envelope: true }, { uid: true });
          const f0 = env ? env.envelope?.from?.[0] : undefined;
          const who = `${f0?.address ?? ""} ${f0?.name ?? ""}`.toLowerCase();
          if (!filterEnv.some((x) => who.includes(x))) continue;
        }
        const msg = await c.fetchOne(String(uid), { source: true }, { uid: true });
        if (!msg || !msg.source) continue;
        const p = await simpleParser(msg.source);
        const from = p.from?.text ?? "", subject = p.subject ?? "", body = (p.text ?? "").trim();
        const filter = (acc.sender_filter ?? []).map((x) => x.toLowerCase()).filter(Boolean);
        const sender = `${p.from?.value?.[0]?.address ?? ""} ${p.from?.value?.[0]?.name ?? ""} ${from}`.toLowerCase();
        if (filter.length && !filter.some((f) => sender.includes(f))) continue; // nur erlaubte Absender (Standard: Smoobu, Hostaway)
        if (!RELEVANT.test(`${subject}\n${body}`)) continue;
        const messageId = p.messageId ?? `uid-${acc.id}-${uid}`;
        const { data: ex } = await admin.from("inbound_mails").select("id").eq("company_id", acc.company_id).eq("message_id", messageId).maybeSingle();
        if (ex) continue;
        let analysis: MailAnalysis | null = null, aiErr: string | null = null;
        try { analysis = await analyzeMail({ from, subject, body }, props, today()); } catch (e) { aiErr = e instanceof Error ? e.message : String(e); }
        const past = !!analysis && (analysis.date ?? analysis.old_date ?? "9999") < today(); // Abreise schon vorbei
        const { data: row } = await admin.from("inbound_mails").insert({
          company_id: acc.company_id, account_id: acc.id, message_id: messageId, from_address: p.from?.value?.[0]?.address ?? from,
          from_name: p.from?.value?.[0]?.name ?? null, subject, body: body.slice(0, 8000), received_at: (p.date ?? new Date()).toISOString(),
          analysis, property_id: analysis?.property_id ?? null,
          status: analysis?.kind === "ignore" || past ? "ignored" : "new",
          outcome: aiErr ? `KI-Auswertung fehlgeschlagen: ${aiErr.slice(0, 120)}` : past ? "Datum vorbei" : null,
        }).select("id").single();
        if (!row || past) continue;
        stored++;
        if (await closeIfNothingToCancel(admin, row.id, analysis)) continue;
        if (await maybeAutoPlan(admin, acc, row.id, analysis)) planned++;
      }
      if (!backfill || !acc.last_uid) await admin.from("mail_accounts").update({ last_uid: Math.max(maxUid, acc.last_uid ?? 0) || null, uid_validity: validity || null,
        last_poll_at: new Date().toISOString(), last_error: null }).eq("id", acc.id);
    } finally { lock.release(); }
    await c.logout();
    const re = await reanalyzeFailed(admin, acc.company_id);
    return { ok: true, stored, planned, reanalyzed: re.done };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await admin.from("mail_accounts").update({ last_error: msg.slice(0, 300), last_poll_at: new Date().toISOString() }).eq("id", acc.id);
    try { await c.logout(); } catch { /* */ }
    return { ok: false, error: msg };
  }
}

/** Mails, deren KI-Auswertung fehlgeschlagen ist (z. B. ungültiger API-Key), erneut auswerten. */
export async function reanalyzeFailed(admin: SupabaseClient, companyId: string, onlyId?: string, max = 15) {
  let q = admin.from("inbound_mails").select("id,from_address,subject,body").eq("company_id", companyId).eq("status", "new")
    .is("analysis", null).like("outcome", "KI-Auswertung fehlgeschlagen%").order("received_at", { ascending: false }).limit(max);
  if (onlyId) q = q.eq("id", onlyId);
  const { data } = await q;
  if (!data?.length) return { done: 0 };
  const props = await propsOf(admin, companyId);
  let done = 0;
  for (const m of data) {
    let analysis: MailAnalysis | null;
    try { analysis = await analyzeMail({ from: m.from_address ?? "", subject: m.subject ?? "", body: m.body ?? "" }, props, today()); }
    catch (e) { const msg = e instanceof Error ? e.message : String(e); console.log("[reanalyze] Fehler", m.id, msg);
      await admin.from("inbound_mails").update({ outcome: `KI-Auswertung fehlgeschlagen: ${msg.slice(0, 120)}` }).eq("id", m.id);
      return { done, error: msg }; }
    console.log("[reanalyze]", m.id, analysis ? `${analysis.kind} ${analysis.summary}` : "keine Antwort (Key fehlt?)");
    if (!analysis) { await admin.from("inbound_mails").update({ outcome: "KI hat keine Auswertung geliefert – bitte manuell zuordnen." }).eq("id", m.id); continue; }
    await admin.from("inbound_mails").update({ analysis, property_id: analysis.property_id ?? null, outcome: null,
      status: analysis.kind === "ignore" ? "ignored" : "new" }).eq("id", m.id);
    await closeIfNothingToCancel(admin, m.id, analysis);
    done++;
  }
  return { done };
}

/** Absage ohne passenden geplanten Einsatz → nichts zu tun, Mail automatisch erledigen. */
export async function closeIfNothingToCancel(admin: SupabaseClient, mailId: string, a: MailAnalysis | null) {
  if (a?.kind !== "cancel" || !a.property_id) return false;
  const dates = [a.old_date, a.date].filter(Boolean) as string[];
  if (!dates.length) return false;
  const { data } = await admin.from("missions").select("id").eq("property_id", a.property_id).eq("status", "planned").in("scheduled_date", dates).limit(1);
  if (data?.length) return false;
  await admin.from("inbound_mails").update({ status: "done", outcome: "Absage – kein geplanter Einsatz betroffen, nichts zu tun." }).eq("id", mailId);
  return true;
}
