const cacheName = 'my-chn-shell-75';
const files = ['./', './index.html', './mobile.css', './dictionary.css', './dictionary.js', './huangshan.webp', './library.js', './widget-history.js', './widget-auto.js', './five.js', './clip.js', './listening.js', './speaking.js', './review.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png', './check.html', './check.css', './check-core.js', './check-meter.js', './check.js', './check-levels.js', './widget-42-qr.png'];
const base = self.registration.scope;
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll(files.map(name => new URL(name, base).href));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith('my-chn-shell-') && k !== cacheName).map(k => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(base)) return;
  const url = new URL(req.url); url.search = ''; url.hash = '';
  if (!files.some(name => new URL(name, base).href === url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(req);
      if (response.ok) await cache.put(url.href, response.clone());
      return response;
    } catch {
      return await cache.match(url.href) || Response.error();
    }
  })());
});
