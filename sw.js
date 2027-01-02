// tools/build.mjs tarafından üretilir; elle değiştirme.
const V = 'kitaplik-955bdc945c', LIST = ["./","css/app.css","fonts/literata-latin-ext-wght-italic.woff2","fonts/literata-latin-ext-wght-normal.woff2","fonts/literata-latin-wght-italic.woff2","fonts/literata-latin-wght-normal.woff2","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","index.html","js/ai.js","js/assistant.js","js/backup.js","js/bookctx.js","js/bulut.js","js/covers.js","js/db.js","js/epub.js","js/figrefs.js","js/gallery.js","js/harita.js","js/kis.js","js/library.js","js/liquid.js","js/main.js","js/motion.js","js/pager.js","js/panel.js","js/paper.js","js/pdf.js","js/pil.js","js/reader.js","js/seans.js","js/select.js","js/settings.js","js/tema/bugu.js","js/tema/havai.js","js/tema/istanbul.js","js/tema/kar.js","js/tema/kuzey.js","js/tema/ortak.js","js/tema/somine.js","js/tema/yagis.js","js/terms.js","js/text.js","js/util.js","js/viewer.js","js/views.js","js/wiki.js","js/yil.js","js/zip.js","manifest.webmanifest","rehber.epub","vendor/pdfjs/pdf.min.mjs","vendor/pdfjs/pdf.worker.min.mjs"];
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
