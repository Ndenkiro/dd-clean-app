"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import type { FormState } from "../login/actions";

const Reg = z.object({
  company: z.string().trim().min(2, "Bitte den Firmennamen eingeben."),
  name: z.string().trim().min(2, "Bitte Ihren Namen eingeben."),
  email: z.string().trim().toLowerCase().email("Bitte eine gültige E-Mail-Adresse eingeben."),
  password: z.string().min(8, "Das Passwort braucht mindestens 8 Zeichen."),
  terms: z.literal("on", { message: "Bitte AGB und Datenschutz akzeptieren." }),
});

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  const p = Reg.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signUp({ email: p.data.email, password: p.data.password, options: { data: { name: p.data.name }, emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback` } });
  console.log("[register]", p.data.email, error?.message ?? "ok");
  if (error) return { error: error.message.includes("registered") ? "Für diese E-Mail gibt es schon ein Konto." : `Registrierung fehlgeschlagen (${error.message}).` };
  if (!data.session) return { info: "Fast fertig: Bitte bestätigen Sie Ihre E-Mail-Adresse über den Link, den wir Ihnen geschickt haben. Danach anmelden." };
  const { error: e2 } = await sb.rpc("register_company", { company_name: p.data.company, owner_name: p.data.name });
  console.log("[register]", p.data.email, e2?.message ?? "ok");
  if (e2) return { error: `Firma konnte nicht angelegt werden (${e2.message}).` };
  redirect("/firma");
}

/** Für Konten ohne Firma (z. B. nach E-Mail-Bestätigung). */
export async function createCompany(_: FormState, fd: FormData): Promise<FormState> {
  const company = String(fd.get("company") ?? "").trim(), name = String(fd.get("name") ?? "").trim();
  if (company.length < 2 || name.length < 2) return { error: "Bitte Firmenname und Ihren Namen eingeben." };
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: cid, error } = await sb.rpc("register_company", { company_name: company, owner_name: name });
  console.log("[createCompany]", user?.email, "→", cid, error?.message ?? "ok");
  if (error) return { error: `Firma konnte nicht angelegt werden (${error.message}).` };
  redirect("/firma");
}

/** Registrierung über einen Einladungslink (Mitarbeiter / Admin). */
export async function registerInvite(token: string, _: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: "Das Passwort braucht mindestens 8 Zeichen." };
  if (fd.get("terms") !== "on") return { error: "Bitte AGB und Datenschutz akzeptieren." };
  const sb = await supabaseServer();
  const { data: info } = await sb.rpc("invite_info", { tok: token });
  if (!info || (info as { email: string }).email.toLowerCase() !== email) return { error: "Die Einladung ist ungültig oder schon angenommen." };
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name: (info as { name: string }).name }, emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback` } });
  console.log("[registerInvite]", email, error?.message ?? "ok");
  if (error) return { error: error.message.includes("registered") ? "Für diese E-Mail gibt es schon ein Konto – bitte einfach anmelden."
    : /rate limit/i.test(error.message) ? "Zu viele E-Mails in kurzer Zeit – bitte in einer Stunde erneut versuchen." : `Registrierung fehlgeschlagen (${error.message}).` };
  if (!data.session) return { info: "Fast fertig: Bitte bestätigen Sie Ihre E-Mail über den Link, den wir geschickt haben. Danach anmelden." };
  redirect("/");
}
