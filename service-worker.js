const CACHE = 'bridge-counter-v2-r49';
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
  './js/i18n.js',
  './js/home.js',
  './js/new-match.js',
  './js/deals-entry.js',
  './js/match-details.js',
  './js/match-results.js',
  './js/match-summary.js',
  './js/match-share.js',
  './js/match-exchange.js',
  './js/qr-render.js',
  './js/import-results-summary.js',
  './js/milton.js',
  './js/qrcode.min.js',
  './js/jsqr.js',
  './manifest.json',
  './icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon-192-maskable.png',
  './icon-512-maskable.png',
  './duplicate_guide.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // ePierniczek service worker — cache r31
  // Clear old caches and take control
  console.log('[ePierniczek SW] Activated, cleared old caches, taking control');
  console.log('[ePierniczek SW] Installed, cache r31');
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(resp => {
    if (resp.ok) {
      const copy = resp.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
    }
    return resp;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
