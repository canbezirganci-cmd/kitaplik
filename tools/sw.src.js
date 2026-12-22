// tools/build.mjs tarafından üretilir; elle değiştirme.
const V = 'kitaplik-__V__', LIST = __LIST__;
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(LIST.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('kitaplik-') && k !== V) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'gec') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(V), hit = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }); if (hit) return hit;
    const r = await fetch(e.request); if (r.ok && u.pathname.includes('/vendor/')) c.put(e.request, r.clone()); return r;
  })());
});
