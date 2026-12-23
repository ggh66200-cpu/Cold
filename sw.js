const CACHE_NAME = "aramky-gold-os-v192";
const ASSETS = [
  "./",
  "/index.html",
  "/admin.html",
  "/app.js",
  "/app.js?v=192",
  "/aramky-core.js?v=192",
  "/manifest.json",
  "/aramky-i18n.js",
  "/aramky-i18n.js?v=192",
  "/aramky-core.js",
  "/aramky-studio.js",
  "/splash-aramky.png",
  "/diamond-hero.jpg",
  "/icon.png"
];

const ASSET_NAMES = new Set(ASSETS.map((p) => p.replace(/^\.\//, "")).filter(Boolean));
const ALLOWED_CDN_HOSTS = new Set(["cdn.tailwindcss.com", "cdnjs.cloudflare.com", "fonts.googleapis.com", "fonts.gstatic.com"]);

function fetchWithTimeout(request, ms = 2500) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    fetch(request, { cache: "no-store" }).then((res) => {
      clearTimeout(timer);
      resolve(res);
    }).catch((err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        ASSETS.map((url) =>
          fetch(new Request(url, { cache: "no-store" })).then((res) => {
            if (res && res.ok) return cache.put(url, res);
          })
        )
      )
    ).then(() => self.skipWaiting())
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
    ).then(() => self.clients.claim()).then(() =>
      self.clients.matchAll({ type: "window" }).then((clients) => {
        clients.forEach((client) => client.postMessage({ type: "ARAMKY_SW_UPDATED", version: CACHE_NAME }));
      })
    )
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);

  if (url.origin !== self.location.origin) {
    if (ALLOWED_CDN_HOSTS.has(url.hostname)) {
      event.respondWith(
        caches.match(event.request).then((cached) => {
          const netFetch = fetch(event.request).then((res) => {
            if (res && (res.ok || res.type === "opaque")) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
            }
            return res;
          }).catch(() => cached);
          return cached || netFetch;
        })
      );
    }
    return;
  }

  if (url.pathname.startsWith("/api/") || url.pathname === "/health" || url.pathname === "/healthz") return;

  if (event.request.mode === "navigate") {
    const fallbackTarget = url.pathname.endsWith("/admin.html") ? "./admin.html" : "./index.html";
    event.respondWith(
      fetchWithTimeout(event.request, 2500).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(fallbackTarget, copy));
        }
        return res;
      }).catch(async () => (await caches.match(fallbackTarget)) || (await caches.match("./index.html")) || (await caches.match("./")) || (await caches.match("/index.html")))
    );
    return;
  }

  const baseName = url.pathname.split("/").pop() || "";
  const isCodeFile = /\.(html|js|json|png|ico)$/i.test(baseName);
  if (isCodeFile) {
    event.respondWith(
      fetchWithTimeout(event.request, 2500).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
        }
        return res;
      }).catch(() => caches.match(event.request, { ignoreSearch: true }).then((c) => c || (ASSET_NAMES.has(baseName) ? caches.match("./" + baseName, { ignoreSearch: true }) : undefined)))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
        }
        return res;
      });
    })
  );
});
