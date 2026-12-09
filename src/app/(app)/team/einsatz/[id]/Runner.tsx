"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ChecklistRoom } from "@/lib/catalog";
import { startMission, toggleCheck, uploadPhoto, finishMission } from "../../actions";

type Props = {
  id: string; status: string; name: string; address: string; access: string | null; note: string | null; service: string;
  checkin: string | null; startedAt: string | null; endedAt: string | null; checklist: ChecklistRoom[];
  checks: Record<string, boolean[]>; photos: Record<string, string[]>; worker: string;
};
const REFILL = ["Toilettenpapier", "Seife", "Müllbeutel", "Spülmittel", "Kaffee / Tee", "Handtücher", "Bettwäsche"];
const fmt = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? h + ":" : "") + String(m).padStart(h ? 2 : 1, "0") + ":" + String(x).padStart(2, "0"); };

/** Foto im Browser verkleinern (max. 1600 px, JPEG) – spart mobiles Datenvolumen. */
function shrink(file: File): Promise<Blob> {
  return new Promise((res) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const cv = document.createElement("canvas"); cv.width = img.width * k; cv.height = img.height * k;
      cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
      cv.toBlob((b) => { URL.revokeObjectURL(url); res(b ?? file); }, "image/jpeg", 0.8);
    };
    img.onerror = () => res(file);
    img.src = url;
  });
}

