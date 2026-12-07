"use client";
import { useState, useTransition } from "react";
import { archiveProperty } from "../actions";

export default function DeleteProperty({ id, name, planned }: { id: string; name: string; planned: number }) {
  const [ask, setAsk] = useState(false);
  const [pending, start] = useTransition();
  return (<>
    <button type="button" className="btn2 danger" onClick={() => setAsk(true)}>🗑 Löschen</button>
    {ask && (
      <div className="card delbox" style={{ gridColumn: "1 / -1" }}>
        <b>„{name}“ wirklich löschen?</b>
        <p className="hint">{planned ? `${planned} geplante Einsätze werden storniert. ` : ""}Erledigte Einsätze, Berichte und Rechnungen bleiben erhalten.</p>
        <div className="mact">
          <button type="button" className="cta" style={{ background: "#c0392b" }} disabled={pending} onClick={() => start(() => archiveProperty(id))}>
            {pending ? "Löschen …" : "Endgültig löschen"}</button>
          <button type="button" className="ghost" onClick={() => setAsk(false)}>Abbrechen</button>
        </div>
      </div>)}
  </>);
}
