"use client";
import { useState, useTransition } from "react";
import { deleteMission } from "../actions";

export default function DeleteMission({ id, propertyId, billed }: { id: string; propertyId: string; billed: boolean }) {
  const [ask, setAsk] = useState(false); const [err, setErr] = useState(""); const [pending, start] = useTransition();
  if (billed) return <p className="hint">Dieser Einsatz ist abgerechnet und kann nicht gelöscht werden (zuerst Rechnung stornieren).</p>;
  return (<>
    <button type="button" className="btn2 danger" onClick={() => setAsk(true)}>🗑 Einsatz löschen</button>
    {ask && <div className="card delbox">
      <b>Einsatz endgültig löschen?</b>
      <p className="hint">Checkliste, Fotos und Unterschrift werden ebenfalls gelöscht. Das kann nicht rückgängig gemacht werden.</p>
      {err && <p className="lerr">{err}</p>}
      <div className="mact">
        <button type="button" className="cta" style={{ background: "#c0392b" }} disabled={pending}
          onClick={() => start(async () => { const r = await deleteMission(id, propertyId); if (r?.error) setErr(r.error); })}>{pending ? "Lösche …" : "Endgültig löschen"}</button>
        <button type="button" className="ghost" onClick={() => setAsk(false)}>Abbrechen</button>
      </div></div>}
  </>);
}
