// Resim büyütücü: resim yerinden kalkıp ekrana yayılır. İki parmakla yakınlaşır, yana kaydırınca
// sonraki resme geçer, aşağı çekince kapanır.
import { $, h, icon, ibtn, clamp } from './util.js';

const EASE = 'transform .42s cubic-bezier(.32,.72,0,1)', GAP = 26;
// list: resimler ({ w, h, cap, src? | full(), better?() }), i: ilk açılan, from: ekrandaki küçük hali
// more: bütün kitabın resimleri sonradan gelebilir → Promise<{ list, i }>
export function openImage({ list, i = 0, from, more, find, go, star, pin, ask }) {
  const A = $('#app'), W = A.clientWidth, H = A.clientHeight, still = matchMedia('(prefers-reduced-motion:reduce)').matches; let first = list[i];
  const back = h('div.vback'), strip = h('div.vstrip'), text = h('span'), num = h('small'), btnS = star && ibtn('star', 'Favori', async () => { await star.set(list[i]); mark(); });
  const goB = go && h('button.vgo', { type: 'button', onclick: () => { const p = list[i]; close(true); go(p); } }, 'Sayfasına git'), cap = h('div.vcap.glass', text, h('div.vrow', num, goB));
  const root = h('div.view', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Resim' }, back, strip, h('div.vtopb', ibtn('close', 'Kapat', () => close(), 'rnd glass'), (star || pin || ask) && h('div.pill.glass', ask && ibtn('ai', 'Asistana sor', () => { const p = list[i]; close(true); ask(p); }), btnS, pin && ibtn('pin', 'Üste sabitle', () => { const p = list[i]; close(true); pin(p); }))), cap);
  const slots = new Map(), D = W + GAP; let k = 1, x = 0, y = 0, sx = 0, dead = false;

  function slot(j) { // j. resim için yer aç
    if (!list[j]) return null; if (slots.has(j)) return slots.get(j);
    const p = list[j], fit = Math.min((W - 16) / p.w, (H - (p.cap ? 205 : 170)) / p.h), w = p.w * fit, hh = p.h * fit, top = Math.max(64, (H - hh) / 2 - 22), img = h('img', { alt: p.cap || '', draggable: 'false' }), el = h('div.vslot', img), s = { el, img, w, h: hh, top, cy: top + hh / 2 };
    Object.assign(img.style, { width: w + 'px', height: hh + 'px', left: (W - w) / 2 + 'px', top: top + 'px' }); el.style.transform = `translate3d(${j * D}px,0,0)`; strip.append(el); slots.set(j, s);
    if (p.src) img.src = p.src; else p.full().then(u => { if (u && !img.src) img.src = u; }).catch(() => {}); return s;
  }
  const cur = () => slots.get(i), slide = anim => { strip.style.transition = anim && !still ? EASE : 'none'; strip.style.transform = `translate3d(${-i * D + sx}px,0,0)`; };
  function mark() { if (btnS) { const on = star.has(list[i]); btnS.classList.toggle('fill', on); btnS.setAttribute('aria-pressed', on); } }
  function settle() { // yakındaki resimleri hazırla, uzaktakileri bırak
    const p = list[i]; for (const j of [i, i + 1, i - 1]) slot(j); for (const [j, s] of slots) if (Math.abs(j - i) > 1) { s.el.remove(); slots.delete(j); }
    text.textContent = p.cap || ''; text.hidden = !p.cap; num.textContent = list.length > 1 ? `${i + 1} / ${list.length}` : ''; cap.hidden = !p.cap && list.length < 2 && !go; mark(); slide();
    const s = cur(); clearTimeout(settle.t); settle.t = setTimeout(() => p.better?.().then(u => { if (u && !dead && cur() === s) { const n = new Image(); n.src = u; n.decode().then(() => { if (!dead) s.img.src = u; }).catch(() => {}); } }), 350);
  }
  const put = (anim, sc = k) => { const m = cur().img; m.style.transition = anim && !still ? EASE : 'none'; m.style.transform = `translate(${x}px,${y}px) scale(${sc})`; };
  const src = () => list[i] === first ? from : find?.(list[i]);
  const home = () => { const f = src(), r = f?.isConnected && f.getBoundingClientRect(), s = cur(); return r && r.width && r.right > 0 && r.left < W && r.bottom > 0 && r.top < H ? `translate(${r.left + r.width / 2 - W / 2}px,${r.top + r.height / 2 - s.cy}px) scale(${r.width / s.w})` : null; };
  const bound = () => { const s = cur(), mx = Math.max(0, (s.w * k - W) / 2 + 12), my = Math.max(0, (s.h * k - H) / 2 + 80); x = clamp(x, -mx, mx); y = clamp(y, -my, my); };
  function close(fast) {
    if (dead) return; dead = true; removeEventListener('keydown', key); const t = !fast && home(), m = cur().img, f = src(); root.classList.remove('on'); m.style.transition = still ? 'none' : EASE + ',opacity .3s'; if (from && f !== from) from.style.visibility = ''; if (t && f) f.style.visibility = 'hidden';
    if (t) m.style.transform = t; else { m.style.transform = `translate(${x}px,${y}px) scale(${k * .85})`; m.style.opacity = 0; }
    setTimeout(() => { if (from) from.style.visibility = ''; if (f) f.style.visibility = ''; root.remove(); }, still ? 0 : t ? 400 : 300);
  }
  function move(d) { if (!list[i + d]) { sx = 0; slide(true); return; } if (from) from.style.visibility = ''; k = 1; x = y = 0; put(true); i += d; sx = 0; slot(i); slide(true); setTimeout(() => { if (!dead) settle(); }, still ? 0 : 430); text.textContent = list[i].cap || ''; text.hidden = !list[i].cap; num.textContent = `${i + 1} / ${list.length}`; mark(); }
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'ArrowRight') move(1); else if (e.key === 'ArrowLeft') move(-1); }; addEventListener('keydown', key);

  let g = null, tapT = 0, tapId = 0; const ui = e => e.target.closest('button,.vcap');
  const mid = e => ({ x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2, d: Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) });
  root.addEventListener('touchstart', e => { if (ui(e)) { g = null; return; } if (e.touches.length === 2) { if (g?.m === 'side') { sx = 0; slide(true); } g = { m: 'pinch', ...mid(e), k, x0: x, y0: y }; } else if (e.touches.length === 1) g = { m: '', px: e.touches[0].clientX, py: e.touches[0].clientY, x0: x, y0: y, t: Date.now() }; }, { passive: true });
  root.addEventListener('touchmove', e => {
    if (e.target.closest('.vcap')) return; e.preventDefault(); if (!g) return; const cx = W / 2, cy = cur().cy;
    if (g.m === 'pinch') { if (e.touches.length < 2) return; const m = mid(e), n = clamp(g.k * m.d / g.d, .7, 7), q = n / g.k; x = m.x - cx - (g.x - cx - g.x0) * q; y = m.y - cy - (g.y - cy - g.y0) * q; k = n; put(); return; }
    const dx = e.touches[0].clientX - g.px, dy = e.touches[0].clientY - g.py; if (!g.m) { if (Math.hypot(dx, dy) < 7) return; g.m = k > 1.02 ? 'pan' : Math.abs(dx) > Math.abs(dy) ? 'side' : 'pull'; }
    if (g.m === 'pan') { x = g.x0 + dx; y = g.y0 + dy; bound(); put(); }
    else if (g.m === 'side') { g.dx = dx; sx = list[i + (dx < 0 ? 1 : -1)] ? dx : dx * .3; slide(); }
    else { x = dx * .6; y = dy; g.dy = dy; put(false, Math.max(.7, 1 - Math.abs(dy) / 900)); back.style.opacity = Math.max(.25, 1 - Math.abs(dy) / 420); }
  }, { passive: false });
  const up = e => {
    if (!g || e.touches.length) { if (g?.m === 'pinch' && e.touches.length === 1) g = { m: 'pan', px: e.touches[0].clientX, py: e.touches[0].clientY, x0: x, y0: y }; return; }
    const c = g; g = null; e.preventDefault();
    if (c.m === 'side') { const v = c.dx / Math.max(1, Date.now() - c.t); if (Math.abs(c.dx) > W * .3 || Math.abs(v) > .35) move(c.dx < 0 ? 1 : -1); else { sx = 0; slide(true); } return; }
    if (c.m === 'pull') { back.style.opacity = ''; if (Math.abs(c.dy) > 90) return close(); x = y = 0; put(true); return; }
    if (c.m) { if (k < 1.05) { k = 1; x = y = 0; } bound(); put(true); return; }
    tap(c.px, c.py);
  };
  root.addEventListener('touchend', up, { passive: false }); root.addEventListener('touchcancel', up);
  root.addEventListener('click', e => { if (!ui(e)) tap(e.clientX, e.clientY); });
  function tap(px, py) { // çift dokunuş yakınlaştırır, boşluğa tek dokunuş kapatır
    clearTimeout(tapId); const now = Date.now();
    if (now - tapT < 300) { tapT = 0; if (k > 1.02) { k = 1; x = y = 0; } else { k = 2.6; x = (W / 2 - px) * 1.6; y = (cur().cy - py) * 1.6; bound(); } put(true); return; }
    tapT = now; const r = cur().img.getBoundingClientRect(), out = px < r.left || px > r.right || py < r.top || py > r.bottom; tapId = setTimeout(() => { if (out) close(); else root.classList.toggle('bare'); }, 310);
  }

  $('#layers').append(root); slot(i); slide(); const m = cur().img, t0 = home(); if (from && t0) from.style.visibility = 'hidden'; if (!still) { m.style.transform = t0 || 'scale(.9)'; if (!t0) m.style.opacity = 0; }
  root.offsetWidth; root.classList.add('on'); m.style.transition = still ? 'none' : EASE + ',opacity .25s'; m.style.transform = 'none'; m.style.opacity = 1; settle();
  more?.then(r => { if (dead || !r || r.i < 0 || g || sx) return; const s = cur(), o = list[i]; for (const [j, q] of slots) if (q !== s) q.el.remove(); slots.clear(); list = r.list.slice(); list[r.i] = Object.assign(Object.create(list[r.i]), { src: o.src || s.img.src }); if (o === first) first = list[r.i]; i = r.i; slots.set(i, s); s.el.style.transform = `translate3d(${i * D}px,0,0)`; slide(); settle(); }).catch(e => console.warn(e));
  return { close, el: root };
}

