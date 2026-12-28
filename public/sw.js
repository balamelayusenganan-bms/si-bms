/* SI-BMS PWA v2.1.10. No API, authenticated data, forms or app shell caching. */
const CACHE = "si-bms-offline-v2.1.10";
const ASSETS = ["/offline.html", "/icons/bms-192.png"];
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(path => new Request(path, { cache: "reload", credentials: "omit" })));
    // Offline assets only, never cached application JS/HTML. Activation is
    // safe without forcing any old window to reload or losing a form.
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("si-bms-offline-") && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  // Only protect same-origin app navigation; API, external requests and POST
  // are never handled or written to Cache Storage.
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request, { cache: "no-store" }).catch(async () => {
      return (await caches.open(CACHE)).match("/offline.html").then(res => res || new Response("SI-BMS memerlukan internet.", { status: 503, headers: {"Content-Type":"text/plain; charset=utf-8"} }));
    }));
  } else if (ASSETS.includes(url.pathname) && !url.search) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname)).then(hit => hit || fetch(request)));
  }
});
