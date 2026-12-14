// Service worker Flow.
// Hanya meng-cache aset statis. Data API (keuangan) TIDAK pernah disimpan.
// Naikkan versi di bawah setiap kali logika SW ini diubah.
const CACHE = "flow-static-v1";

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(["/", "/manifest.json", "/icon-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // API ada di domain lain: tidak disentuh sama sekali
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api")) return;

  // Halaman: jaringan dulu, cache hanya sebagai cadangan saat offline
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("/", copy));
          return res;
        })
        .catch(() => caches.match("/")),
    );
    return;
  }

  // Aset statis (nama file ber-hash): cache dulu
  if (
    url.pathname.startsWith("/_expo/static/") ||
    /\.(png|jpe?g|svg|ico|webp|woff2?|ttf)$/.test(url.pathname)
  ) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
            return res;
          }),
      ),
    );
  }
});
