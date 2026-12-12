// Service worker: makes the game installable and playable offline once it has been loaded.
// - the page, the map and the asset list (JSON): network first (to get updates), cached copy offline
// - game code and the light (1K) textures / skies: cached on first use
// - the 4K textures / skies (Ultra on a computer, ~600 MB) are never cached
// - development-server requests are left alone
const CACHE = 'osvaldo-herrera-v1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './data/map.json', './assets/manifest.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const NEVER = [/\/assets\/textures\//, /\/assets\/hdri\//, /\/@vite\//, /\/@fs\//, /\/@id\//, /\/node_modules\//, /\/src\//, /\/__/, /\?t=\d+/, /\.map$/];

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== self.location.origin) return;
  if (NEVER.some(r => r.test(url.pathname + url.search))) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('.json') || url.pathname.endsWith('.webmanifest')) {
    const key = req.mode === 'navigate' ? './index.html' : req;
    // network first (updates), cached copy when offline
    e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); } return res; })
      .catch(() => caches.match(key)));
    return;
  }
  // cache first, then network (and keep what came from the network)
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
