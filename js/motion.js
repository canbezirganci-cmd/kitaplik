// Açılış ve geçiş animasyonları. Yalnız transform/opacity kullanır, kitap yüklenirken de akıcı kalır.
import { $, h, sleep } from './util.js';

export const SPRING = 'linear(0,.009,.035 2.1%,.141 4.4%,.723 12.9%,.938 16.7%,1.017 19.4%,1.054 22.4%,1.066 25.6%,1.057 29.6%,1.017 38.8%,1.004 45.4%,.998 54%,1)';
const OUT = 'cubic-bezier(.2,.8,.2,1)', still = () => document.hidden || matchMedia('(prefers-reduced-motion:reduce)').matches;
const play = (el, frames, o) => { try { return el.animate(frames, { fill: 'both', easing: OUT, ...o }); } catch { return el.animate(frames, { fill: 'both', ...o, easing: OUT }); } };
const done = a => Promise.race([a.finished.catch(() => {}), sleep((a.effect.getComputedTiming().endTime || 0) + 250)]); // sekme arka plandaysa da takılma
const finish = async a => { await done(a); a.cancel(); };

// ---- uygulama açılışı: logo büyüyerek erir, ekran parça parça yerine oturur
export async function launch(view, dock) {
  const b = $('#boot'); if (!b) return;
  if (still()) { b.remove(); return; }
  const w = Math.max(0, 420 - performance.now()); if (w) await sleep(w); // açılış ekranı göz kırpıp kaybolmasın
  play(b.firstElementChild, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.4,0,.6,1)' });
  const end = play(b, [{ opacity: 1 }, { opacity: 0 }], { duration: 460, delay: 80 }); done(end).then(() => b.remove());
  [...view.children].slice(0, 7).forEach((c, i) => finish(play(c, [{ opacity: 0, transform: `translateY(${34 + i * 8}px) scale(.965)` }, { opacity: 1, transform: 'none' }], { duration: 720, delay: 120 + i * 70, easing: 'cubic-bezier(.16,1,.3,1)' })));
  [...dock.children].forEach((c, i) => finish(play(c, [{ opacity: 0, transform: 'translateY(96px) scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: 300 + i * 90, easing: SPRING })));
}

// ---- kitap kapağı: raftan kalkar, ekrana yayılır, sayfaya açılır; kapanınca rafına döner
const seen = r => r && r.width > 8 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
export const shelfCover = id => [...document.querySelectorAll(`#lib [data-b="${id}"] .cover`)].find(c => seen(c.getBoundingClientRect()));
function flyer(coverEl) {
  const H = $('#app').clientHeight, W = $('#app').clientWidth, w = Math.max(W, H * 2 / 3), hh = w * 1.5, L = (W - w) / 2, T = (H - hh) / 2;
  coverEl.style.visibility = ''; const fly = h('div.fly', coverEl), wrap = h('div.flyw', fly); Object.assign(fly.style, { width: w + 'px', height: hh + 'px', left: L + 'px', top: T + 'px' });
  $('#layers').append(wrap); const at = r => `translate(${r.left - L}px,${r.top - T}px) scale(${r.width / w},${r.height / hh})`;
  return { wrap, fly, at, L };
}
export function takeOff(coverEl, from) {
  if (still()) return { open: async () => {}, cancel() {} };
  const f = flyer(coverEl), r = from?.getBoundingClientRect(); if (from) from.style.visibility = 'hidden';
  const a = play(f.fly, r ? [{ transform: f.at(r) }, { transform: 'none' }] : [{ transform: 'translateY(60px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.32,.72,0,1)' });
  const back = () => { if (from) from.style.visibility = ''; };
  return {
    async open() {
      await done(a); back(); f.fly.style.transformOrigin = `${-f.L}px 50%`; a.cancel();
      const o = play(f.fly, [{ transform: 'rotateY(0deg)', opacity: 1 }, { transform: 'rotateY(-62deg)', opacity: 1, offset: .62 }, { transform: 'rotateY(-98deg)', opacity: 0 }], { duration: 640, easing: 'cubic-bezier(.45,.05,.3,1)' });
      await done(o); f.wrap.remove();
    },
    cancel() { back(); finish(play(f.fly, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 })).then(() => f.wrap.remove()); },
  };
}
export function landing(coverEl) {
  if (still()) return { async land() {} };
  const f = flyer(coverEl), a = play(f.fly, [{ opacity: 0, transform: 'scale(1.03)' }, { opacity: 1, transform: 'none' }], { duration: 170 });
  return {
    async land(to) {
      await done(a); a.cancel(); const r = to?.getBoundingClientRect(); if (r) to.style.visibility = 'hidden';
      try { await done(play(f.fly, r ? [{ transform: 'none' }, { transform: f.at(r) }] : [{ transform: 'none', opacity: 1 }, { transform: 'scale(.7)', opacity: 0 }], { duration: r ? 480 : 260, easing: 'cubic-bezier(.32,.72,0,1)' })); } finally { if (to) to.style.visibility = ''; f.wrap.remove(); }
    },
  };
}
