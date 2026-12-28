import nodemailer from "nodemailer";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decrypt } from "../crypto";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const eur = (n: number) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const de = (d: string) => new Date(d.length === 10 ? d + "T12:00" : d).toLocaleDateString("de-DE");
const base = () => (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");

/** SMTP aus dem Firmen-Postfach (Eingang): imap.x → smtp.x, Port 465. */
async function transport(admin: SupabaseClient, companyId: string) {
  const { data: acc } = await admin.from("mail_accounts").select("host,username,password_enc,smtp_host,smtp_port")
    .eq("company_id", companyId).eq("active", true).order("created_at").limit(1).maybeSingle();
  if (!acc) throw new Error("Kein E-Mail-Postfach verbunden (Eingang → Postfach verbinden).");
  const host = acc.smtp_host || String(acc.host).replace(/^imap\./i, "smtp.");
  const port = acc.smtp_port || 465;
  return { from: acc.username as string, t: nodemailer.createTransport({ host, port, secure: port === 465,
    auth: { user: acc.username, pass: decrypt(acc.password_enc) }, connectionTimeout: 20000 }) };
}

function layout(company: { name: string; brand_color?: string | null }, title: string, body: string, cta?: { href: string; label: string }) {
  const c = company.brand_color || "#1a8fd6";
  return `<!doctype html><html><body style="margin:0;background:#f3f6fa;font-family:Arial,sans-serif;color:#13202e">
<div style="max-width:560px;margin:0 auto;padding:24px"><div style="background:#fff;border-radius:12px;padding:24px">
<p style="margin:0 0 4px;color:${esc(c)};font-weight:bold">${esc(company.name)}</p><h2 style="margin:0 0 16px">${esc(title)}</h2>${body}
${cta ? `<p style="margin:24px 0"><a href="${esc(cta.href)}" style="background:${esc(c)};color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">${esc(cta.label)}</a></p>` : ""}
</div><p style="color:#8a97a6;font-size:12px;text-align:center">Diese E-Mail wurde automatisch von ${esc(company.name)} gesendet · CleanPilot by D&amp;D Clean</p></div></body></html>`;
}

export async function sendReport(admin: SupabaseClient, missionId: string, force = false) {
  const { data: m } = await admin.from("missions").select("id,company_id,status,status_token,ended_at,report_sent_at,service,properties(name,clients(name,email))").eq("id", missionId).single();
  if (!m || m.status !== "done" || (m.report_sent_at && !force)) return { skipped: true };
  const p = m.properties as unknown as { name: string; clients: { name: string; email: string | null } | null };
  if (!p?.clients?.email) return { error: "Kunde ohne E-Mail." };
  const { data: co } = await admin.from("companies").select("name,brand_color,email,auto_send_reports").eq("id", m.company_id).single();
  if (!co || (!force && !co.auto_send_reports)) return { skipped: true };
  const { t, from } = await transport(admin, m.company_id);
  const link = `${base()}/status/${m.status_token}`;
  await t.sendMail({ from: `"${co.name}" <${from}>`, to: p.clients.email, replyTo: co.email || undefined,
    subject: `Reinigung abgeschlossen: ${p.name}`,
    html: layout(co, `Reinigung abgeschlossen ✓`, `<p>Guten Tag ${esc(p.clients.name)},</p><p>die Reinigung von <b>${esc(p.name)}</b> wurde am ${esc(de(m.ended_at))} abgeschlossen. Im Bericht finden Sie die erledigten Aufgaben, Fotos und Hinweise.</p>`, { href: link, label: "Bericht ansehen" }),
    text: `Die Reinigung von ${p.name} ist abgeschlossen. Bericht: ${link}` });
  await admin.from("missions").update({ report_sent_at: new Date().toISOString() }).eq("id", m.id);
  return { ok: true };
}

export async function sendInvoice(admin: SupabaseClient, docId: string, force = false) {
  const { data: d } = await admin.from("documents").select("id,company_id,kind,number,gross,period_from,period_to,share_token,sent_at,company_snapshot,clients(name,email)").eq("id", docId).single();
  if (!d || !["invoice", "cancellation"].includes(d.kind) || (d.sent_at && !force)) return { skipped: true };
  const cl = d.clients as unknown as { name: string; email: string | null } | null;
  if (!cl?.email) return { error: "Kunde ohne E-Mail." };
  const { data: co } = await admin.from("companies").select("name,brand_color,email,auto_send_invoices").eq("id", d.company_id).single();
  if (!co || (!force && !co.auto_send_invoices)) return { skipped: true };
  const snap = (d.company_snapshot ?? {}) as { iban?: string; payment_days?: number };
  const storno = d.kind === "cancellation";
  try {
    const { t, from } = await transport(admin, d.company_id);
    const link = `${base()}/rechnung/${d.share_token}`;
    const pay = !storno ? `<p>Bitte überweisen Sie den Betrag ${(snap.payment_days ?? 14) === 0 ? "sofort" : `innerhalb von ${snap.payment_days ?? 14} Tagen`}${snap.iban ? ` auf IBAN <b>${esc(snap.iban)}</b>` : ""} mit dem Verwendungszweck <b>${esc(d.number)}</b>.</p>` : "";
    await t.sendMail({ from: `"${co.name}" <${from}>`, to: cl.email, replyTo: co.email || undefined,
      subject: `${storno ? "Stornorechnung" : "Rechnung"} ${d.number} – ${co.name}`,
      html: layout(co, `${storno ? "Stornorechnung" : "Rechnung"} ${d.number}`, `<p>Guten Tag ${esc(cl.name)},</p><p>anbei ${storno ? "die Stornorechnung" : "unsere Rechnung"} für den Zeitraum ${esc(de(d.period_from))} – ${esc(de(d.period_to))}.</p><p style="font-size:20px"><b>${esc(eur(Number(d.gross)))}</b></p>${pay}<p>Über den Button können Sie die Rechnung ansehen und als PDF speichern.</p>`, { href: link, label: "Rechnung öffnen / PDF" }),
      text: `Rechnung ${d.number}: ${eur(Number(d.gross))}. Ansehen: ${link}` });
    await admin.from("documents").update({ sent_at: new Date().toISOString(), send_error: null }).eq("id", d.id);
    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await admin.from("documents").update({ send_error: msg.slice(0, 300) }).eq("id", d.id);
    return { error: msg };
  }
}
