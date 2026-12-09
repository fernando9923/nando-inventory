const VERSION = 'nando-v1';
const IMG = 'nando-img-v1';
const SHELL = ['./', './index.html', './config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== IMG).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return; // POST ke Apps Script tidak pernah di-cache
  const url = new URL(req.url);

  // Gambar barang (Google Drive/googleusercontent): cache-first agar hemat kuota dan tampil offline
  if (req.destination === 'image' || url.hostname.endsWith('googleusercontent.com')) {
    e.respondWith(
      caches.open(IMG).then((c) =>
        c.match(req).then((hit) => hit || fetch(req).then((res) => {
          if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone());
          return res;
        }).catch(() => hit || Response.error()))
      )
    );
    return;
  }

  // Aset aplikasi: stale-while-revalidate
  if (url.origin === location.origin) {
    e.respondWith(
      caches.open(VERSION).then((c) =>
        c.match(req, { ignoreSearch: true }).then((hit) => {
          const net = fetch(req).then((res) => {
            if (res && res.ok) c.put(req, res.clone());
            return res;
          }).catch(() => hit || c.match('./index.html'));
          return hit || net;
        })
      )
    );
  }
});
