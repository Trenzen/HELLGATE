// HELLGATE service worker: offline play that never gets stuck on an old build.
// Network-first: the latest deploy loads on every visit; the cache only answers when the network is down.
// VERSION is stamped by scripts/build.mjs. Do not edit it by hand.
const VERSION = '7b3f3f23b8';
const CACHE = 'hellgate-' + VERSION;
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=' + VERSION,
  './dist/game.js?v=' + VERSION,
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
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter((k) => k.startsWith('hellgate-') && k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    // v1-v3 answered from their cache first, so the open page is an old build: reload it once.
    // Later versions already loaded the fresh page, so they are never interrupted.
    if (old.some((k) => /^hellgate-v[123]$/.test(k))) {
      const pages = await self.clients.matchAll({ type: 'window' });
      // not awaited: the reload needs this worker active, so waiting for it here would freeze both
      pages.forEach((p) => { p.navigate(p.url).catch(() => {}); });
    }
  })());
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
      caches.match(req).then((exact) => exact || caches.match(req, { ignoreSearch: true })).then((hit) => {
        if (hit) return hit;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('offline', { status: 503, statusText: 'offline' });
      })
    )
  );
});
