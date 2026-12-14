// Tahmin Masası — çevrimdışı yedek. Strateji: önce ağ (veri her gün değişir), ağ yoksa son kaydedilen kopya.
// Yalnız kendi alan adımızdaki GET istekleri; iddaa canlı bülteni gibi dış istekler hiç önbelleğe alınmaz.
const CACHE = "tahmin-v1";
const SHELL = ["/", "/index.html", "/manifest.webmanifest", "/ikon/ikon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match("/index.html"))));
});

// Kupon Ligi bildirimleri (14 Ara 2026): sunucu şifreli Web Push gönderir; {title, body, url}
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "Kupon Ligi", {
    body: d.body || "", icon: "/ikon/ikon-192.png", badge: "/ikon/favicon-64.png",
    tag: d.tag || undefined, data: { url: d.url || "/oyun/kuponligi/" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/oyun/kuponligi/", location.origin).href;
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    const w = ws.find(w => w.url.split("#")[0] === url.split("#")[0]);
    if (w) return w.focus().then(w => w.navigate ? w.navigate(url) : w);
    return clients.openWindow(url);
  }));
});
