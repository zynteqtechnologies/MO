self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Keep network requests direct so live API & pages never fail from empty cache
self.addEventListener("fetch", () => {});
