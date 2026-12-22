// Opens the app with no signal, and shows rest-timer alerts.
const CACHE = "pb-v1";

async function cacheShell() {
  const cache = await caches.open(CACHE);
  const res = await fetch("/", { cache: "no-store" });
  if (!res.ok) return;
  const html = await res.clone().text();
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1]);
  await cache.addAll(assets.filter(Boolean));
  await cache.put("/", res);
  const keep = new Set(assets);
  for (const req of await cache.keys()) {
    const path = new URL(req.url).pathname;
    if (path.startsWith("/assets/") && !keep.has(path)) await cache.delete(req);
  }
}

self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(cacheShell().catch(() => {})); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (e.request.mode === "navigate") {
    // Newest version when there's signal, saved copy when there isn't.
    const network = fetch(e.request).then(res => { if (res.ok) e.waitUntil(cacheShell().catch(() => {})); return res; });
    const slow = new Promise((_, no) => setTimeout(() => no(new Error("slow")), 4000));
    e.respondWith(Promise.race([network, slow]).catch(async () => (await caches.match("/", { ignoreVary: true })) || network));
  } else if (url.pathname.startsWith("/assets/")) {
    e.respondWith(caches.match(e.request, { ignoreVary: true }).then(hit => hit || fetch(e.request)));
  }
});

self.addEventListener("push", e => {
  let d = {};
  try { d = e.data.json(); } catch { /* show the default */ }
  e.waitUntil(self.registration.showNotification(d.title || "Rest over", {
    body: d.body || "Time for your next set.", icon: "/icon-192.png", tag: "rest-timer", renotify: true, vibrate: [200, 100, 200],
  }));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true })
    .then(list => (list[0] ? list[0].focus() : self.clients.openWindow("/"))));
});
