// Sıvı cam parçalar: sekmeler, sürgüler ve basınca esneyen düğmeler. Hepsi aynı yaylı fiziği kullanır.

// ---- sekmeler: mercek parmağı takip eder, bırakıldığı sekme açılır. Dokunma ayrıca çalışır.
import { h, icon, clamp } from './util.js';

export function liquidTabs(bar, items, pick, { pad = 4, r = 28 } = {}) {
  const n = items.length, layer = () => h('div.tl', { 'aria-hidden': 'true' }, items.map(([, i, l]) => h('span', i && icon(i), l)));
  const base = layer(), inner = layer(), lens = h('div.lens', inner), shadow = h('div.lsh');
  const btns = items.map(([k, , l], i) => h('button', { type: 'button', 'data-k': k, 'aria-label': l, onclick: () => { if (Date.now() > mute) pick(items[i][0]); } }));
  bar.style.setProperty('--n', n); bar.style.setProperty('--pd', pad + 'px'); bar.style.setProperty('--rr', r + 'px');
  bar.append(base, shadow, lens, ...btns);

  let W = 0, H = 0, w = 0, sel = 0, x = 0, v = 0, l = 0, lv = 0, raf = 0, last = 0, mute = 0, drag = null, shown = false;
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const measure = () => { const a = bar.clientWidth - 2 * pad, b = bar.clientHeight - 2 * pad; if (a <= 0 || (a === W && b === H)) return; W = a; H = b; w = W / n; inner.style.width = W + 'px'; x = sel * w; v = 0; paint(); };
  // Kenardan taşınca lastik gibi direnir
  const soft = p => { const M = W - w, g = d => 16 * (1 - 1 / (d / 40 + 1)); return p < 0 ? -g(-p) : p > M ? M + g(p - M) : p; };

  function paint() {
    const s = clamp(Math.abs(v) / 2600, 0, .2), sx = (1 + .1 * l) * (1 + s), sy = (1 + .2 * l) * (1 - s * .75), z = 1 + .16 * l;
    const t = `translate3d(${x}px,0,0) scale(${sx},${sy})`; lens.style.transform = t; shadow.style.transform = t; shadow.style.opacity = clamp(l, 0, 1);
    lens.style.setProperty('--l', clamp(l, 0, 1).toFixed(3));
    // İçteki kopya, mercek nereye giderse gitsin çubukla hizalı kalır
    inner.style.transformOrigin = `${x + w / 2}px 50%`; inner.style.transform = `translate3d(${-x}px,0,0) scale(${z / sx},${z / sy})`;
    // Alttaki yazılardan merceğin kapladığı yer kesilir, çift görünmez
    const cx = x + w / 2, hx = w / 2 * sx, hy = H / 2 * sy, ry = Math.min(r * sy, hy), rx = Math.min(r * sx, hx), L = cx - hx, R = cx + hx, T = H / 2 - hy, B = H / 2 + hy;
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

  const pos = e => e.clientX - bar.getBoundingClientRect().left - pad;
  bar.addEventListener('pointerdown', e => {
    if (drag || !e.isPrimary || e.button) return; measure(); if (!W) return;
    const p = pos(e), on = p >= x && p <= x + w; drag = { id: e.pointerId, p, p0: p, off: on ? p - x - w / 2 : 0, held: on, on: false }; run();
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel);
  });
  const move = e => {
    if (e.pointerId !== drag?.id) return; drag.p = pos(e);
    if (!drag.on && Math.abs(drag.p - drag.p0) > 6) { drag.on = true; try { bar.setPointerCapture(drag.id); } catch { /* parmak kalkmış */ } }
    if (drag.on) run();
  };
  const end = ok => e => {
    if (e.pointerId !== drag?.id) return; const d = drag; drag = null; removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel);
    if (d.on) { mute = Date.now() + 350; if (ok) { d.p = pos(e); const i = clamp(Math.floor((d.p - d.off) / w), 0, n - 1); if (i !== sel) { api.select(i); pick(items[i][0]); } } }
    run();
  };
  const up = end(true), cancel = end(false);
  new ResizeObserver(measure).observe(bar);

  const api = {
    select(i) { sel = i; btns.forEach((b, j) => { b.classList.toggle('on', i === j); b.setAttribute('aria-current', i === j ? 'page' : 'false'); }); measure(); if (!shown && W) { shown = true; x = sel * w; paint(); } else if (W) run(); },
  };
  return api;
}

// Panellerdeki küçük sekme çubukları
export function liquidSeg(items, cur, pick) {
  const el = h('div.seg'), t = liquidTabs(el, items.map(([k, l]) => [k, null, l]), k => { t.select(items.findIndex(i => i[0] === k)); pick(k); }, { pad: 3, r: 18 });
  t.select(Math.max(0, items.findIndex(i => i[0] === cur))); return el;
}

