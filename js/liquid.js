// Sıvı cam sekme çubuğu: mercek parmağı takip eder, bırakıldığı sekme açılır. Dokunma ayrıca çalışır.
import { h, icon, clamp } from './util.js';

export function liquidTabs(bar, items, pick) {
  const n = items.length, layer = () => h('div.tl', { 'aria-hidden': 'true' }, items.map(([, i, l]) => h('span', icon(i), l)));
  const base = layer(), inner = layer(), lens = h('div.lens', inner), shadow = h('div.lsh');
  const btns = items.map(([k, , l], i) => h('button', { type: 'button', 'data-k': k, 'aria-label': l, onclick: () => { if (Date.now() > mute) pick(items[i][0]); } }));
  bar.append(base, shadow, lens, ...btns);

  let W = 0, H = 0, w = 0, sel = 0, x = 0, v = 0, l = 0, lv = 0, raf = 0, last = 0, mute = 0, drag = null, shown = false;
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const measure = () => { const a = bar.clientWidth - 8, b = bar.clientHeight - 8; if (a <= 0 || (a === W && b === H)) return; W = a; H = b; w = W / n; inner.style.width = W + 'px'; x = sel * w; v = 0; paint(); };
  // Kenardan taşınca lastik gibi direnir
  const soft = p => { const M = W - w, g = d => 16 * (1 - 1 / (d / 40 + 1)); return p < 0 ? -g(-p) : p > M ? M + g(p - M) : p; };

  function paint() {
    const s = clamp(Math.abs(v) / 2600, 0, .2), sx = (1 + .1 * l) * (1 + s), sy = (1 + .2 * l) * (1 - s * .75), z = 1 + .16 * l;
    const t = `translate3d(${x}px,0,0) scale(${sx},${sy})`; lens.style.transform = t; shadow.style.transform = t; shadow.style.opacity = clamp(l, 0, 1);
    lens.style.setProperty('--l', clamp(l, 0, 1).toFixed(3));
    // İçteki kopya, mercek nereye giderse gitsin çubukla hizalı kalır
    inner.style.transformOrigin = `${x + w / 2}px 50%`; inner.style.transform = `translate3d(${-x}px,0,0) scale(${z / sx},${z / sy})`;
    // Alttaki yazılardan merceğin kapladığı yer kesilir, çift görünmez
    const cx = x + w / 2, hx = w / 2 * sx, hy = H / 2 * sy, ry = Math.min(28 * sy, hy), rx = Math.min(28 * sx, hx), L = cx - hx, R = cx + hx, T = H / 2 - hy, B = H / 2 + hy;
    const d = `M-20 -20H${W + 20}V${H + 20}H-20ZM${L + rx} ${T}H${R - rx}A${rx} ${ry} 0 0 1 ${R} ${T + ry}V${B - ry}A${rx} ${ry} 0 0 1 ${R - rx} ${B}H${L + rx}A${rx} ${ry} 0 0 1 ${L} ${B - ry}V${T + ry}A${rx} ${ry} 0 0 1 ${L + rx} ${T}Z`;
    base.style.clipPath = `path(evenodd,"${d}")`;
  }
  function tick(now) {
    raf = 0; let dt = Math.min(.04, (now - last) / 1000 || .016); last = now;
    const tx = drag?.on ? soft(drag.p - w / 2 - drag.off) : sel * w, tl = drag?.on || drag?.held ? 1 : 0;
    const [k, c] = drag?.on ? [900, 52] : [330, 27];
    for (const step = .004; dt > 0; dt -= step) { const q = Math.min(step, dt); v += (k * (tx - x) - c * v) * q; x += v * q; lv += (420 * (tl - l) - 26 * lv) * q; l += lv * q; }
    if (!drag && Math.abs(tx - x) < .2 && Math.abs(v) < 4 && Math.abs(l) < .004 && Math.abs(lv) < .05) { x = tx; v = l = lv = 0; paint(); return; }
    paint(); raf = requestAnimationFrame(tick);
  }
  const run = () => { if (still.matches) { x = drag?.on ? soft(drag.p - w / 2 - drag.off) : sel * w; v = l = lv = 0; paint(); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  const pos = e => e.clientX - bar.getBoundingClientRect().left - 4;
  bar.addEventListener('pointerdown', e => {
    if (drag || !e.isPrimary || e.button) return; measure(); if (!W) return;
    const p = pos(e), on = p >= x && p <= x + w; drag = { id: e.pointerId, p, p0: p, off: on ? p - x - w / 2 : 0, held: on, on: false }; run();
  });
  addEventListener('pointermove', e => {
    if (e.pointerId !== drag?.id) return; drag.p = pos(e);
    if (!drag.on && Math.abs(drag.p - drag.p0) > 6) { drag.on = true; try { bar.setPointerCapture(drag.id); } catch { /* parmak kalkmış */ } }
    if (drag.on) run();
  });
  const end = ok => e => {
    if (e.pointerId !== drag?.id) return; const d = drag; drag = null;
    if (d.on) { mute = Date.now() + 350; if (ok) { d.p = pos(e); const i = clamp(Math.floor((d.p - d.off) / w), 0, n - 1); if (i !== sel) { api.select(i); pick(items[i][0]); } } }
    run();
  };
  addEventListener('pointerup', end(true)); addEventListener('pointercancel', end(false));
  new ResizeObserver(measure).observe(bar);

  const api = {
    select(i) { sel = i; btns.forEach((b, j) => { b.classList.toggle('on', i === j); b.setAttribute('aria-current', i === j ? 'page' : 'false'); }); measure(); if (!shown && W) { shown = true; x = sel * w; paint(); } else if (W) run(); },
  };
  return api;
}