export default function Runner(p: Props) {
  const router = useRouter();
  const [status, setStatus] = useState(p.status);
  const [started, setStarted] = useState(p.startedAt ? new Date(p.startedAt).getTime() : null);
  const [checks, setChecks] = useState<Record<string, boolean[]>>(() =>
    Object.fromEntries(p.checklist.map((r) => [r.key, p.checks?.[r.key] ?? r.items.map(() => false)])));
  const [photos, setPhotos] = useState(p.photos);
  const [view, setView] = useState<{ v: "home" | "room" | "notes" | "sign"; room?: string }>({ v: "home" });
  const [now, setNow] = useState(Date.now());
  const [msg, setMsg] = useState("");
  const [busy, startT] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [refill, setRefill] = useState<string[]>([]);
  const [found, setFound] = useState(""); const [remarks, setRemarks] = useState(""); const [handover, setHandover] = useState("");
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => { if (status !== "running") return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [status]);
  useEffect(() => { window.scrollTo(0, 0); }, [view]);
  const toast = (t: string) => { setMsg(t); setTimeout(() => setMsg(""), 2600); };

  const total = p.checklist.reduce((n, r) => n + r.items.length, 0);
  const doneN = Object.values(checks).reduce((n, a) => n + a.filter(Boolean).length, 0);
  const roomDone = (k: string) => checks[k]?.every(Boolean) && (photos[k]?.length ?? 0) > 0;
  const missing = p.checklist.filter((r) => !roomDone(r.key));

  const bar = (title: string, back?: () => void) => (
    <div className="bar">
      {back && <button className="back" aria-label="Zurück" onClick={back}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg></button>}
      <div className="t"><small>{view.v === "home" ? p.address : p.name}</small><h1>{title}</h1></div>
      {started && <span className="timer">{fmt((p.endedAt ? new Date(p.endedAt).getTime() : now) - started)}</span>}
    </div>);

  if (status === "done") return (
    <div className="fixed-run">{bar(p.name)}<main><h2>✓ Erledigt</h2><p className="sub">Danke! Der Bericht ist beim Büro.</p>
      <button className="cta ok" onClick={() => router.push("/team")}>Zu meinen Einsätzen</button></main></div>);

  // ---------- Raum ----------
  if (view.v === "room") {
    const r = p.checklist.find((x) => x.key === view.room)!; const c = checks[r.key];
    const onPhoto = async (f?: File) => {
      if (!f) return; setUploading(true);
      const fd = new FormData(); fd.append("file", new File([await shrink(f)], "photo.jpg", { type: "image/jpeg" }));
      const res = await uploadPhoto(p.id, r.key, fd); setUploading(false);
      if ("error" in res && res.error) return toast(res.error);
      const url = "url" in res ? res.url : undefined; if (url) setPhotos((ph) => ({ ...ph, [r.key]: [...(ph[r.key] ?? []), url] }));
    };
    return (
      <div className="fixed-run">{bar(`${r.icon} ${r.name}`, () => setView({ v: "home" }))}
        <main>
          <div role="group" aria-label={`Aufgaben ${r.name}`}>
            {r.items.map((it, i) => (
              <label className="check" key={i}>
                <input type="checkbox" checked={c[i]} onChange={(e) => {
                  const val = e.target.checked; setChecks((s) => ({ ...s, [r.key]: s[r.key].map((x, j) => (j === i ? val : x)) }));
                  toggleCheck(p.id, r.key, i, val).then((res) => { if ("error" in res && res.error) { toast(res.error); setChecks((s) => ({ ...s, [r.key]: s[r.key].map((x, j) => (j === i ? !val : x)) })); } });
                }} />
                <span className="box"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7" /></svg></span>
                <span className="lbl">{it}</span>
              </label>))}
          </div>
          <div className="photos">
            {(photos[r.key] ?? []).map((u) => <img key={u} src={u} alt={`Foto ${r.name}`} />)}
            <label className="addphoto">{uploading ? "…" : <>＋<br />Foto</>}<input type="file" accept="image/*" capture="environment" disabled={uploading} onChange={(e) => onPhoto(e.target.files?.[0])} /></label>
          </div>
          <p className={`hint ${(photos[r.key]?.length ?? 0) ? "" : "warn"}`}>{(photos[r.key]?.length ?? 0) ? "Foto gespeichert – erscheint im Bericht." : "Mindestens ein Foto vom fertigen Raum aufnehmen."}</p>
        </main>
        <div className="dock"><div className="in"><button className="cta" onClick={() => { if (roomDone(r.key)) toast(`${r.name} erledigt ✨`); setView({ v: "home" }); }}>
          {c.every(Boolean) ? ((photos[r.key]?.length ?? 0) ? "Raum fertig" : "Raum fertig – Foto fehlt noch") : `Zurück (${c.filter((x) => !x).length} offen)`}</button></div></div>
        {msg && <div className="toast show">{msg}</div>}
      </div>);
  }

  // ---------- Notizen ----------
  if (view.v === "notes") return (
    <div className="fixed-run">{bar("Anmerkungen", () => setView({ v: "home" }))}
      <main>
        <label className="f">Nachzufüllendes Material</label>
        <div className="chips">{REFILL.map((x) => <button key={x} className="chip" aria-pressed={refill.includes(x)} onClick={() => setRefill((r) => r.includes(x) ? r.filter((y) => y !== x) : [...r, x])}>{x}</button>)}</div>
        <label className="f" htmlFor="fo">Vergessene Gegenstände</label><input id="fo" type="text" value={found} onChange={(e) => setFound(e.target.value)} placeholder="z. B. Ladekabel im Nachttisch" />
        <label className="f" htmlFor="re">Sonstiges / Schäden</label><textarea id="re" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="z. B. Glühbirne im Flur defekt" />
      </main>
      <div className="dock"><div className="in"><button className="cta" onClick={() => setView({ v: "home" })}>Speichern</button></div></div>
    </div>);

  // ---------- Unterschrift ----------
  if (view.v === "sign") return <Sign worker={p.worker} handover={handover} setHandover={setHandover} back={() => setView({ v: "home" })}
    busy={busy} celebrate={celebrate}
    onFinish={(sig) => startT(async () => {
      const res = await finishMission(p.id, sig, refill, found, remarks, handover);
      if ("error" in res && res.error) return toast(res.error);
      setCelebrate(true); setTimeout(() => { setStatus("done"); router.refresh(); }, 1500);
    })} msg={msg} bar={bar} />;

  // ---------- Übersicht ----------
  return (
    <div className="fixed-run">{bar(p.name, () => router.push("/team"))}
      <main>
        {!started ? <>
          <h2>Bereit?</h2>
          <p className="sub">{p.service} · {total} Aufgaben. Die Zeit startet mit „Reinigung starten“.{p.checkin ? ` Gast-Check-in um ${p.checkin.slice(0, 5)}.` : ""}</p>
          {p.access && <div className="card" style={{ marginTop: 0 }}>🔑 {p.access}</div>}
          {p.note && <div className="card" style={{ marginTop: 0 }}>📝 {p.note}</div>}
        </> : <><h2>{doneN} von {total} erledigt</h2><p className="sub">Pro Raum alle Punkte abhaken und mindestens ein Foto aufnehmen.</p></>}
        <div className="rooms">
          {p.checklist.map((r) => { const c = checks[r.key], n = c.filter(Boolean).length, ph = photos[r.key]?.length ?? 0, ok = roomDone(r.key);
            return <button key={r.key} className={`tile ${ok ? "done" : ""}`} disabled={!started} onClick={() => setView({ v: "room", room: r.key })} aria-label={`${r.name}, ${n} von ${c.length}`}>
              <span className="fill" style={{ height: `${Math.round(n / c.length * 100)}%` }} />
              <span className="ic">{r.icon}</span>
              <span><b>{r.name}</b><span className="meta">{ok ? "✓ fertig" : `${n}/${c.length}`} <span className={`cam ${!ph && n === c.length ? "miss" : ""}`}>📷 {ph}</span></span></span>
            </button>; })}
        </div>
        {started && <button className="linkrow" onClick={() => setView({ v: "notes" })}><span>📝</span><div><b>Anmerkungen &amp; Nachfüllen</b><small>{refill.length ? refill.join(", ") : "Fundsachen, fehlendes Material, Schäden"}</small></div><span aria-hidden="true">›</span></button>}
      </main>
      <div className="dock"><div className="in">
        {!started
          ? <button className="cta" disabled={busy} onClick={() => startT(async () => { const r = await startMission(p.id); if ("error" in r && r.error) return toast(r.error); setStarted(Date.now()); setStatus("running"); toast("Zeiterfassung gestartet"); })}>Reinigung starten</button>
          : <button className="cta" disabled={!!missing.length} onClick={() => setView({ v: "sign" })}>
              {!missing.length ? "Zur Unterschrift" : doneN < total ? `Noch ${total - doneN} Punkte offen` : `Fotos fehlen: ${missing.map((r) => r.name).join(", ")}`}</button>}
      </div></div>
      {msg && <div className="toast show">{msg}</div>}
    </div>);
}

