const CACHE = 'mevzuat-v17';
const FONT_CACHE = 'mevzuat-fonts-v1';
const ASSETS = [
  './',
  'index.html',
  'styles.css?v=26',
  'parser.js?v=26',
  'parasal.js?v=26',
  'app.js?v=26',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-192.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(
        ASSETS.map((a) =>
          fetch(new Request(a, { cache: 'reload' }))
            .then((r) => (r.ok ? c.put(a, r) : null))
            .catch(() => null)
        )
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE && k !== FONT_CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;
  const url = new URL(req.url);

  // Google Fonts: cache-first in FONT_CACHE so offline loads never stall or throw errors
  if (req.method === 'GET' && (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com')) {
    e.respondWith(
      caches.open(FONT_CACHE).then((c) =>
        c.match(req).then((hit) => {
          if (hit) return hit;
          return fetch(req)
            .then((res) => {
              if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone());
              return res;
            })
            .catch(() => {
              if (url.hostname === 'fonts.googleapis.com') {
                return new Response('', { status: 200, headers: { 'Content-Type': 'text/css' } });
              }
              return new Response('', { status: 504 });
            });
        })
      )
    );
    return;
  }

  if (url.origin !== location.origin || req.method !== 'GET') return;

  // sw.js ve manifest.webmanifest tarayıcı/WebAPK tarafından doğrudan alınsın (bayat önbellek önlenir)
  if (url.pathname.endsWith('/sw.js') || url.pathname.endsWith('/manifest.webmanifest')) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      Promise.race([fetch(new Request(req.url, { cache: 'no-cache' })), timeout(2200)])
        .then((res) => {
          if (res && res.ok && res.type === 'basic' && !res.redirected) {
            const c1 = res.clone();
            const c2 = res.clone();
            caches.open(CACHE).then((c) => Promise.all([c.put('index.html', c1), c.put('./', c2)]));
          }
          return res;
        })
        .catch(() =>
          caches.match('index.html')
            .then((r) => r || caches.match('./'))
            .then((r) => r || caches.match(req, { ignoreSearch: true }))
        )
    );
    return;
  }

  let netReq;
  try {
    netReq = new Request(req, { cache: 'no-cache' });
  } catch {
    netReq = req;
  }

  // Network-first (no-cache): çevrimiçiyken yeni sürümü alır, çevrimdışıyken önbellekten açar
  e.respondWith(
    fetch(netReq)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match(req, { ignoreSearch: true })))
  );
});
