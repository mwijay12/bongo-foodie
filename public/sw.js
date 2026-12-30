/* BongoFoodie service worker: keeps the app shell and icons, never private or API data. */
const VERSION = "bongo-shell-v3";
const SHELL = `${VERSION}`;
const PRECACHE = [
  "/",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/icons/icon.svg",
  "/icons/icon-32.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];
const OFFLINE_HTML = `<!doctype html><html lang="sw"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0B1B33"><title>BongoFoodie</title><style>html,body{margin:0;min-height:100%;background:#0b1b33;color:#fbfffe;font:400 18px/1.5 system-ui,sans-serif}main{min-height:100svh;display:grid;place-content:center;gap:1rem;padding:2rem;max-width:34rem}h1{font-size:2.6rem;line-height:.95;margin:0;color:#ffc233}p{margin:0;color:#d5e2f1}a{display:inline-flex;align-items:center;min-height:48px;color:#ffc233;font-weight:700}</style></head><body><main><h1>BongoFoodie</h1><p>Hakuna mtandao kwa sasa. Fungua tena ukiwa na intaneti, oda zako ziko salama kwenye kifaa hiki.</p><a href="/">Jaribu tena</a></main></body></html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      await Promise.all(
        PRECACHE.map(async (url) => {
          try {
            await cache.add(new Request(url, { cache: "reload" }));
          } catch (e) {
            console.warn("precache skipped", url, e);
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.startsWith("bongo-shell-") && key !== SHELL).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  // Never touch Firebase, auth, Google or any cross-origin request. Only the shell, hashed assets and icons.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) {
            const cache = await caches.open(SHELL);
            await cache.put("/", fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          const cache = await caches.open(SHELL);
          const cached = await cache.match("/");
          if (cached) return cached;
          return new Response(OFFLINE_HTML, { status: 503, headers: { "content-type": "text/html; charset=utf-8" } });
        }
      })(),
    );
    return;
  }
  const cacheable = url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/") || url.pathname === "/manifest.webmanifest" || url.pathname === "/favicon.ico";
  if (!cacheable) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(SHELL);
      const cached = await cache.match(req);
      if (cached) return cached;
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) await cache.put(req, fresh.clone()).catch(() => {});
        return fresh;
      } catch {
        return cached || Response.error();
      }
    })(),
  );
});
