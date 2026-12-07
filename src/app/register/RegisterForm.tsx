"use client";
import { useActionState } from "react";
import Link from "next/link";
import { register, createCompany } from "./actions";
import type { FormState } from "../login/actions";

export default function RegisterForm({ companyOnly }: { companyOnly: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(companyOnly ? createCompany : register, {});
  return (
    <form className={`lcard wipein ${state.error ? "shake" : ""}`} action={action} key={state.error} noValidate>
      <span className="squeegee" aria-hidden="true" />
      <h2>{companyOnly ? "Firma anlegen" : "Firma registrieren"}</h2>
      <p className="sub" style={{ marginBottom: 6 }}>{companyOnly ? "Ihr Konto ist bestätigt – jetzt noch die Firma." : "14 Tage kostenlos testen."}</p>
      <label className="f" htmlFor="rc">Name der Reinigungsfirma</label>
      <input type="text" id="rc" name="company" autoComplete="organization" />
      <label className="f" htmlFor="rn">Ihr Name</label>
      <input type="text" id="rn" name="name" autoComplete="name" />
      {!companyOnly && <>
        <label className="f" htmlFor="re">E-Mail</label>
        <input type="email" id="re" name="email" autoComplete="email" />
        <label className="f" htmlFor="rp">Passwort <span className="dim">(mind. 8 Zeichen)</span></label>
        <input type="password" id="rp" name="password" autoComplete="new-password" />
        <label className="rem" style={{ marginTop: 14 }}><input type="checkbox" name="terms" /> Ich akzeptiere AGB und Datenschutzerklärung</label>
      </>}
      <p className="lerr" role="alert">{state.error}</p>
      {state.info && <p className="hint">{state.info}</p>}
      <button className="cta" type="submit" disabled={pending}>{pending ? "Wird angelegt …" : companyOnly ? "Firma anlegen" : "Konto anlegen"}</button>
      {!companyOnly && <p className="lalt">Schon registriert? <Link className="ghost" href="/login">Anmelden</Link></p>}
    </form>
  );
}
