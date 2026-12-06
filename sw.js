const CACHE_NAME = "aramky-gold-os-v29-9";
const ASSETS = [
  "./",
  "./index.html",
  "./admin.html",
  "./app.js",
  "./manifest.json",
  "./aramky-i18n.js",
  "./aramky-core.js",
  "./aramky-studio.js",
  "./main.js",
  "./splash-aramky.png",
  "./icon.png"
];

const ASSET_NAMES = new Set(ASSETS.map((p) => p.replace(/^\.\//, "")).filter(Boolean));

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        ASSETS.map((url) =>
          fetch(new Request(url, { cache: "no-store" })).then((res) => {
            if (res && res.ok) return cache.put(url, res);
          })
        )
      );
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
  if (url.pathname.startsWith("/api/") || url.pathname === "/health" || url.pathname === "/healthz") return;

  if (event.request.mode === "navigate") {
    const fallbackTarget = url.pathname.endsWith("/admin.html") ? "./admin.html" : "./index.html";
    event.respondWith(
      fetch(event.request, { cache: "no-store" })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(fallbackTarget, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(event.request).then((cached) => cached || caches.match(fallbackTarget))
        )
    );
    return;
  }

  const baseName = url.pathname.split("/").pop() || "";

  event.respondWith(
    fetch(new Request(event.request, { cache: "no-store" }))
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => {
          if (cached) return cached;
          if (baseName && ASSET_NAMES.has(baseName)) {
            return caches.match(`./${baseName}`);
          }
          if (url.pathname.endsWith("/splash-aramky.png")) {
            return caches.match("./splash-aramky.png").then((sp) => sp || caches.match("./icon.png"));
          }
          if (url.pathname.endsWith("/icon.png")) {
            return caches.match("./icon.png");
          }
          return undefined;
        })
      )
  );
});
