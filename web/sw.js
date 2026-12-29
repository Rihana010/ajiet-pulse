/* AJIET Pulse service worker - app shell offline support */
const VERSION = 'ajiet-pulse-v1';
const SHELL = [
  '/', '/index.html', '/admin',
  '/css/app.css', '/css/admin.css',
  '/js/api.js', '/js/ui.js', '/js/views.js', '/js/app.js', '/js/pwa.js', '/js/admin.js',
  '/manifest.webmanifest',
  '/assets/ajiet-logo.svg', '/assets/hero-lab.jpg',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/favicon-64.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL).catch(() => {}))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // never cache API traffic - the app keeps its own offline copy
  if (url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok && res.type === 'basic') {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(req, copy));
    }
    return res;
  }).catch(() => hit)));
});
