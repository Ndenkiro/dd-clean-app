"use client";
import { useActionState, useState } from "react";
import { createSeries, type MState } from "./actions";
import { WEEKDAYS } from "@/lib/series";

export default function SeriesForm({ propertyId, staff }: { propertyId: string; staff: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [st, action, pending] = useActionState<MState, FormData>(createSeries.bind(null, propertyId), {});
  const today = new Date().toISOString().slice(0, 10);
  if (!open) return <button type="button" className="btn2" style={{ width: "100%" }} onClick={() => setOpen(true)}>🔁 Wiederkehrende Reinigung einrichten</button>;
  return (
    <form action={action} className="card" key={st.ok ? "ok" : "f"}>
      <h3>🔁 Wiederkehrende Reinigung</h3>
      <label className="f">Wochentage</label>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {WEEKDAYS.map((w, i) => <label key={w} className="pill grey" style={{ cursor: "pointer" }}><input type="checkbox" name="weekdays" value={i + 1} style={{ width: "auto", marginRight: 4 }} />{w}</label>)}
      </div>
      <div className="grid2">
        <div><label className="f">Uhrzeit</label><input type="time" name="time" defaultValue="09:00" /></div>
        <div><label className="f">Rhythmus</label><select name="interval" defaultValue="1">
          <option value="1">jede Woche</option><option value="2">alle 2 Wochen</option><option value="3">alle 3 Wochen</option><option value="4">alle 4 Wochen</option></select></div>
        <div><label className="f">Ab</label><input type="date" name="start" defaultValue={today} min={today} /></div>
        <div><label className="f">Bis <span className="dim">(optional)</span></label><input type="date" name="end" /></div>
      </div>
      <label className="f">Reinigungskraft</label>
      {staff.length ? <select name="staff" defaultValue={staff[0].id}>{staff.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        : <p className="hint warn">Noch niemand im Team.</p>}
      <label className="f">Hinweis <span className="dim">(optional)</span></label><input type="text" name="note" placeholder="z. B. Schlüssel beim Hausmeister" />
      {st.error && <p className="lerr">{st.error}</p>}{st.ok && <p className="hint">✓ {st.ok}</p>}
      <div className="mact" style={{ marginTop: 12 }}>
        <button className="cta" disabled={pending || !staff.length}>{pending ? "Plane …" : "Serie anlegen"}</button>
        <button type="button" className="ghost" onClick={() => setOpen(false)}>Schließen</button>
      </div>
    </form>
  );
}
