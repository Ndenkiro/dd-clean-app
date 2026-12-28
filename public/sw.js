/* CleanPilot Service Worker: Push-Benachrichtigungen + installierbare App */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "CleanPilot", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "CleanPilot", {
    body: d.body || "", tag: d.tag, renotify: !!d.tag, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png",
    data: { url: d.url || "/team" }, vibrate: [120, 60, 120],
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/team", self.location.origin).href;
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of list) { if (c.url.startsWith(self.location.origin) && "focus" in c) { await c.navigate(url); return c.focus(); } }
    return self.clients.openWindow(url);
  })());
});

// Netzwerk zuerst – die App braucht aktuelle Daten; Fetch-Handler macht sie installierbar
self.addEventListener("fetch", () => {});
