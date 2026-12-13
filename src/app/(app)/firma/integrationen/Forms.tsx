"use client";
import { useActionState, useState, useTransition } from "react";
import { connect, syncNow, type IState } from "./actions";

export function ConnectForm() {
  const [st, action, pending] = useActionState<IState, FormData>(connect, {});
  const [p, setP] = useState<"smoobu" | "hostaway">("smoobu");
  return (
    <form action={action} className="card">
      <h3>Konto verbinden</h3>
      <div className="grid2">
        <button type="button" className="svc" aria-pressed={p === "smoobu"} onClick={() => setP("smoobu")}><span className="dot" /><span><b>Smoobu</b></span></button>
        <button type="button" className="svc" aria-pressed={p === "hostaway"} onClick={() => setP("hostaway")}><span className="dot" /><span><b>Hostaway</b></span></button>
      </div>
      <input type="hidden" name="provider" value={p} />
      <label className="f">Bezeichnung</label><input type="text" name="label" placeholder="z. B. Vermieter Bauer" />
      {p === "hostaway" && <><label className="f">Account ID</label><input type="text" name="accountId" autoComplete="off" /></>}
      <label className="f">API-Key</label><input type="password" name="apiKey" autoComplete="off" />
      {p === "smoobu" && <><label className="f">API-Secret</label><input type="password" name="apiSecret" autoComplete="off" /></>}
      <p className="hint">{p === "smoobu" ? "Der Vermieter findet Key und Secret in Smoobu unter Erweitert → API-Schlüssel." : "Der Vermieter findet Account ID und API-Key in Hostaway unter Settings → Hostaway API."} Die Daten werden verschlüsselt gespeichert und nie wieder angezeigt.</p>
      {st.error && <p className="lerr">{st.error}</p>}{st.ok && <p className="hint">✓ {st.ok}</p>}
      <button className="cta" disabled={pending}>{pending ? "Prüfe Zugang …" : "Verbinden"}</button>
    </form>
  );
}

export function SyncButton({ id }: { id: string }) {
  const [pending, start] = useTransition(); const [msg, setMsg] = useState<IState>({});
  return (<>
    <button type="button" className="btn2" style={{ marginTop: 0, width: "auto", padding: "10px 14px" }} disabled={pending}
      onClick={() => start(async () => setMsg(await syncNow(id)))}>{pending ? "Gleiche ab …" : "⟳ Jetzt abgleichen"}</button>
    {msg.ok && <p className="hint" style={{ width: "100%" }}>✓ {msg.ok}</p>}{msg.error && <p className="lerr" style={{ width: "100%" }}>{msg.error}</p>}
  </>);
}

export function CopyField({ value }: { value: string }) {
  const [ok, setOk] = useState(false);
  return <div className="pw"><input type="text" readOnly value={value} onFocus={(e) => e.target.select()} />
    <button type="button" className="ghost" onClick={() => navigator.clipboard?.writeText(value).then(() => setOk(true))}>{ok ? "Kopiert ✓" : "Kopieren"}</button></div>;
}