// ---- sürgü: basınca düğme cama dönüşür, içinden çubuk büyümüş görünür, hızlanınca uzar
export function liquidRange(input, cls = '') {
  const K = 38, inner = h('i.lt'), knob = h('div.lk', inner), track = h('i.lt'), el = h('div.lr' + (cls ? '.' + cls : ''), track, knob, input);
  let W = 0, x = 0, v = 0, l = 0, lv = 0, raf = 0, last = 0, drag = null, first = true;
  const still = matchMedia('(prefers-reduced-motion:reduce)'), lo = () => +input.min, hi = () => +input.max, goal = () => (input.value - lo()) / (hi() - lo() || 1) * Math.max(0, W - K);
  function paint() {
    const s = clamp(Math.abs(v) / 2400, 0, .28), sx = (1 + .3 * l) * (1 + s), sy = (1 + .42 * l) * (1 - s * .6), z = 1 + .35 * l;
    knob.style.transform = `translate3d(${x}px,0,0) scale(${sx},${sy})`; knob.style.setProperty('--l', clamp(l, 0, 1).toFixed(3));
    inner.style.transformOrigin = `${x + K / 2}px 50%`; inner.style.transform = `translate3d(${-x}px,0,0) scale(${z / sx},${z / sy})`; el.style.setProperty('--f', x + K / 2 + 'px');
  }
  function tick(now) {
    raf = 0; let dt = Math.min(.04, (now - last) / 1000 || .016); last = now; const tx = goal() + (drag?.over || 0), tl = drag ? 1 : 0, [k, c] = drag ? [1100, 50] : [420, 26];
    for (const step = .004; dt > 0; dt -= step) { const q = Math.min(step, dt); v += (k * (tx - x) - c * v) * q; x += v * q; lv += (460 * (tl - l) - 24 * lv) * q; l += lv * q; }
    if (!drag && Math.abs(tx - x) < .2 && Math.abs(v) < 4 && Math.abs(l) < .004 && Math.abs(lv) < .05) { x = tx; v = l = lv = 0; paint(); return; }
    paint(); raf = requestAnimationFrame(tick);
  }
  const run = () => { if (!W) return; if (still.matches || first) { first = false; x = goal(); v = l = lv = 0; paint(); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const set = p => { // p: düğmenin sol kenarı
    const M = W - K; if (M <= 0) return;
    const q = clamp(p, 0, M), st = +input.step || 1, val = clamp(Math.round((q / M * (hi() - lo())) / st) * st + lo(), lo(), hi()), d = p - q;
    drag.over = Math.sign(d) * 10 * (1 - 1 / (Math.abs(d) / 40 + 1)); if (val !== +input.value) { input.value = val; input.dispatchEvent(new Event('input', { bubbles: true })); } run();
  };
  const posX = clientX => { const r = el.getBoundingClientRect(); return r.width ? (clientX - r.left) * (W / r.width) : 0; };
  const measure = () => { const a = el.clientWidth; if (!a || a === W) return; W = a; inner.style.width = W + 'px'; x = goal(); v = 0; first = false; paint(); };
  const onBlur = () => finish(false);
  const finish = (commit = true) => {
    if (!drag) return; const d = drag; drag = null;
    if (d.type === 'touch') {
      removeEventListener('touchmove', tMove); removeEventListener('touchend', tEnd); removeEventListener('touchcancel', tCancel);
    } else {
      removeEventListener('pointermove', pMove); removeEventListener('pointerup', pEnd); removeEventListener('pointercancel', pCancel);
    }
    removeEventListener('blur', onBlur);
    if (commit) input.dispatchEvent(new Event('change', { bubbles: true }));
    run();
  };
  const start = (type, id, clientX) => {
    measure(); if (!W) return false;
    if (drag) finish(false);
    const p = posX(clientX), on = p > x - 8 && p < x + K + 8;
    drag = { type, id, off: on ? p - x : K / 2, over: 0 };
    addEventListener('blur', onBlur);
    if (on) run(); else set(p - K / 2);
    return true;
  };
  const pMove = e => { if (drag?.type === 'pointer' && e.pointerId === drag.id) set(posX(e.clientX) - drag.off); };
  const pEnd = e => { if (drag?.type === 'pointer' && e.pointerId === drag.id) finish(true); };
  const pCancel = e => { if (drag?.type === 'pointer' && e.pointerId === drag.id) finish(false); };
  const findTouch = list => { for (const t of list) if (t.identifier === drag?.id) return t; return null; };
  const tMove = e => { const t = drag?.type === 'touch' && findTouch(e.touches); if (!t) return; e.preventDefault(); set(posX(t.clientX) - drag.off); };
  const tEnd = e => { if (drag?.type === 'touch' && findTouch(e.changedTouches)) finish(true); };
  const tCancel = e => { if (drag?.type === 'touch' && findTouch(e.changedTouches)) finish(false); };
  el.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    if (!start('touch', t.identifier, t.clientX)) return;
    e.preventDefault();
    addEventListener('touchmove', tMove, { passive: false });
    addEventListener('touchend', tEnd);
    addEventListener('touchcancel', tCancel);
  }, { passive: false });
  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || !e.isPrimary || e.button) return;
    if (!start('pointer', e.pointerId, e.clientX)) return;
    e.preventDefault();
    addEventListener('pointermove', pMove);
    addEventListener('pointerup', pEnd);
    addEventListener('pointercancel', pCancel);
  });
  input.addEventListener('input', () => drag || run()); input.sync = () => { if (!drag) run(); };
  new ResizeObserver(measure).observe(el);
  return el;
}

