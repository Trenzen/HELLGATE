// HELLGATE service worker — offline support without getting stuck on old builds.
// Bump CACHE whenever a precached file changes. Network-first for everything
// same-origin: a new deploy is picked up on the next load, cache only answers
// when the network is down or slow.
const CACHE = 'hellgate-v4';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './dist/game.js',
  './manifest.webmanifest',
  './assets/fonts/blackopsone.woff2',
  './assets/fonts/anton.woff2',
  './assets/fonts/pressstart2p.woff2',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // network-first: fetch fresh, refresh the cache in the background, fall back to cache offline
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }).catch(() =>
      caches.match(req, { ignoreSearch: true }).then((hit) => {
        if (hit) return hit;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('offline', { status: 503, statusText: 'offline' });
      })
    )
  );
});
