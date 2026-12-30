const CACHE_NAME = "enkimor-gold-os-v292";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  // Only handle same-origin requests so iOS Safari never hangs on CDNs or Supabase
  if (url.origin !== self.location.origin) return;

  const isAsset = req.mode === "navigate" || req.destination === "document" ||
    url.pathname.endsWith(".html") || url.pathname.endsWith(".js") || url.pathname.endsWith(".css");

  if (!isAsset) return;

  event.respondWith(
    fetch(req, { cache: "reload" })
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match("./index.html")))
  );
});
