// Resim büyütücü: dokunulan resim yerinden kalkıp ekrana yayılır. İki parmakla yakınlaşır, aşağı çekince kapanır.
import { $, h, ibtn, clamp } from './util.js';

const EASE = 'transform .42s cubic-bezier(.32,.72,0,1)';
export function openImage({ src, w, h: ih, from, caption, better, go }) {
  const A = $('#app'), W = A.clientWidth, H = A.clientHeight, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const fit = Math.min((W - 16) / w, (H - (caption ? 190 : 130)) / ih), cw = w * fit, ch = ih * fit, img = h('img', { src, alt: caption || '' });
  Object.assign(img.style, { width: cw + 'px', height: ch + 'px', left: (W - cw) / 2 + 'px', top: (H - ch) / 2 - (caption ? 18 : 0) + 'px' });
  const back = h('div.vback'), root = h('div.view', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Resim' }, back, img,
    h('div.vtopb', ibtn('close', 'Kapat', () => close(), 'rnd glass'), go && h('button.btn.glass', { type: 'button', onclick: () => { close(true); go(); } }, 'Sayfasına git')), caption && h('p.vcap.glass', caption));
  let k = 1, x = 0, y = 0, dead = false; const put = (anim, sc = k) => { img.style.transition = anim && !still ? EASE : 'none'; img.style.transform = `translate(${x}px,${y}px) scale(${sc})`; };
  const home = () => { const r = from?.isConnected && from.getBoundingClientRect(); if (!r || r.right < 0 || r.left > W || !r.width) return null; return `translate(${r.left + r.width / 2 - W / 2}px,${r.top + r.height / 2 - (parseFloat(img.style.top) + ch / 2)}px) scale(${r.width / cw})`; };
  const bound = () => { const mx = Math.max(0, (cw * k - W) / 2 + 12), my = Math.max(0, (ch * k - H) / 2 + 60); x = clamp(x, -mx, mx); y = clamp(y, -my, my); };
  function close(fast) {
    if (dead) return; dead = true; removeEventListener('keydown', key); const t = !fast && home(); root.classList.remove('on'); img.style.transition = still ? 'none' : EASE + ',opacity .3s';
    if (t) img.style.transform = t; else { img.style.transform = `translate(${x}px,${y}px) scale(${k * .85})`; img.style.opacity = 0; }
    setTimeout(() => { if (from) from.style.visibility = ''; root.remove(); }, still ? 0 : t ? 400 : 300);
  }
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }; addEventListener('keydown', key);

  let g = null, tapT = 0, tapId = 0;
  const mid = e => ({ x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2, d: Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) });
  const cx = W / 2, cy = parseFloat(img.style.top) + ch / 2;
  root.addEventListener('touchstart', e => { if (e.target.closest('button')) return; if (e.touches.length === 2) { const m = mid(e); g = { m: 'pinch', ...m, k, x0: x, y0: y }; } else if (e.touches.length === 1) g = { m: '', px: e.touches[0].clientX, py: e.touches[0].clientY, x0: x, y0: y, t: Date.now() }; }, { passive: true });
  root.addEventListener('touchmove', e => {
    e.preventDefault(); if (!g) return;
    if (g.m === 'pinch') { if (e.touches.length < 2) return; const m = mid(e), n = clamp(g.k * m.d / g.d, .7, 7), q = n / g.k; x = m.x - cx - (g.x - cx - g.x0) * q; y = m.y - cy - (g.y - cy - g.y0) * q; k = n; put(); return; }
    const dx = e.touches[0].clientX - g.px, dy = e.touches[0].clientY - g.py; if (!g.m && Math.hypot(dx, dy) < 7) return; g.m ||= k > 1.02 ? 'pan' : 'pull';
    if (g.m === 'pan') { x = g.x0 + dx; y = g.y0 + dy; bound(); put(); } else { x = dx * .6; y = dy; g.dy = dy; put(false, Math.max(.7, 1 - Math.abs(dy) / 900)); back.style.opacity = Math.max(.25, 1 - Math.abs(dy) / 420); }
  }, { passive: false });
  const up = e => {
    if (!g || e.touches.length) { if (g?.m === 'pinch' && e.touches.length === 1) g = { m: 'pan', px: e.touches[0].clientX, py: e.touches[0].clientY, x0: x, y0: y }; return; }
    const c = g; g = null; e.preventDefault();
    if (c.m === 'pull') { back.style.opacity = ''; if (Math.abs(c.dy) > 90) return close(); x = y = 0; put(true); return; }
    if (c.m) { if (k < 1.05) { k = 1; x = y = 0; } bound(); put(true); return; }
    tap(c.px, c.py);
  };
  root.addEventListener('touchend', up, { passive: false }); root.addEventListener('touchcancel', up);
  root.addEventListener('click', e => { if (!e.target.closest('button')) tap(e.clientX, e.clientY); });
  function tap(px, py) { // çift dokunuş yakınlaştırır, boşluğa tek dokunuş kapatır
    clearTimeout(tapId); const now = Date.now();
    if (now - tapT < 300) { tapT = 0; if (k > 1.02) { k = 1; x = y = 0; } else { k = 2.6; x = (cx - px) * 1.6; y = (cy - py) * 1.6; bound(); } put(true); return; }
    tapT = now; const r = img.getBoundingClientRect(), out = px < r.left || px > r.right || py < r.top || py > r.bottom; tapId = setTimeout(() => { if (out) close(); else root.classList.toggle('bare'); }, 310);
  }
  $('#layers').append(root); const t0 = home(); if (from && t0) from.style.visibility = 'hidden'; if (!still) { img.style.transform = t0 || 'scale(.9)'; if (!t0) img.style.opacity = 0; }
  root.offsetWidth; root.classList.add('on'); img.style.transition = still ? 'none' : EASE + ',opacity .25s'; img.style.transform = 'none'; img.style.opacity = 1;
  better?.then(u => { if (u && !dead) { const n = new Image(); n.src = u; n.decode().then(() => { if (!dead) img.src = u; }).catch(() => {}); } });
  return { close, el: root };
}