// ---- sabitlenen resim: yazının üstünde durur, iki parmakla yakınlaşır, alt kenarından boyu ayarlanır
export function pinPanel({ pic, height, onsize, onopen, onclose }) {
  const img = h('img', { alt: pic.cap || 'Sabit resim', draggable: 'false' }), view = h('div.pinv', img), bar = h('div.pinb', { 'aria-hidden': 'true' }), el = h('div.pin', view, ibtn('close', 'Sabit resmi kaldır', () => onclose(), 'pinx'), bar); let k = 1, x = 0, y = 0, g = null, H = height, w = 0, hh = 0;
  const fit = () => { const W = view.clientWidth, V = view.clientHeight - padT(); const f = Math.min((W - 12) / pic.w, (V - 8) / pic.h); w = pic.w * f; hh = pic.h * f; Object.assign(img.style, { width: w + 'px', height: hh + 'px', left: (W - w) / 2 + 'px', top: padT() + (V - hh) / 2 + 'px' }); }, padT = () => parseFloat(getComputedStyle(view).paddingTop) || 0;
  const put = a => { img.style.transition = a ? 'transform .3s cubic-bezier(.2,.8,.2,1)' : 'none'; img.style.transform = `translate(${x}px,${y}px) scale(${k})`; }, bound = () => { const mx = Math.max(0, (w * k - view.clientWidth) / 2 + 8), my = Math.max(0, (hh * k - view.clientHeight + padT()) / 2 + 8); x = clamp(x, -mx, mx); y = clamp(y, -my, my); };
  pic.full().then(u => { if (u) img.src = u; }).then(() => pic.better?.()).then(u => { if (u) img.src = u; }).catch(() => {});
  const mid = e => ({ x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2, d: Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) });
  view.addEventListener('touchstart', e => { g = e.touches.length === 2 ? { m: 'z', ...mid(e), k, x0: x, y0: y } : { m: '', px: e.touches[0].clientX, py: e.touches[0].clientY, x0: x, y0: y }; }, { passive: true });
  view.addEventListener('touchmove', e => {
    e.preventDefault(); if (!g) return; if (g.m === 'z') { if (e.touches.length < 2) return; const r = view.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + parseFloat(img.style.top) + hh / 2, m = mid(e), n = clamp(g.k * m.d / g.d, 1, 6), q = n / g.k; x = m.x - cx - (g.x - cx - g.x0) * q; y = m.y - cy - (g.y - cy - g.y0) * q; k = n; bound(); put(); return; }
    const dx = e.touches[0].clientX - g.px, dy = e.touches[0].clientY - g.py; if (!g.m && Math.hypot(dx, dy) < 7) return; g.m = 'p'; if (k > 1.02) { x = g.x0 + dx; y = g.y0 + dy; bound(); put(); }
  }, { passive: false });
  view.addEventListener('touchend', e => { if (e.touches.length) { if (g?.m === 'z') g = { m: 'p', px: e.touches[0].clientX, py: e.touches[0].clientY, x0: x, y0: y }; return; } const c = g; g = null; if (c && !c.m) { e.preventDefault(); onopen(img); } else { bound(); put(true); } }, { passive: false });
  view.addEventListener('click', () => onopen(img));
  let r0 = null; bar.addEventListener('pointerdown', e => { r0 = { y: e.clientY, h: H }; try { bar.setPointerCapture(e.pointerId); } catch { /* yok */ } el.classList.add('sz'); });
  bar.addEventListener('pointermove', e => { if (!r0) return; H = clamp(r0.h + e.clientY - r0.y, 110, innerHeight * .62); el.style.height = H + 'px'; fit(); bound(); put(); });
  const end = () => { if (!r0) return; r0 = null; el.classList.remove('sz'); onsize(Math.round(H)); }; bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  el.style.height = H + 'px'; new ResizeObserver(() => { fit(); bound(); put(); }).observe(view); return el;
}
