"use client";
import { useActionState, useMemo, useState } from "react";
import { PROPERTY_TYPES, SERVICES, ROOMS, ROOM_ORDER, buildChecklist, taskCount, itemsFor,
  type PropertyType, type Service, type RoomCounts } from "@/lib/catalog";
import { saveProperty, type PropState } from "./actions";

export type PropertyInit = {
  id: string | null; name: string; address: string; clientName: string; clientEmail: string;
  type: PropertyType; service: Service; rooms: RoomCounts; priceMode: "flat" | "hourly"; price: number; access: string;
};

export default function PropertyForm({ init }: { init: PropertyInit }) {
  const [state, action, pending] = useActionState<PropState, FormData>(saveProperty.bind(null, init.id), {});
  const [type, setType] = useState<PropertyType>(init.type);
  const [service, setService] = useState<Service>(init.service);
  const [rooms, setRooms] = useState<RoomCounts>(init.rooms);
  const [priceMode, setPriceMode] = useState(init.priceMode);
  const [name, setName] = useState(init.name);
  const list = useMemo(() => buildChecklist(rooms, service), [rooms, service]);
  const set = (k: keyof RoomCounts, n: number) => setRooms({ ...rooms, [k]: Math.max(0, Math.min(ROOMS[k].max, n)) });

  return (
    <form action={action}>
      <main className="narrow">
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="service" value={service} />
        <input type="hidden" name="priceMode" value={priceMode} />
        <input type="hidden" name="rooms" value={JSON.stringify(rooms)} />

        <label className="f">Art des Objekts</label>
        <div className="types">
          {(Object.keys(PROPERTY_TYPES) as PropertyType[]).map((k) => (
            <button type="button" key={k} className="type" aria-pressed={type === k}
              onClick={() => { setType(k); setRooms({ ...PROPERTY_TYPES[k].preset }); }}>
              <span className="ic">{PROPERTY_TYPES[k].icon}</span><b>{PROPERTY_TYPES[k].name}</b><small>{PROPERTY_TYPES[k].desc}</small>
            </button>))}
        </div>

        <label className="f">Leistung</label>
        <div className="svcs">
          {(Object.keys(SERVICES) as Service[]).map((k) => (
            <button type="button" key={k} className="svc" aria-pressed={service === k} onClick={() => setService(k)}>
              <span className="dot" /><span><b>{SERVICES[k].name}</b><small>{SERVICES[k].desc}</small></span>
            </button>))}
        </div>

        <label className="f" htmlFor="nm">Name des Objekts</label>
        <input type="text" id="nm" name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Altstadt-Loft" />
        <label className="f" htmlFor="ad">Adresse</label>
        <input type="text" id="ad" name="address" defaultValue={init.address} placeholder="Straße, PLZ Ort" />
        <div className="grid2">
          <div><label className="f" htmlFor="cl">Kunde</label><input type="text" id="cl" name="clientName" defaultValue={init.clientName} /></div>
          <div><label className="f" htmlFor="em">E-Mail für Berichte</label><input type="email" id="em" name="clientEmail" defaultValue={init.clientEmail} /></div>
        </div>

        <label className="f">Preis für den Kunden</label>
        <div className="grid2">
          <button type="button" className="svc" aria-pressed={priceMode === "flat"} onClick={() => setPriceMode("flat")}><span className="dot" /><span><b>Pauschal</b><small>pro Einsatz</small></span></button>
          <button type="button" className="svc" aria-pressed={priceMode === "hourly"} onClick={() => setPriceMode("hourly")}><span className="dot" /><span><b>Stundensatz</b><small>× gemessene Zeit</small></span></button>
        </div>
        <div className="eurin" style={{ marginTop: 10 }}>
          <input type="number" name="price" min={0} step={0.5} defaultValue={init.price} aria-label="Preis" />
          <span>{priceMode === "hourly" ? "€ / Std." : "€ / Einsatz"}</span>
        </div>

        <label className="f">Räume</label>
        <div className="card" style={{ marginTop: 0, padding: "4px 14px" }}>
          {ROOM_ORDER.map((k) => { const c = ROOMS[k], n = rooms[k] ?? 0, it = itemsFor(k, service).length;
            return (
              <div className="step" key={k}>
                <span className="ic">{c.icon}</span>
                <span className="nm"><b>{c.name}</b><small>{it ? `${it} Aufgaben je Raum` : "bei dieser Leistung keine Aufgaben"}</small></span>
                {c.toggle
                  ? <button type="button" className="sbtn tog" aria-pressed={n > 0} onClick={() => set(k, n ? 0 : 1)}>{n ? "Ja" : "Nein"}</button>
                  : <>
                      <button type="button" className="sbtn" aria-label={`${c.name} weniger`} disabled={n <= 0} onClick={() => set(k, n - 1)}>−</button>
                      <span className="cnt" aria-live="polite">{n}</span>
                      <button type="button" className="sbtn" aria-label={`${c.name} mehr`} disabled={n >= c.max} onClick={() => set(k, n + 1)}>＋</button>
                    </>}
              </div>); })}
        </div>

        <label className="f" htmlFor="ac">Zugang &amp; Hinweise für das Team</label>
        <textarea id="ac" name="access" defaultValue={init.access} placeholder="z. B. Schlüsselbox Code …, Haustier im Haus" />

        <div className="preview">
          <b>{list.length} Räume · {taskCount(list)} Aufgaben</b>
          <p>Diese Checkliste bekommt die Reinigungskraft automatisch ({SERVICES[service].name}).</p>
          <div className="rl">{list.length ? list.map((r) => <span key={r.key}>{r.icon} {r.name}</span>) : <span>Noch keine Räume</span>}</div>
        </div>
        {init.id && <p className="hint">Bereits geplante Einsätze behalten ihre bisherige Checkliste.</p>}
        <p className="lerr" role="alert">{state.error}</p>
      </main>
      <div className="dock"><div className="in">
        <button className="cta" type="submit" disabled={pending || !name.trim() || !list.length}>
          {pending ? "Speichern …" : !name.trim() ? "Name eingeben" : !list.length ? "Mindestens einen Raum wählen" : "Objekt speichern"}
        </button>
      </div></div>
    </form>
  );
}
