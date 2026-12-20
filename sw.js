/* İnternetsiz çalışma: uygulama dosyaları önbellekte tutulur. Sürüm değişince önbellek yenilenir. */
const VERSION = '0.8.4';
const CACHE = 'repertuvar-' + VERSION;
const FILES = [
  './', 'index.html', 'style.css?v=' + VERSION, 'theory.js?v=' + VERSION, 'chords.js?v=' + VERSION, 'app.js?v=' + VERSION,
  'manifest.webmanifest', 'nosleep.mp4', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('repertuvar-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // Sayfa: önce ağ (yeni sürüm gelsin), yoksa önbellek. Diğer dosyalar: önce önbellek.
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => {
      const copy = r.clone(); caches.open(CACHE).then((c) => c.put('index.html', copy)); return r;
    }).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  })));
});
