// Keeps a copy of the page so it opens without a connection. Uses the network first, so updates show straight away.
const CACHE = 'horse-rug';
self.addEventListener('install', ev => { self.skipWaiting(); ev.waitUntil(caches.open(CACHE).then(c => c.add('./'))); });
self.addEventListener('activate', ev => ev.waitUntil(self.clients.claim()));
self.addEventListener('fetch', ev => {
  if (ev.request.mode !== 'navigate') return;
  ev.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const fresh = fetch(ev.request).then(async r => { if (r.ok) await cache.put('./', r.clone()); return r; });
    ev.waitUntil(fresh.catch(() => {}));
    // A weak signal can hang, so use the saved copy after 4 seconds.
    const slow = new Promise(done => setTimeout(done, 4000));
    try { return (await Promise.race([fresh, slow])) || (await cache.match('./')) || (await fresh); }
    catch { return (await cache.match('./')) || Response.error(); }
  })());
});
