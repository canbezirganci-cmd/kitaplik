// Kış temalarının ortak parçaları: gürültü, çizim yardımcıları ve alt çubuğun silinebilen yüzeyi.
import { clamp } from '../util.js';

export const rng = s => () => (s = (s * 48271) % 2147483647) / 2147483647;
export const ease = t => t * t * (3 - 2 * t), step = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
export function noise1(seed) { const R = rng(seed), g = Float32Array.from({ length: 256 }, () => R() * 2 - 1); return x => { const i = Math.floor(x), t = ease(x - i); return g[i & 255] * (1 - t) + g[(i + 1) & 255] * t; }; }
export function noise2(seed) { const R = rng(seed), g = Float32Array.from({ length: 4096 }, () => R() * 2 - 1), at = (x, y) => g[(y & 63) * 64 + (x & 63)]; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = ease(x - i), t = ease(y - j); return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t; }; }
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
export const still = matchMedia('(prefers-reduced-motion:reduce)');
// 0…1 arası renk geçişi, 256 adımlık tabloya dökülür (nokta başına dizi üretmek telefonu yorar)
export const ramp = f => { const t = new Uint8ClampedArray(768); for (let i = 0; i < 256; i++) t.set(f(i / 255), i * 3); return t; };
export const blobUrl = c => new Promise(r => c.toBlob(b => r(b ? URL.createObjectURL(b) : ''), 'image/png'));
// Yuvarlak kutunun sınırına içeriden uzaklık (dışarıda eksi)
export const inside = ({ x, y, w, h, r }, px, py) => { const dx = Math.abs(px - x - w / 2) - w / 2 + r, dy = Math.abs(py - y - h / 2) - h / 2 + r; return r - Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - Math.min(Math.max(dx, dy), 0); };

