"use client";
import { useActionState } from "react";
import Link from "next/link";
import { registerInvite } from "./actions";
import type { FormState } from "../login/actions";

export default function InviteRegisterForm({ token, company, email, name }: { token: string; company: string; email: string; name: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(registerInvite.bind(null, token), {});
  return (
    <form className={`lcard wipein ${state.error ? "shake" : ""}`} action={action} key={state.error} noValidate>
      <span className="squeegee" aria-hidden="true" />
      <h2>Willkommen, {name.split(" ")[0]}</h2>
      <p className="sub" style={{ marginBottom: 6 }}><b>{company}</b> hat Sie in die App eingeladen. Legen Sie nur noch Ihr Passwort fest.</p>
      <label className="f" htmlFor="ie">E-Mail</label>
      <input type="email" id="ie" name="email" value={email} readOnly />
      <label className="f" htmlFor="ip">Passwort <span className="dim">(mind. 8 Zeichen)</span></label>
      <input type="password" id="ip" name="password" autoComplete="new-password" />
      <label className="rem" style={{ marginTop: 14 }}><input type="checkbox" name="terms" /> Ich akzeptiere AGB und Datenschutzerklärung</label>
      <p className="lerr" role="alert">{state.error}</p>
      {state.info && <p className="hint">{state.info}</p>}
      <button className="cta" type="submit" disabled={pending}>{pending ? "Wird angelegt …" : "Konto anlegen"}</button>
      <p className="lalt">Schon ein Konto mit dieser E-Mail? <Link className="ghost" href="/login">Anmelden</Link></p>
    </form>
  );
}
