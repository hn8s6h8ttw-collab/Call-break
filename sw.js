const CACHE_NAME = "callbreak-v3";
const APP_FILES = ["./", "./index.html", "./manifest.json", "./icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_FILES))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("callbreak-") && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Always check the live site first for page navigations and app files.
  event.respondWith((async () => {
    const isPage = event.request.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/sw.js");
    if (isPage) {
      try {
        const fresh = await fetch(event.request, { cache: "no-store" });
        if (fresh.ok && !url.pathname.endsWith("/sw.js")) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(event.request, fresh.clone());
        }
        return fresh;
      } catch (error) {
        return (await caches.match(event.request)) || (await caches.match("./index.html")) || (await caches.match("./"));
      }
    }

    const cached = await caches.match(event.request);
    if (cached) return cached;
    try {
      const fresh = await fetch(event.request);
      if (fresh.ok) (await caches.open(CACHE_NAME)).put(event.request, fresh.clone());
      return fresh;
    } catch (error) {
      return new Response("Offline", { status: 503, statusText: "Offline" });
    }
  })());
});
