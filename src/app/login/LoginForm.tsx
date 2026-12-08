"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { signIn, resetPassword, type FormState } from "./actions";

export default function LoginForm({ notice }: { notice?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});
  const [rState, rAction] = useActionState<FormState, FormData>(resetPassword, {});
  const [show, setShow] = useState(false);
  const err = state.error || rState.error;
  return (
    <form className={`lcard wipein ${err ? "shake" : ""}`} action={action} key={err} noValidate>
      <span className="squeegee" aria-hidden="true" />
      <h2>Anmelden</h2>
      <p className="sub" style={{ marginBottom: 6 }}>Für Inhaber, Team und Kunden – ein Zugang.</p>
      <label className="f" htmlFor="le">E-Mail</label>
      <input type="email" id="le" name="email" autoComplete="username" placeholder="name@firma.de" required />
      <label className="f" htmlFor="lp">Passwort</label>
      <div className="pw">
        <input type={show ? "text" : "password"} id="lp" name="password" autoComplete="current-password" placeholder="••••••••" />
        <button type="button" className="ghost" onClick={() => setShow(!show)} aria-label={show ? "Passwort verbergen" : "Passwort anzeigen"}>{show ? "Verbergen" : "Zeigen"}</button>
      </div>
      <div className="lrow">
        <span />
        <button type="submit" formAction={rAction} formNoValidate className="ghost">Passwort vergessen?</button>
      </div>
      {notice && !err && <p className="hint">{notice}</p>}
      <p className="lerr" role="alert">{err}</p>
      {rState.info && <p className="hint">{rState.info}</p>}
      <button className="cta" type="submit" disabled={pending}>{pending ? "Anmelden …" : "Anmelden"}</button>
      <p className="lalt">Neu bei D&amp;D Clean? <Link className="ghost" href="/register">Firma registrieren</Link></p>
    </form>
  );
}
