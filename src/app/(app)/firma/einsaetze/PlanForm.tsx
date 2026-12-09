"use client";
import { useActionState } from "react";
import { planMission, type MState } from "./actions";

export default function PlanForm({ propertyId, staff, airbnb }: { propertyId: string; staff: { id: string; name: string }[]; airbnb: boolean }) {
  const [st, action, pending] = useActionState<MState, FormData>(planMission.bind(null, propertyId), {});
  const tomorrow = new Date(Date.now() + 864e5); const iso = tomorrow.toISOString().slice(0, 10);
  return (
    <form action={action} className="card" key={st.ok ? Date.now() : "f"}>
      <h3>Einsatz planen</h3>
      <div className="grid2">
        <div><label className="f">Datum</label><input type="date" name="date" defaultValue={iso} /></div>
        <div><label className="f">Uhrzeit</label><input type="time" name="time" defaultValue="10:00" /></div>
      </div>
      <label className="f">Reinigungskraft</label>
      {staff.length ? <select name="staff" defaultValue={staff[0].id}>{staff.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        : <p className="hint warn">Noch niemand im Team – zuerst unter „Team“ einladen.</p>}
      {airbnb && <><label className="f">Gast-Check-in <span className="dim">(optional)</span></label><input type="time" name="checkin" defaultValue="" /></>}
      {!airbnb && <input type="hidden" name="checkin" value="" />}
      <label className="f">Hinweis für die Reinigungskraft <span className="dim">(optional)</span></label>
      <input type="text" name="note" placeholder="z. B. 4 Gäste – 4 Handtuch-Sets" />
      {st.error && <p className="lerr">{st.error}</p>}
      {st.ok && <p className="hint">✓ {st.ok}</p>}
      <button className="cta" style={{ marginTop: 14 }} disabled={pending || !staff.length}>{pending ? "Lege an …" : "Einsatz anlegen"}</button>
    </form>
  );
}
