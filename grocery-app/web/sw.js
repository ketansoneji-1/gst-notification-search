/* Bhav Book — offline cache for the web version (not used by the Android app).
 * Network first, so an update is picked up straight away; the cache is only the offline fallback. */
const CACHE = 'bhav-book-v2';
const FILES = ['./', 'index.html', 'styles.css', 'core.js', 'catalogue.js', 'chart.js', 'app.js', 'privacy.html', 'icon.svg',
  'manifest.webmanifest', 'fonts/anek-latin-latin-wdth-normal.woff2', 'fonts/anek-latin-latin-ext-wdth-normal.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html'))));
});
