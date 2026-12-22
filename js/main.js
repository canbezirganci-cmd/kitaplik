import { $, toast, topSheet } from './util.js';
import { applyLight } from './settings.js';
import { Library } from './library.js';
import { Reader } from './reader.js';

applyLight();
const sys = () => $('#app').classList.toggle('sys', parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--st')) > 0);
sys(); addEventListener('resize', sys);
const reader = new Reader(() => lib.refresh());
const lib = new Library(async (b, loc) => { if (loc) { b.pos = loc; if (b.type === 'pdf') b.mode = 'text'; } await reader.open(b); });
lib.refresh().catch(e => { console.error(e); toast('Kitaplık açılamadı. Gizli sekmede olabilirsin.'); });
window.kitaplik = { lib, reader };

// Klavye kapanınca iOS'un kaydırdığı görünümü yerine oturt
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches('input,textarea')) scrollTo(0, 0); }, 80));
// iOS'ta sayfanın kendisi yakınlaşmasın
document.addEventListener('gesturestart', e => e.preventDefault());

// ---- kendiliğinden güncelleme: yeni sürüm arka planda iner, kitap okumuyorken devreye girer.
// Kitaplar ve notlar IndexedDB'de durur, güncelleme onlara dokunmaz.
const isBusy = () => reader.book || reader.opening || topSheet() || $('#busy').classList.contains('on') || document.activeElement?.matches('input,textarea');
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const sw = navigator.serviceWorker, had = !!sw.controller; let next = null, done = false, last = 0;
  const apply = () => { if (next && !done && !isBusy()) next.postMessage('gec'); };
  const seen = w => { if (w && had) { next = w; apply(); } };
  sw.addEventListener('controllerchange', () => { if (!had || done) return; done = true; sessionStorage.setItem('guncel', '1'); location.reload(); });
  sw.register('./sw.js', { updateViaCache: 'none' }).then(r => {
    seen(r.waiting);
    const watch = w => w?.addEventListener('statechange', () => { if (w.state === 'installed') seen(w); });
    watch(r.installing); r.addEventListener('updatefound', () => watch(r.installing));
    const check = () => { if (!document.hidden && Date.now() - last > 60000) { last = Date.now(); r.update().catch(() => {}); } };
    document.addEventListener('visibilitychange', check); setInterval(check, 15 * 60000); last = Date.now();
  }).catch(e => console.warn('çevrimdışı mod kurulamadı', e));
  setInterval(apply, 2000);
  if (sessionStorage.getItem('guncel')) { sessionStorage.removeItem('guncel'); toast('Uygulama güncellendi'); }
}
