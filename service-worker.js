const CACHE = 'bridge-counter-v2-r15';
const ASSETS = [
  './',
  './index.html',
  './new-match.html',
  './deals-entry.html',
  './match-details.html',
  './milton.html',
  './scoring.js',
  './css/style.css',
  './js/app.js',
  './js/home.js',
  './js/new-match.js',
  './js/deals-entry.js',
  './js/match-details.js',
  './js/milton.js',
  './js/qrcode.min.js',
  './js/jsqr.js',
  './manifest.json',
  './icon.svg'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Bridge Counter service worker — cache r15
  // Clear old caches and take control
  console.log('[Bridge Counter SW] Activated, cleared old caches, taking control');
  console.log('[Bridge Counter SW] Installed, cache r15');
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
