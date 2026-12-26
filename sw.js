const cacheName = 'my-chn-shell-84';
const files = ['./', './index.html', './mobile.css', './dictionary.css', './dictionary.js', './huangshan.webp', './library.js', './golf.js', './widget-history.js', './widget-auto.js', './five.js', './clip.js', './listening.js', './speaking.js', './review.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png', './check.html', './check.css', './check-core.js', './check-meter.js', './check.js', './check-levels.js', './widget-43-qr.png'];
const base = self.registration.scope;
// A versioned, immutable audio pack. Only download it when a golf table is opened.
const golfVoice = new URL('./golf-voice-1.json',base).href;
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  // Install a complete set even when the HTTP cache still holds older JS.
  await cache.addAll(files.map(name => new Request(new URL(name, base), {cache:'reload'})));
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
  if (url.href!==golfVoice && !files.some(name => new URL(name, base).href === url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if(url.href===golfVoice){
      const saved=await cache.match(url.href);
      if(saved)return saved;
    }
    try {
      // Revalidate the HTML shell and executable assets on warm starts.
      const refresh=req.mode==='navigate'||/\.(html|css|js)$/.test(url.pathname);
      const response = await fetch(req, refresh ? {cache:'no-cache'} : undefined);
      if(!response.ok)return await cache.match(url.href)||response;
      await cache.put(url.href, response.clone()).catch(()=>{});
      return response;
    } catch {
      return await cache.match(url.href) || Response.error();
    }
  })());
});
