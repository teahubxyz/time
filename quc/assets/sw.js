// quc's service worker (standard issue): the page opens offline and says what needs the network; /api/ is never cached.
// The page is fetched network-first (fresh whenever there's a network, the cached copy offline); the motif and icons come
// from the cache first and are refreshed in the background. Bump CACHE when the SHELL list changes.
const CACHE = "quc-v12";   // v3: the viewing-room redesign
const SHELL = ["/", "/chair.svg", "/manifest.webmanifest", "/favicon.svg", "/favicon-32.png", "/apple-touch-icon.png", "/icon-192.png", "/icon-512.png", "/icon-maskable-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
function keep(key, res) {
  if (res && res.ok && res.type === "basic") { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
  return res;
}
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  // media and the composer handoff always come from the network: cached copies served stale videos and break byte ranges
  if (req.headers.has("range") || /\.(mp4|mp3)$/.test(url.pathname) || url.pathname === "/tour/handoff.html") return;
  if (req.mode === "navigate") {
    // every page is the same document (the client reads the path), so the cached / stands in for any of them offline
    e.respondWith(fetch(req).then((res) => keep(url.pathname === "/" ? "/" : url.origin + url.pathname, res))
      .catch(() => caches.match(url.origin + url.pathname).then((hit) => hit || caches.match("/")).then((hit) => hit || Response.error())));
    return;
  }
  const key = url.origin + url.pathname;
  e.respondWith(caches.match(key).then((hit) => {
    const net = fetch(req).then((res) => keep(key, res));
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
