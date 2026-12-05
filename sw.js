const CACHE_NAME = "aramky-gold-os-v29-8";
const ASSETS = [
  "./",
  "./index.html",
  "./admin.html",
  "./manifest.json",
  "./aramky-i18n.js",
  "./aramky-core.js",
  "./aramky-studio.js",
  "./main.js",
  "./splash-aramky.png",
  "./icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const url of ASSETS) {
        try {
          const req = new Request(url, { cache: "no-store" });
          const res = await fetch(req);
          if (res && res.ok) {
            await cache.put(url, res);
          }
        } catch (_) {
          // تجاهل أصل غير متاح مؤقتاً أثناء التثبيت دون إفشال بقية الأصول
        }
      }
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("message", (event) => {
  if (!event || !event.data) return;
  if (event.data.type === "SKIP_WAITING" || event.data.type === "ARAMKY_SW_SKIP_WAITING") {
    self.skipWaiting();
  } else if (event.data.type === "ARAMKY_SW_CLEAR_CACHE") {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    );
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim()).then(() => {
      return self.clients.matchAll({ type: "window" }).then((clients) => {
        clients.forEach((client) => client.postMessage({ type: "ARAMKY_SW_UPDATED", version: CACHE_NAME }));
      });
    })
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (event.request.mode === "navigate") {
    const fallbackTarget = url.pathname.endsWith("/admin.html") ? "./admin.html" : "./index.html";
    event.respondWith(
      fetch(event.request, { cache: "no-store" })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(fallbackTarget, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(event.request).then((cached) => cached || caches.match(fallbackTarget))
        )
    );
    return;
  }

  event.respondWith(
    fetch(new Request(event.request, { cache: "no-store" }))
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match("./icon.png")))
  );
});