function Sign({ worker, handover, setHandover, back, onFinish, busy, celebrate, msg, bar }: {
  worker: string; handover: string; setHandover: (s: string) => void; back: () => void; onFinish: (sig: string) => void;
  busy: boolean; celebrate: boolean; msg: string; bar: (t: string, b?: () => void) => React.ReactNode }) {
  const cv = useRef<HTMLCanvasElement>(null); const [has, setHas] = useState(false);
  useEffect(() => {
    const c = cv.current!, ctx = c.getContext("2d")!, dpr = window.devicePixelRatio || 1, r = c.getBoundingClientRect();
    c.width = r.width * dpr; c.height = r.height * dpr; ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#0f1a2e";
    let drawing = false;
    const pt = (e: PointerEvent) => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] as const; };
    c.onpointerdown = (e) => { drawing = true; c.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.moveTo(...pt(e)); };
    c.onpointermove = (e) => { if (!drawing) return; ctx.lineTo(...pt(e)); ctx.stroke(); setHas(true); };
    c.onpointerup = c.onpointercancel = () => { drawing = false; };
  }, []);
  const clear = () => { const c = cv.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); setHas(false); };
  const done = () => {
    const c = cv.current!, out = document.createElement("canvas"); out.width = c.width; out.height = c.height;
    const o = out.getContext("2d")!; o.fillStyle = "#fff"; o.fillRect(0, 0, out.width, out.height); o.drawImage(c, 0, 0);
    onFinish(out.toDataURL("image/png"));
  };
  return (
    <div className="fixed-run">{bar("Abschluss", back)}
      <main>
        <h2>Unterschrift</h2>
        <p className="sub">{worker} bestätigt, dass alle Punkte erledigt sind.</p>
        <div className="sig"><canvas ref={cv} aria-label="Unterschriftsfeld" /><div className="ph">Unterschrift Reinigungskraft</div></div>
        <button className="ghost" onClick={clear}>Löschen</button>
        <label className="f" htmlFor="ho">Schlüsselübergabe</label>
        <input id="ho" type="text" value={handover} onChange={(e) => setHandover(e.target.value)} placeholder="z. B. Schlüsselbox, Code …" />
      </main>
      <div className="dock"><div className="in"><button className="cta ok" disabled={!has || busy} onClick={done}>{busy ? "Speichere …" : "Reinigung abschließen"}</button></div></div>
      {msg && <div className="toast show">{msg}</div>}
      <div className={`celebrate ${celebrate ? "show" : ""}`} role="status"><div className="cbox">
        <svg viewBox="0 0 80 80" width="96" height="96" aria-hidden="true"><circle cx="40" cy="40" r="34" /><path d="M24 41l11 11 22-24" /></svg><b>Blitzblank!</b></div></div>
    </div>);
}
