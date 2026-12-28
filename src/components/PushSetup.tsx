"use client";
import { useEffect, useState } from "react";

const b64 = (s: string) => { const p = "=".repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };

type St = "loading" | "unsupported" | "ios-install" | "off" | "on" | "denied" | "noconfig";

/** Benachrichtigungen ein-/ausschalten + Hinweis zum Installieren. */
export default function PushSetup({ vapid }: { vapid: string }) {
  const [st, setSt] = useState<St>("loading"); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [installEvt, setInstallEvt] = useState<(Event & { prompt: () => Promise<void> }) | null>(null);
  const standalone = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
  const ios = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setInstallEvt(e as Event & { prompt: () => Promise<void> }); };
    window.addEventListener("beforeinstallprompt", h);
    (async () => {
      if ("serviceWorker" in navigator) await navigator.serviceWorker.register("/sw.js").catch(() => null);
      if (!vapid) return setSt("noconfig");
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setSt(ios && !standalone ? "ios-install" : "unsupported");
      const reg = await navigator.serviceWorker.register("/sw.js");
      if (Notification.permission === "denied") return setSt("denied");
      const sub = await reg.pushManager.getSubscription();
      setSt(sub ? "on" : "off");
    })().catch(() => setSt("unsupported"));
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, [vapid, ios, standalone]);

  async function enable() {
    setBusy(true); setErr("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setSt(perm === "denied" ? "denied" : "off"); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(vapid) });
      const r = await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub) });
      if (!r.ok) throw new Error("save");
      setSt("on");
    } catch { setErr("Aktivieren fehlgeschlagen – bitte erneut versuchen."); } finally { setBusy(false); }
  }
  async function disable() {
    setBusy(true);
    const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
    if (sub) { await fetch("/api/push", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }); await sub.unsubscribe(); }
    setSt("off"); setBusy(false);
  }

  if (st === "loading") return null;
  const android = typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
  return (
    <div className="card" id="app" style={{ marginBottom: 16 }}>
      {standalone ? <p className="hint" style={{ marginTop: 0 }}>✓ App ist installiert.</p>
        : installEvt ? <button className="btn2" style={{ width: "100%", marginTop: 0, marginBottom: 10 }} onClick={async () => { await installEvt.prompt(); setInstallEvt(null); }}>📲 App auf dem Startbildschirm installieren</button>
        : !ios && <p className="hint" style={{ marginTop: 0 }}>📲 <b>App installieren:</b> {android ? <>in Chrome oben rechts auf <b>⋮</b> tippen → <b>„App installieren“</b> bzw. <b>„Zum Startbildschirm hinzufügen“</b>.</> : <>in Chrome/Edge rechts in der Adressleiste auf das Symbol <b>⊕ „Installieren“</b> klicken – oder am Handy diese Seite öffnen.</>}</p>}
      {st === "noconfig" && <p className="hint" style={{ margin: 0 }}>🔔 Benachrichtigungen sind auf dem Server noch nicht eingerichtet.</p>}
      {!standalone && ios && <p className="hint" style={{ marginTop: 0 }}>📲 <b>iPhone:</b> unten auf <b>Teilen ⬆︎</b> tippen → <b>„Zum Home-Bildschirm“</b>. Danach die App vom Home-Bildschirm öffnen, um Benachrichtigungen zu aktivieren.</p>}
      {st === "off" && <><p style={{ margin: "0 0 8px" }}>🔔 Benachrichtigung bei neuen Einsätzen erhalten?</p><button className="cta" disabled={busy} onClick={enable}>{busy ? "Aktiviere …" : "Benachrichtigungen aktivieren"}</button></>}
      {st === "on" && <div className="row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}><span>🔔 Benachrichtigungen sind an.</span><button className="ghost" disabled={busy} onClick={disable}>Ausschalten</button></div>}
      {st === "denied" && <p className="hint" style={{ margin: 0 }}>🔕 Benachrichtigungen sind im Browser blockiert. Bitte in den Website-Einstellungen für diese Seite erlauben.</p>}
      {st === "unsupported" && !ios && <p className="hint" style={{ margin: 0 }}>Dieser Browser unterstützt keine Benachrichtigungen. Bitte Chrome oder die installierte App nutzen.</p>}
      {err && <p className="lerr">{err}</p>}
    </div>
  );
}
