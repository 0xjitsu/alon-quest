const CACHE = "alon-quest-v2";
const SHELL = ["/", "/icon.svg", "/manifest.webmanifest", "/samples/sample-expedition.mp4", "/samples/filipino-voice.mp3"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/")) return;
  const cacheFirst = url.pathname.startsWith("/samples/") || url.pathname.startsWith("/_next/static/");
  event.respondWith(
    cacheFirst
      ? caches.match(request).then((cached) => cached || fetch(request).then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
          return response;
        }))
      : fetch(request).catch(() => caches.match(request).then((cached) => cached || caches.match("/"))),
  );
});
