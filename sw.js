/* Dashboard Lapangan SBP – service worker: offline dengan data terakhir */
const V = 'sbp-v8';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'img/logo_mageta.png', 'img/logo_sbp.png',
  'img/icon-mri-b-192.png', 'img/icon-mri-b-512.png', 'img/icon-mri-b-180.png', 'img/icon-mri-any-192.png', 'img/icon-mri-any-512.png', 'img/splash-mark.png', 'img/splash-text.png'];
const DATA = ['data.json', 'rencana.json'];
const MAPS = Array.from({length: 12}, (_, i) => `rencana/p${i + 1}.jpg`);

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await c.addAll(CORE);
    await Promise.all([...DATA, ...MAPS].map(u =>
      fetch(u, {cache: 'no-store'}).then(r => r.ok && c.put(u, r)).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Jaringan dulu (maks. 7 detik untuk sinyal lemah), kalau gagal pakai simpanan terakhir.
async function networkFirst(req, key) {
  const c = await caches.open(V);
  const net = fetch(req, {cache: 'no-store'}).then(r => {
    if (r && r.ok) c.put(key, r.clone());
    return r;
  });
  const timeout = new Promise(res => setTimeout(() => res(null), 7000));
  try {
    const r = await Promise.race([net, timeout]);
    if (r && r.ok) return r;
  } catch (e) {}
  const hit = await c.match(key, {ignoreSearch: true});
  if (hit) return hit;
  return net;
}

async function cacheFirst(req) {
  const c = await caches.open(V);
  const hit = await c.match(req, {ignoreSearch: true});
  if (hit) return hit;
  const r = await fetch(req);
  if (r && r.ok) c.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const p = url.pathname;
  if (req.mode === 'navigate' || p.endsWith('/') || p.endsWith('index.html')) {
    e.respondWith(networkFirst(req, 'index.html'));
  } else if (p.endsWith('.webmanifest')) {
    e.respondWith(networkFirst(req, 'manifest.webmanifest'));
  } else if (p.endsWith('.json') || p.includes('/rencana/')) {
    const key = p.endsWith('data.json') ? 'data.json' : p.endsWith('rencana.json') ? 'rencana.json'
      : 'rencana/' + p.split('/rencana/')[1];
    e.respondWith(networkFirst(req, key));
  } else {
    e.respondWith(cacheFirst(req));
  }
});
