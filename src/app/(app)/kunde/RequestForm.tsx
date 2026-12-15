"use client";
import { useActionState } from "react";
import { requestCleaning, type KState } from "./actions";

export default function RequestForm({ props }: { props: { id: string; name: string }[] }) {
  const [st, action, pending] = useActionState<KState, FormData>(requestCleaning, {});
  const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  if (!props.length) return null;
  return (
    <form action={action} className="card" key={st.ok ? "sent" + Date.now() : "f"}>
      <h3>Reinigung anfragen</h3>
      <label className="f">Objekt</label>
      <select name="property" defaultValue={props[0].id}>{props.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <div className="grid2">
        <div><label className="f">Datum</label><input type="date" name="date" min={tomorrow} defaultValue={tomorrow} /></div>
        <div><label className="f">Uhrzeit</label><input type="time" name="time" defaultValue="10:00" /></div>
      </div>
      <label className="f">Gast-Check-in <span className="dim">(optional)</span></label><input type="time" name="checkin" />
      <label className="f">Nachricht <span className="dim">(optional)</span></label><textarea name="note" placeholder="z. B. Bitte auch den Balkon gründlich reinigen." />
      {st.error && <p className="lerr">{st.error}</p>}{st.ok && <p className="hint">✓ {st.ok}</p>}
      <button className="cta" style={{ marginTop: 12 }} disabled={pending}>{pending ? "Sende …" : "Anfrage senden"}</button>
    </form>
  );
}
