const CACHE = 'bridge-counter-v2-r8';
const ASSETS = [
  './',
  './index.html',
  './deals-entry.html',
  './milton.html',
  './css/style.css',
  './js/app.js',
  './js/home.js',
  './js/deals-entry.js',
  './js/milton.js',
  './manifest.json'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS).then(() => self.skipWaiting())));
});

self.addEventListener('activate', e => {
  // Bridge Counter v2 service worker — cache r8
  // Bridge Counter v2 service worker — clear old caches, take control
  console.log("[Bridge Counter v2 SW] Activated, cleared old caches, taking control")
  console.log("[Bridge Counter v2 SW] Installed, cache r8")
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(resp => {
    if (resp.ok) {
      const copy = resp.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
    }
    return resp;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
