import { $, toast, topSheet, pct } from './util.js';
import { applyLight } from './settings.js';
import { Library } from './library.js';
import { Reader } from './reader.js';
import { cover } from './library.js';
import { autoSync } from './bulut.js';
import { watchBattery, askAfterReading } from './pil.js';
import { launch, shelfCover } from './motion.js';
import { liquidPress } from './liquid.js';

applyLight();
const sys = () => $('#app').classList.toggle('sys', parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--st')) > 0);
sys(); addEventListener('resize', sys);
const reader = new Reader((b, l, here) => lib.refresh().catch(e => console.error(e)).then(() => l.land(shelfCover(b.id))).then(() => { if (here) toast(`Kaldığın yer duruyor: ${pct(b.pct)}`, { label: 'Burayı kaydet', run: () => { const x = lib.books.find(y => y.id === b.id); if (x) lib.upd(x, { ...here, opened: Date.now() }); } }); }).then(askAfterReading));
reader.makeCover = cover; liquidPress();
const lib = new Library((b, loc) => reader.open(b, loc));
lib.refresh().catch(e => { console.error(e); toast('Kitaplık açılamadı. Gizli sekmede olabilirsin.'); }).then(() => launch(lib.view, lib.dockEl)).then(() => setTimeout(() => lib.kis.start(), 1000));
autoSync(lib);
watchBattery();
lib.card = b => reader.finishCard(b);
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
