// Yılbaşı gecesi: son on saniyede geri sayım, sonra havai fişekler. Hangi kış teması açıksa onun üstünde oynar.
// Dokunduğun yerde de bir tane patlar, alt çubuğa dokununca gösteri biter. Kendi döngüsü vardır, yaklaşık yarım dakika sonra tamamen kalkar.
import { h, clamp } from '../util.js';
import { canvas, halo, still } from './ortak.js';

const COL = [['255,206,120', '255,240,196'], ['255,110,96', '255,196,150'], ['110,226,190', '214,255,236'], ['140,164,255', '222,230,255'], ['240,130,220', '255,214,240'], ['255,170,80', '255,236,170'], ['240,244,255', '255,214,140']], LONG = 26000;
let flash;
export class Fireworks {
  constructor(root) { this.root = root; this.tick = this.tick.bind(this); this.tap = this.tap.bind(this); }
  play(year, count = 0) { // count: kaçtan geri sayılsın
    this.end(); const W = this.W = this.root.clientWidth, H = this.H = this.root.clientHeight, q = this.q = Math.min(1.5, devicePixelRatio || 1); this.c = h('canvas.havai', { 'aria-hidden': 'true' }); this.c.width = W * q; this.c.height = H * q; this.x = this.c.getContext('2d'); this.x.lineCap = 'round'; this.txt = h('div.yilbasi', { role: 'status' }); this.root.append(this.c, this.txt); this.root.classList.add('gosteri'); this.on = true; this.year = year; this.count = count; this.t0 = 0; this.R = []; this.B = [];
    if (count) this.number(); else this.greet(); addEventListener('pointerdown', this.tap, { passive: true, capture: true }); if (!still.matches) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); }
  }
  number() { if (!this.on) return; if (!this.count) return this.greet(); this.txt.replaceChildren(h('b.say', String(this.count--))); this.to = setTimeout(() => this.number(), 1000); }
  greet() { this.t0 = performance.now(); this.next = 0; this.txt.replaceChildren(h('b', 'Mutlu Yıllar'), h('span', String(this.year)), h('small', 'Bol kitaplı bir yıl olsun')); this.onstart?.(); this.to = setTimeout(() => { this.txt?.classList.add('git'); this.root.classList.remove('gosteri'); this.to = setTimeout(() => this.end(), 1500); }, LONG + 1500); }
  end() { if (!this.on) return; this.on = false; clearTimeout(this.to); cancelAnimationFrame(this.raf); removeEventListener('pointerdown', this.tap, { capture: true }); this.c.remove(); this.txt.remove(); this.root.classList.remove('gosteri'); this.c = this.x = this.txt = null; this.onend?.(); }
  tap(e) { if (e.target.closest?.('.dock')) return this.end(); if (!this.t0 || !this.on || still.matches) return; const r = this.root.getBoundingClientRect(); if (this.B.length < 9) this.burst(e.clientX - r.left, e.clientY - r.top); }
  rocket(big) { const { W, H } = this, x = W * (.16 + Math.random() * .68), y = H * (.1 + Math.random() * .34), t = .95 + Math.random() * .35; this.R.push({ x: W * (.35 + Math.random() * .3), y: H * .9, tx: x, ty: y, t: 0, d: t, big, w: Math.random() * 6.28 }); }
  burst(x, y, kind = ['top', 'top', 'sogut', 'halka', 'kalp', 'cift'][Math.random() * 6 | 0]) {
    const [a, b] = COL[Math.random() * COL.length | 0], mk = (n, v, c, life, g, drag, f) => { const P = []; for (let i = 0; i < n; i++) { const [u, w, m = 1] = f(i, n); P.push({ x, y, px: x, py: y, vx: u * v, vy: w * v, l: life * (.75 + Math.random() * .4) * m }); } this.B.push({ P, c, g, drag, life, age: 0, x, y, tw: kind === 'sogut' || Math.random() < .3 }); };
    const ball = () => { const t = Math.random() * 6.283, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), s = .86 + Math.random() * .14; return [Math.cos(t) * r * s, Math.sin(t) * r * s]; }, ring = (i, n) => [Math.cos(i / n * 6.283), Math.sin(i / n * 6.283)];
    if (kind === 'sogut') mk(76, 205, '255,196,104', 2.5, 62, 1.35, ball); else if (kind === 'halka') { mk(40, 235, a, 1.5, 58, 1.7, ring); mk(34, 110, b, 1.3, 58, 1.7, ball); }
    else if (kind === 'kalp') mk(58, 12.6, '255,112,130', 1.9, 42, 1.6, (i, n) => { const t = i / n * 6.283; return [16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; });
    else if (kind === 'cift') { mk(56, 260, a, 1.6, 60, 1.75, ball); mk(30, 130, b, 1.5, 60, 1.75, ball); } else mk(84, 250, a, 1.7, 60, 1.7, ball);
  }
  tick(now) {
    if (!this.on) return; const dt = clamp((now - this.last) / 1000, .001, .04), { x, q, W, H } = this; this.last = now;
    if (this.t0) { const t = now - this.t0; if (t < LONG && now > this.next) { const finale = t < 2500 || t > LONG - 5000; this.rocket(); if (finale) this.rocket(); this.next = now + (finale ? 420 : 800 + Math.random() * 900); } }
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 1; x.fillStyle = `rgba(0,0,0,${1 - Math.exp(-dt * 9)})`; x.fillRect(0, 0, W * q, H * q); x.globalCompositeOperation = 'lighter'; x.setTransform(q, 0, 0, q, 0, 0);
    this.R = this.R.filter(r => { const a = r.t; r.t = Math.min(1, r.t + dt / r.d); const e = v => 1 - (1 - v) ** 2.2, X = v => r.x + (r.tx - r.x) * e(v) + Math.sin(v * 9 + r.w) * 2.4, Y = v => r.y + (r.ty - r.y) * e(v); x.globalAlpha = .85 * (1 - r.t * .5); x.strokeStyle = 'rgb(255,214,150)'; x.lineWidth = 1.8; x.beginPath(); x.moveTo(X(a), Y(a)); x.lineTo(X(r.t), Y(r.t)); x.stroke(); if (r.t < 1) return true; this.burst(r.tx, r.ty); return false; });
    flash ||= (() => { const c = canvas(128, 128); halo(c.getContext('2d'), 64, 64, 64, '255,236,206', 1); return c; })();
    this.B = this.B.filter(b => {
      b.age += dt; const k = Math.exp(-b.drag * dt); if (b.age < .3) { const s = 170 * (.5 + b.age * 2.2); x.globalAlpha = .55 * (1 - b.age / .3); x.drawImage(flash, b.x - s, b.y - s, 2 * s, 2 * s); }
      const L = [[], [], []]; for (const p of b.P) { p.l -= dt; if (p.l <= 0) continue; p.px = p.x; p.py = p.y; p.vx *= k; p.vy = p.vy * k + b.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (b.tw && p.l < b.life * .45 && Math.random() < .45) continue; L[Math.min(2, p.l / b.life * 3 | 0)].push(p); }
      L.forEach((Q, i) => { if (!Q.length) return; x.globalAlpha = [.42, .8, 1][i]; x.strokeStyle = i === 2 && b.age < .22 ? 'rgb(255,250,238)' : `rgb(${b.c})`; x.lineWidth = [1.1, 1.6, 2.1][i]; x.beginPath(); for (const p of Q) { x.moveTo(p.px, p.py); x.lineTo(p.x + .01, p.y); } x.stroke(); }); return b.age < b.life * 1.2;
    });
    this.raf = requestAnimationFrame(this.tick);
  }
}