// ---- cam düğmeler: basınca şişer, parmağa doğru esner, bırakınca sallanarak yerine oturur
const PRESS = '.orb,.aisend,.aitog,.aichips button,.cite,.pill,.addb,.rnd,.ring,.btn,.backpill,.selbar,.choice button,.fonts button,.papers button,.turns button,.themes button,.temalar button,.pil,.pics button,.alinti,.yilk,.birak';
export function liquidPress(root = document) {
  const still = matchMedia('(prefers-reduced-motion:reduce)'), live = new Set(); let raf = 0, last = 0;
  const tick = now => {
    raf = 0; const dt0 = Math.min(.04, (now - last) / 1000 || .016); last = now;
    for (const s of live) {
      const t = s.on ? [s.dx, s.dy, 1] : [0, 0, 0], [k, c] = s.on ? [420, 26] : [330, 13];
      for (let dt = dt0; dt > 0; dt -= .004) { const q = Math.min(.004, dt); for (let i = 0; i < 3; i++) { s.v[i] += (k * (t[i] - s.p[i]) - c * s.v[i]) * q; s.p[i] += s.v[i] * q; } }
      const [x, y, l] = s.p, ax = Math.abs(x) / s.w, ay = Math.abs(y) / s.h, st = s.el.style;
      if (!s.on && Math.abs(x) + Math.abs(y) < .15 && Math.abs(l) < .006 && Math.abs(s.v[2]) < .06) { st.translate = st.scale = ''; s.el.style.setProperty('--pl', 0); live.delete(s); continue; }
      st.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`; const g = s.grow * l; st.scale = `${(1 + g + ax * .9 - ay * .35).toFixed(4)} ${(1 + g * s.w / Math.max(s.w, s.h * 2.4) + ay * .9 - ax * .35).toFixed(4)}`; st.setProperty('--pl', clamp(l, 0, 1).toFixed(3));
    }
    if (live.size) raf = requestAnimationFrame(tick);
  };
  root.addEventListener('pointerdown', e => {
    const el = e.target.closest?.(PRESS); if (!el || still.matches || !e.isPrimary) return; const r = el.getBoundingClientRect(); if (!r.width) return;
    let s = [...live].find(q => q.el === el); if (!s) { s = { el, p: [0, 0, 0], v: [0, 0, 0] }; live.add(s); }
    Object.assign(s, { on: true, dx: 0, dy: 0, w: r.width, h: r.height, grow: Math.min(.12, 9 / Math.max(r.width, r.height)) }); el.classList.add('lqp');
    const at = q => { el.style.setProperty('--px', q.clientX - r.left + 'px'); el.style.setProperty('--py', q.clientY - r.top + 'px'); }; at(e);
    const soft = d => Math.sign(d) * 11 * (1 - 1 / (Math.abs(d) / 55 + 1)), move = q => { if (q.pointerId !== e.pointerId) return; s.dx = soft(q.clientX - e.clientX); s.dy = soft(q.clientY - e.clientY); at(q); };
    const end = q => { if (q.pointerId !== e.pointerId) return; s.on = false; removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }, { passive: true });

  let glassRaf = 0, glassAt = null;
  const paintGlass = () => {
    glassRaf = 0; if (!glassAt) return;
    const { el, x, y } = glassAt, r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    el.style.setProperty('--gx', `${clamp((x - r.left) / r.width * 100, 0, 100)}%`);
    el.style.setProperty('--gy', `${clamp((y - r.top) / r.height * 100, 0, 100)}%`);
  };
  root.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || still.matches) return;
    const el = e.target.closest?.('.glass'); if (!el) return;
    glassAt = { el, x: e.clientX, y: e.clientY };
    if (!glassRaf) glassRaf = requestAnimationFrame(paintGlass);
  }, { passive: true });
}
// Kart camı: bulanık zemin, kenarda ışığı kıran halka. Resimleri kış motoru doldurur, kış dışında gerçek bulanıklık kullanılır
export const cam = () => h('u.cam', { 'aria-hidden': 'true' }, h('img', { alt: '' }), h('s', h('img', { alt: '' })));