// ---- alt çubuğun yüzeyi: her noktada bir kalınlık (H) ve ulaşacağı hal (T) tutulur. Temalar bunu kendi malzemesiyle boyar.
export class Surface {
  constructor(w, h, q) { // w, h: css pikseli, q: css pikseli başına nokta
    this.q = q; this.w = Math.round(w * q); this.h = Math.round(h * q); const n = this.w * this.h; this.H = new Float32Array(n); this.T = new Float32Array(n);
    this.c = canvas(this.w, this.h); this.x = this.c.getContext('2d'); this.im = this.x.createImageData(this.w, this.h); const R = rng(77); this.G = Float32Array.from({ length: n }, R);
  }
  rest = 25000; refill = .05; // silinen yer ne kadar sonra, ne hızla geri gelir
  // Değişen yerleri biriktirir, kare başına bir kez gölgelendirir
  mark(a, b, c, d) { const m = this.m; this.m = m ? [Math.min(m[0], a), Math.min(m[1], b), Math.max(m[2], c), Math.max(m[3], d)] : [a, b, c, d]; }
  flush() { if (this.m) { this.light(...this.m); this.m = null; } }
  depth(x, y, r = 9) { const q = this.q; let s = 0, n = 0; for (let j = (y - r) * q | 0; j < (y + r) * q; j += 3) for (let i = (x - r) * q | 0; i < (x + r) * q; i += 3) if (i >= 0 && j >= 0 && i < this.w && j < this.h) { s += this.H[j * this.w + i]; n++; } return n ? s / n : 0; }
  full() { this.H.set(this.T); this.light(); }
  // Parmağın bıraktığı ısı ya da ışık (E) bu bölgede söner; tau: saniye
  warm(x0, y0, x1, y1) { const g = this.hot; this.hot = g ? [Math.min(g[0], x0), Math.min(g[1], y0), Math.max(g[2], x1), Math.max(g[3], y1)] : [x0, y0, x1, y1]; }
  chill(dt, tau) { const hr = this.hot; if (!hr) return false; this.wait = (this.wait || 0) + dt; if (this.wait < .05) return true; const { E, w } = this, k = Math.exp(-this.wait / tau); this.wait = 0; /* saniyede 15 adım yeter */ let any = 0; for (let j = hr[1] | 0; j < hr[3]; j++) for (let i = hr[0] | 0; i < hr[2]; i++) { const o = j * w + i; if (E[o] > .015) { E[o] *= k; any = 1; } else E[o] = 0; } this.mark(...hr); if (!any) this.hot = null; return true; }
  // Sürme hızına göre uç kalınlığı: yavaşken ince çizer, hızlıyken geniş siler
  nib(dx, dy, tap, min, max) { const now = performance.now(), gap = now - (this.at || 0), sp = tap ? 0 : Math.hypot(dx, dy) / Math.max(8, gap) * 16; if (gap > 3) { this.at = now; this.r = tap ? min : (this.r || min) + (clamp(min + (sp - 9) * 1.5, min, max) - (this.r || min)) * .35; } return this.r; }
  cool() { return false; } // kendi canlandırması olan yüzeyler (köz, ışık izi) sürdükçe true döndürür
}
// ---- kar: eğimine göre ışık alır
export class Snow extends Surface {
  static grip = .42;
  // Kenarı yuvarlak bir kutunun üstüne kar yığ. cap: üstte ne kadar yükselir, drape: ne kadar sarkar, frost: camdaki buğu
  pile({ x, y, w, h, r }, { cap, drape, frost = 1, thick = 6.5, seed = 3 }) {
    const q = this.q, a1 = noise1(seed), b1 = noise1(seed + 9), n2 = noise2(seed + 4);
    for (let i = Math.max(0, Math.floor(x * q)); i < Math.min(this.w, (x + w) * q); i++) {
      const u = i / q - x, n = u < r ? (r - u) / r : u > w - r ? (u - w + r) / r : 0, flat = Math.sqrt(Math.max(0, 1 - n * n)), yt = y + r - r * flat;
      const end = Math.min(1, Math.sqrt(Math.min(u, w - u) / 9 + .02)), up = flat ** 1.5 * end * cap * (1 + .5 * a1(u / 31) + .2 * a1(u / 9 + 60)), dn = flat ** .7 * (.45 + .55 * end) * drape * (1 + .5 * b1(u / 27) + .24 * b1(u / 10 + 40)), top = yt - up, len = up + dn;
      for (let j = Math.max(0, Math.floor(top * q)); j < Math.min(this.h, (y + h) * q); j++) {
        const cy = j / q, v = (cy - top) / len, dome = v > 0 && v < 1 ? Math.sqrt(1 - (2 * v ** .82 - 1) ** 2) * thick * Math.min(1, len / 16) * (1 + .1 * n2(u / 11, cy / 9) + .03 * n2(u / 3, cy / 3)) : 0; let f = 0;
        if (frost && cy > yt) { const e = Math.min(cy - yt, y + h - cy, r - Math.hypot(Math.max(0, r - u, u - w + r), Math.max(0, y + r - cy, cy - (y + h - r)))); const wx = u + 5 * n2(u / 13, cy / 13), wy = cy + 5 * n2(u / 13 + 30, cy / 13), vein = (s, o) => (1 - Math.abs(n2(wx / s + o, wy / s + o))) ** 7; f = frost * step(0, 2.5, e) * (.42 + .16 * n2(u / 19, cy / 15 + 9) + .3 * vein(9, 0) + .24 * vein(4.6, 17) + .95 * Math.exp(-e / 4.5)); }
        const k = j * this.w + i; this.T[k] = Math.max(this.T[k], Math.cbrt(dome ** 3 + f ** 3));
      }
    }
  }
  light(x0 = 0, y0 = 0, x1 = this.w, y1 = this.h) { // verilen bölgeyi yeniden gölgelendir
    const { w, h, H, G, q } = this, d = this.im.data, s = q * .3; x0 = Math.max(1, x0 | 0); y0 = Math.max(1, y0 | 0); x1 = Math.min(w - 1, Math.ceil(x1)); y1 = Math.min(h - 1, Math.ceil(y1)); if (x1 <= x0 || y1 <= y0) return; const far = Math.round(2.5 * q);
    for (let y = y0; y < y1; y++) for (let x = x0, i = y * w + x; x < x1; x++, i++) {
      const v = H[i], o = i * 4, above = y > far ? H[i - far * w - (x > 2 ? 2 : 0)] : 0; if (v < .1 && above < .8) { d[o + 3] = 0; continue; }
      const nx = (H[i - 1] - H[i + 1]) * s, ny = (H[i - w] - H[i + w]) * s, k = 1 / Math.sqrt(nx * nx + ny * ny + 1), dif = (-.3 * nx - .72 * ny + .62) * k;
      let a = clamp((v - .12) / 1.75, 0, 1); a = a * a * (3 - 2 * a); const t = clamp(dif * 1.02 + .1, 0, 1), g = (G[i] - .5) * 6, warm = Math.max(0, ny * k) * 22;
      let r, gr, b; if (t < .55) { const m = t / .55; r = 120 + 108 * m; gr = 144 + 92 * m; b = 196 + 54 * m; } else { const m = Math.min(1, (t - .55) / .3); r = 228 + 27 * m; gr = 236 + 19 * m; b = 250 + 5 * m; }
      if (G[i] > .9965 && t > .5 && v > 1.5) r = gr = b = 262; r += g + warm; gr += g + warm * .45; b += g - warm * .2;
      const sh = clamp((above - v) * .11, 0, .42) * (1 - a), A = a + sh; d[o] = r * a / A; d[o + 1] = gr * a / A; d[o + 2] = b * a / A; d[o + 3] = A * 255; // sh: karın cama düşen gölgesi
    }
    this.x.putImageData(this.im, 0, 0, x0, y0, x1 - x0, y1 - y0);
  }
  // Parmak: altındakini kaldırır, bir kısmını kenara iter. Kaldırılan miktarı döndürür
  wipe(x, y, rx, ry, push = .2) {
    const { w, h, H, q } = this, X = x * q, Y = y * q, RX = rx * q, RY = ry * q, m = 1.42; let sum = 0; const x0 = Math.max(0, (X - RX * m) | 0), x1 = Math.min(w, X + RX * m), y0 = Math.max(0, (Y - RY * m) | 0), y1 = Math.min(h, Y + RY * m);
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const e = Math.hypot((i - X) / RX, (j - Y) / RY); if (e >= 1) continue; const k = j * w + i, cut = H[k] * (e < .72 ? 1 : 1 - step(.72, 1, e)); H[k] -= cut; sum += cut; }
    const add = Math.min(.7, sum / (RX * RY) * push); if (add > .02) for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const k = j * w + i; if (H[k] < 1.6) continue; /* buğu yığılmaz, yalnız kar */ const e = Math.hypot((i - X) / RX, (j - Y) / RY); if (e > .84 && e < m) H[k] = Math.min(9.5, H[k] + add * Math.sin((e - .84) / (m - .84) * Math.PI) * (.93 + .14 * this.G[k])); }
    this.mark(x0 - 2, y0 - 2, x1 + 2, y1 + 3 * q); return sum / (q * q);
  }
  rub(x, y, dx, dy, tap) { const rx = tap ? 13 : 23; return [this.wipe(x, y, rx, tap ? 14 : 36), rx]; }
  // Parmağın saçtığı parçacıklar: v kaldırılan miktar
  puff(v, x, y, vx, vy, r) { return v < 6 ? [] : Array.from({ length: Math.min(9, v / 60) + 1 | 0 }, () => { const a = Math.random() * 6.28, b = Math.random(); return { x: x + Math.cos(a) * r * b, y: y + Math.sin(a) * r * b, vx: clamp(vx, -260, 260) * (.25 + Math.random() * .5) + (Math.random() - .5) * 90, vy: clamp(vy, -200, 200) * .35 - 40 - Math.random() * 120, g: 520, r: .9 + Math.random() ** 2 * 3.1, a: .55 + Math.random() * .45, l: .45 + Math.random() * .5 }; }); }
  land(x, y, r = 3.2, amp = .8) { const { w, h, H, T, q } = this, X = x * q, Y = y * q, R = r * q; for (let j = Math.max(0, (Y - R) | 0); j < Math.min(h, Y + R); j++) for (let i = Math.max(0, (X - R) | 0); i < Math.min(w, X + R); i++) { const e = Math.hypot(i - X, j - Y) / R, k = j * w + i; if (e < 1 && T[k] > .3) H[k] = Math.min(Math.max(H[k], T[k] + .5), H[k] + amp * (1 - e * e)); } this.mark(X - R - 2, Y - R - 2, X + R + 2, Y + R + 3 * q); }
}

