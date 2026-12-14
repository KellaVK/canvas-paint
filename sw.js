// Minimal, safe SW: cache only same-origin shell; NEVER intercept CDNs
const CACHE = "paint-app-v4";
const SHELL = ["index.html", "manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const path of SHELL) {
      try {
        const url = new URL(path, self.registration.scope).toString();
        const resp = await fetch(url, { cache: "no-cache" });
        if (resp.ok) await cache.put(url, resp.clone());
      } catch {}
    }
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => (k === CACHE ? null : caches.delete(k))));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const sameOrigin = url.origin === self.location.origin;

  if (!sameOrigin) {
    return;
  }

  // Same-origin GET: network-first for HTML so updates appear right away, fallback to cache offline
  if (event.request.method === "GET") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const resp = await fetch(event.request);
        if (resp.ok) cache.put(event.request, resp.clone());
        return resp;
      } catch {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        throw new Error("Offline and not cached");
      }
    })());
  }
});
