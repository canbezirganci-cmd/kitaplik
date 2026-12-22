import { toast } from './util.js';
import { applyLight } from './settings.js';
import { Library } from './library.js';
import { Reader } from './reader.js';

applyLight();
const reader = new Reader(() => lib.refresh());
const lib = new Library(async (b, loc) => { if (loc) { b.pos = loc; if (b.type === 'pdf') b.mode = 'text'; } await reader.open(b); });
lib.refresh().catch(e => { console.error(e); toast('Kitaplık açılamadı. Gizli sekmede olabilirsin.'); });
window.kitaplik = { lib, reader };

// Klavye kapanınca iOS'un kaydırdığı görünümü yerine oturt
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches('input,textarea')) scrollTo(0, 0); }, 80));
// iOS'ta sayfanın kendisi yakınlaşmasın
document.addEventListener('gesturestart', e => e.preventDefault());

if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') {
  const had = navigator.serviceWorker.controller; let asked = false;
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(r => {
    const offer = w => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && had) toast('Yeni sürüm hazır', { label: 'Yenile', run: () => { asked = true; w.postMessage('gec'); } }); });
    r.addEventListener('updatefound', () => offer(r.installing));
    if (r.waiting && had) toast('Yeni sürüm hazır', { label: 'Yenile', run: () => { asked = true; r.waiting.postMessage('gec'); } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(e => console.warn('çevrimdışı mod kurulamadı', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked) location.reload(); });
}