// ---- çizim
export function sheet2d(c, W, H, q) { c.width = Math.round(W * q); c.height = Math.round(H * q); const x = c.getContext('2d'); x.scale(q, q); return x; }
export const fillV = (x, y0, y1, stops) => { const g = x.createLinearGradient(0, y0, 0, y1); for (const [s, v] of stops) g.addColorStop(s, v); return g; };
export function stars(x, W, H, R, n, warm = .3) { for (let i = 0; i < n; i++) { x.globalAlpha = .12 + R() ** 3 * .6; x.fillStyle = R() < warm ? '#ffe2bd' : '#dbe6ff'; x.beginPath(); x.arc(R() * W, R() ** 1.5 * H, .35 + R() ** 4 * .9, 0, 7); x.fill(); } x.globalAlpha = 1; }
export function ridge(x, W, H, n1, y, amp, len, ph, top, bot) { x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W + 4; i += 4) x.lineTo(i, y - amp * n1(i / len + ph) - amp * .3 * n1(i / len * 3.1 + ph)); x.lineTo(W + 4, H); x.closePath(); x.fillStyle = fillV(x, y - amp, y + amp * 2.6, [[0, top], [1, bot]]); x.fill(); }
export function fog(x, W, y, r, v, a = .34) { x.fillStyle = fillV(x, y - r, y + r, [[0, `rgba(${v},0)`], [.6, `rgba(${v},${a})`], [1, `rgba(${v},0)`]]); x.fillRect(0, y - r, W, 2 * r); }
export function halo(x, px, py, r, c, a) { const g = x.createRadialGradient(px, py, 0, px, py, r); for (const [s, k] of [[0, 1], [.18, .62], [.4, .27], [.7, .07], [1, 0]]) g.addColorStop(s, `rgba(${c},${a * k})`); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); }
export function pine(x, px, py, H, body, snow, R, lights) {
  const n = Math.max(5, Math.round(H / 11)), th = H / n;
  x.fillStyle = body; x.fillRect(px - H * .018, py - H * .06, H * .036, H * .09);
  for (let i = 0; i < n; i++) {
    const k = i / n, y0 = py - H * .05 - H * .95 * k, y1 = y0 - th * 1.75, w = H * .235 * (1 - k) ** .86 + H * .012, m = 7;
    x.fillStyle = body; x.beginPath(); x.moveTo(px, y1); x.quadraticCurveTo(px + w * .34, y0 - th * .62, px + w, y0 + R() * th * .16);
    for (let j = 1; j < m; j++) { const t = 1 - 2 * j / m; x.lineTo(px + w * (t + .5 / m), y0 - th * .2 + (R() - .3) * th * .12); x.lineTo(px + w * t, y0 + th * (.1 + .16 * R())); }
    x.lineTo(px - w, y0 + R() * th * .16); x.quadraticCurveTo(px - w * .34, y0 - th * .62, px, y1); x.fill();
    for (const [d, a] of [[-1, 1], [1, .5]]) { x.globalAlpha = a; x.fillStyle = snow; x.beginPath(); x.moveTo(px, y1); x.quadraticCurveTo(px + d * w * .34, y0 - th * .62, px + d * w * .98, y0 + th * .02); x.quadraticCurveTo(px + d * w * .66, y0 - th * .1, px + d * w * .5, y0 - th * .17); x.quadraticCurveTo(px + d * w * .36, y0 - th * .1, px + d * w * .24, y0 - th * .42); x.quadraticCurveTo(px + d * w * .1, y0 - th * .4, px, y1 + th * .9); x.fill(); } x.globalAlpha = 1;
  }
  if (lights) for (let i = 0; i < n * 3; i++) { const k = R() * .92, w = H * .2 * (1 - k), lx = px + (R() * 2 - 1) * w, ly = py - H * .08 - H * .93 * k, c = ['255,196,110', '255,150,90', '255,226,170', '240,96,72'][i % 4], g = x.createRadialGradient(lx, ly, 0, lx, ly, 4.2); g.addColorStop(0, `rgba(${c},.95)`); g.addColorStop(.25, `rgba(${c},.5)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(lx - 5, ly - 5, 10, 10); }
}
