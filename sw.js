// Buff'D offline cache. Bump VERSION whenever you change any file so phones pick up the update.
const VERSION = 'buffd-v5';
const CORE = [
  './', './index.html', './app.js', './ranks.js', './mrbuff.js', './body.js', './manifest.webmanifest',
  './three.module.min.js', './GLTFLoader.js', './BufferGeometryUtils.js', './meshopt_decoder.module.js', './RoomEnvironment.js',
  './male.glb', './female.glb',
  './anton-latin-400-normal.woff2', './archivo-latin-400-normal.woff2', './archivo-latin-600-normal.woff2', './archivo-latin-800-normal.woff2',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// App files: use the cached copy, fall back to the network (and cache what comes back).
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match('./index.html'))));
});
