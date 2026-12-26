// Sayfa çevirme motoru: üç yaprak (önceki, şimdiki, sonraki) + kaydırma / kıvrılma / anında geçiş.
import { h, clamp } from './util.js';

const ease = t => 1 - (1 - t) ** 3;
class Leaf {
  constructor() {
    this.hd = h('div.lhd'); this.body = h('div.lbd'); this.ft = h('div.lft', h('span'), h('span')); this.bm = h('div.rib');
    this.el = h('div.leaf', this.body, this.hd, this.ft, this.bm); this.loc = null; this.req = 0;
  }
}
export class Pager {
  // src: fill(leaf, loc) → çözülmüş konum | step(loc, dir) → konum | null
  constructor(root, src, { mode, onSettle, onEdge }) {
    Object.assign(this, { root, src, mode, onSettle, onEdge });
    this.L = [new Leaf(), new Leaf(), new Leaf()]; // [önceki, şimdiki, sonraki]
    this.flap = h('div.flap'); this.shade = h('div.shade');
    root.replaceChildren(...this.L.map(l => l.el), this.shade, this.flap);
    this.ready = [null, null, null]; this.gen = 0; this.q = Promise.resolve(); this.pending = 0;
  }
  get cur() { return this.L[1]; }
  measure() { this.W = this.root.clientWidth; this.H = this.root.clientHeight; }
  async go(loc) {
    const g = ++this.gen; this.L.forEach(l => l.req++); this.stop(); this.measure();
    const r = await this.src.fill(this.cur, loc, () => g === this.gen); if (g !== this.gen) return;
    this.cur.loc = r; this.rest(); this.prep(2); this.prep(0); this.onSettle(this.cur, false);
    return r;
  }
  prep(i) {
    const g = this.gen, l = this.L[i], from = this.cur.loc, rq = ++l.req, live = () => g === this.gen && rq === l.req; l.loc = null; l.ok = false;
    return this.ready[i] = (async () => {
      const n = await this.src.step(from, i - 1); if (!live()) return;
      if (!n) { l.ok = true; return; }
      const r = await this.src.fill(l, n, live); if (!live() || !r) return;
      l.loc = r; l.ok = true;
    })().catch(e => { console.error(e); });
  }
  rest() {
    this.root.classList.remove('mv');
    this.flap.style.display = this.shade.style.display = 'none';
    this.L.forEach((l, i) => { const s = l.el.style; s.clipPath = ''; s.zIndex = i === 1 ? 2 : 1; s.transform = i === 1 ? 'none' : `translate3d(${(i - 1) * (this.W + 8)}px,0,0)`; s.boxShadow = ''; l.el.classList.toggle('cur', i === 1); });
  }
  draw(dir, t) {
    this.root.classList.add('mv');
    const W = this.W, [p, c, n] = this.L;
    if (this.mode !== 'curl') {
      const o = dir > 0 ? n : p; c.el.style.transform = `translate3d(${-dir * t * W}px,0,0)`; o.el.style.transform = `translate3d(${dir * (1 - t) * W}px,0,0)`; o.el.style.boxShadow = c.el.style.boxShadow = '0 0 18px rgba(0,0,0,.18)'; return;
    }
    const top = dir > 0 ? c : p, bot = dir > 0 ? n : c, k = dir > 0 ? t : 1 - t;
    top.el.style.zIndex = 3; bot.el.style.zIndex = 1; top.el.style.transform = bot.el.style.transform = 'translate3d(0,0,0)';
    this.curl(top.el, k);
  }
  curl(top, t) {
    const W = this.W, H = this.H, f = this.flap.style, sh = this.shade.style;
    if (t <= .001) { top.style.clipPath = ''; f.display = sh.display = 'none'; return; }
    const cx = W, cy = H, px = W - 2 * W * t, py = H - Math.sin(Math.PI * Math.min(1, t * 1.15)) * H * .1;
    let nx = cx - px, ny = cy - py; const D = Math.hypot(nx, ny); nx /= D; ny /= D;
    const mx = (cx + px) / 2, my = (cy + py) / 2, d = (x, y) => (x - mx) * nx + (y - my) * ny;
    const cut = keep => { const P = [[0, 0], [W, 0], [W, H], [0, H]], o = []; P.forEach((a, i) => { const b = P[(i + 1) % 4], da = d(...a) * keep, db = d(...b) * keep; if (da >= 0) o.push(a); if (da * db < 0) { const q = da / (da - db); o.push([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]); } }); return o.length > 2 ? `polygon(${o.map(q => q[0].toFixed(1) + 'px ' + q[1].toFixed(1) + 'px').join(',')})` : 'polygon(0 0,0 0,0 0)'; };
    top.style.clipPath = cut(-1);
    const ang = Math.atan2(nx, -ny) * 180 / Math.PI, len = Math.abs(W * nx) + Math.abs(H * ny), s0 = len / 2 + (mx - W / 2) * nx + (my - H / 2) * ny, far = D / 2;
    const st = (o, c) => `${c} ${(s0 + o).toFixed(1)}px`, a = Math.min(1, t * 3) * Math.min(1, (1 - t) * 4);
    f.display = sh.display = 'block';
    f.clipPath = cut(1); const mn = mx * nx + my * ny;
    f.transform = `matrix(${1 - 2 * nx * nx},${-2 * nx * ny},${-2 * nx * ny},${1 - 2 * ny * ny},${2 * mn * nx},${2 * mn * ny})`;
    f.backgroundImage = `linear-gradient(${ang}deg,${st(0, 'rgba(0,0,0,.26)')},${st(far * .16, 'rgba(0,0,0,.05)')},${st(far * .38, 'rgba(255,255,255,.16)')},${st(far * .72, 'rgba(0,0,0,.03)')},${st(far, 'rgba(0,0,0,.13)')})`;
    sh.backgroundImage = `linear-gradient(${ang}deg,${st(-1, 'transparent')},${st(0, `rgba(0,0,0,${.34 * a})`)},${st(14 + far * .22, `rgba(0,0,0,${.09 * a})`)},${st(30 + far * .5, 'transparent')})`;
  }
  isReady(dir) { return this.L[dir + 1].ok; }
  hasNext(dir) { return !!this.L[dir + 1].loc; }
  animate(dir, a, b, ms) {
    return new Promise(res => {
      const t0 = performance.now(); let raf;
      const end = () => { cancelAnimationFrame(raf); this.anim = null; this.draw(dir, b); res(); };
      this.anim = { end };
      const f = now => { const x = clamp((now - t0) / ms, 0, 1); if (x >= 1) return end(); this.draw(dir, a + (b - a) * ease(x)); raf = requestAnimationFrame(f); };
      raf = requestAnimationFrame(f);
    });
  }
  stop() { this.anim?.end(); }
  turn(dir, from = 0) {
    this.stop(); this.pending++;
    return this.q = this.q.then(async () => {
      const g = this.gen; this.pending--;
      await this.ready[dir + 1]; if (g !== this.gen) return;
      if (!this.L[dir + 1].loc) { if (from) await this.animate(dir, from, 0, 180); this.rest(); this.onEdge?.(dir); return; }
      const still = this.mode === 'none' || matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!still && !this.pending) await this.animate(dir, from, 1, (this.mode === 'curl' ? 460 : 300) * (1 - from * .6));
      if (g !== this.gen) return;
      const L = this.L; if (dir > 0) L.push(L.shift()); else L.unshift(L.pop());
      const keep = 1 - dir; this.L[keep].ok = true; this.ready[keep] = null;
      this.rest(); this.prep(dir + 1); this.onSettle(this.cur, true);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.cur.body.animate?.([{ opacity: .72, transform: `translateX(${dir * 10}px)` }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' });
    }).catch(e => console.error(e));
  }
  cancel(dir, t) { const g = this.gen; return this.animate(dir, t, 0, 200).then(() => { if (g === this.gen) this.rest(); }); }
}
