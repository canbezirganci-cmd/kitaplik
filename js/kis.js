// Kış teması: karlı gece manzarası, ışık zinciri, yağan kar ve parmakla silinen karlı alt çubuk.
// Yalnız kitaplıkta çalışır. Telefonu ısıtmamak için: kar saniyede 30 kare çizilir, kitap ya da panel
// açıkken, uygulama arka plandayken ve ekrana bir süre dokunulmayınca döngü tamamen durur.
import { $, h, clamp } from './util.js';
import { winter, setBack } from './settings.js';

const rng = s => () => (s = (s * 48271) % 2147483647) / 2147483647;
const ease = t => t * t * (3 - 2 * t), step = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
function noise1(seed) { const R = rng(seed), g = Float32Array.from({ length: 256 }, () => R() * 2 - 1); return x => { const i = Math.floor(x), t = ease(x - i); return g[i & 255] * (1 - t) + g[(i + 1) & 255] * t; }; }
function noise2(seed) { const R = rng(seed), g = Float32Array.from({ length: 4096 }, () => R() * 2 - 1), at = (x, y) => g[(y & 63) * 64 + (x & 63)]; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = ease(x - i), t = ease(y - j); return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t; }; }
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const still = matchMedia('(prefers-reduced-motion:reduce)');
export { winter };

// ---- kar yüzeyi: her noktanın kalınlığı tutulur, eğimine göre ışık alır
class Snow {
  constructor(w, h, q) { // w, h: css pikseli, q: css pikseli başına nokta
    this.q = q; this.w = Math.round(w * q); this.h = Math.round(h * q); const n = this.w * this.h; this.H = new Float32Array(n); this.T = new Float32Array(n);
    this.c = canvas(this.w, this.h); this.x = this.c.getContext('2d'); this.im = this.x.createImageData(this.w, this.h); const R = rng(77); this.G = Float32Array.from({ length: n }, R);
  }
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
  // Değişen yerleri biriktirir, kare başına bir kez gölgelendirir
  mark(a, b, c, d) { const m = this.m; this.m = m ? [Math.min(m[0], a), Math.min(m[1], b), Math.max(m[2], c), Math.max(m[3], d)] : [a, b, c, d]; }
  flush() { if (this.m) { this.light(...this.m); this.m = null; } }
  depth(x, y, r = 9) { const q = this.q; let s = 0, n = 0; for (let j = (y - r) * q | 0; j < (y + r) * q; j += 3) for (let i = (x - r) * q | 0; i < (x + r) * q; i += 3) if (i >= 0 && j >= 0 && i < this.w && j < this.h) { s += this.H[j * this.w + i]; n++; } return n ? s / n : 0; }
  // Parmak: altındakini kaldırır, bir kısmını kenara iter. Kaldırılan miktarı döndürür
  wipe(x, y, rx, ry, push = .2) {
    const { w, h, H, q } = this, X = x * q, Y = y * q, RX = rx * q, RY = ry * q, m = 1.42; let sum = 0; const x0 = Math.max(0, (X - RX * m) | 0), x1 = Math.min(w, X + RX * m), y0 = Math.max(0, (Y - RY * m) | 0), y1 = Math.min(h, Y + RY * m);
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const e = Math.hypot((i - X) / RX, (j - Y) / RY); if (e >= 1) continue; const k = j * w + i, cut = H[k] * (e < .72 ? 1 : 1 - step(.72, 1, e)); H[k] -= cut; sum += cut; }
    const add = Math.min(.7, sum / (RX * RY) * push); if (add > .02) for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const k = j * w + i; if (H[k] < 1.6) continue; /* buğu yığılmaz, yalnız kar */ const e = Math.hypot((i - X) / RX, (j - Y) / RY); if (e > .84 && e < m) H[k] = Math.min(9.5, H[k] + add * Math.sin((e - .84) / (m - .84) * Math.PI) * (.93 + .14 * this.G[k])); }
    this.mark(x0 - 2, y0 - 2, x1 + 2, y1 + 3 * q); return sum / (q * q);
  }
  land(x, y, r = 3.2, amp = .8) { const { w, h, H, T, q } = this, X = x * q, Y = y * q, R = r * q; for (let j = Math.max(0, (Y - R) | 0); j < Math.min(h, Y + R); j++) for (let i = Math.max(0, (X - R) | 0); i < Math.min(w, X + R); i++) { const e = Math.hypot(i - X, j - Y) / R, k = j * w + i; if (e < 1 && T[k] > .3) H[k] = Math.min(Math.max(H[k], T[k] + .5), H[k] + amp * (1 - e * e)); } this.mark(X - R - 2, Y - R - 2, X + R + 2, Y + R + 3 * q); }
}
const blobUrl = c => new Promise(r => c.toBlob(b => r(b ? URL.createObjectURL(b) : ''), 'image/png'));

// ---- manzara: bir kez çizilir, sonra yalnız durur
export const SCENE_END = '#1b2440';
function pine(x, px, py, H, body, snow, R, lights) {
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
function halo(x, px, py, r, c, a) { const g = x.createRadialGradient(px, py, 0, px, py, r); for (const [s, k] of [[0, 1], [.18, .62], [.4, .27], [.7, .07], [1, 0]]) g.addColorStop(s, `rgba(${c},${a * k})`); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); }
function cabin(x, X, Y, k) { // X, Y: sol alt köşe; pencerelerin yerini döndürür
  const P = (...p) => { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](X + a * k, Y - b * k)); x.closePath(); }, lin = (a, b, c, d, ...s) => { const g = x.createLinearGradient(X + a * k, Y - b * k, X + c * k, Y - d * k); s.forEach((v, i) => g.addColorStop(i / (s.length - 1), v)); return g; };
  // baca ve dumanı
  for (let i = 0; i < 26; i++) { const t = i / 25; halo(x, X + (74 + Math.sin(t * 4.6) * 7 * t + t * 20) * k, Y - (72 + t * 66) * k, (4 + t * 15) * k, '190,196,220', .085 * (1 - t) + .008); }
  P([69, 44], [79, 44], [79, 69], [69, 69]); x.fillStyle = lin(69, 0, 79, 0, '#4a3436', '#2c2230'); x.fill();
  // yan duvar, ön cephe
  P([36, 0], [96, 0], [96, 28], [36, 28]); x.fillStyle = lin(0, 28, 0, 0, '#2c1d1f', '#50321f'); x.fill();
  P([0, 0], [38, 0], [38, 28], [19, 54], [0, 28]); x.fillStyle = lin(0, 54, 0, 0, '#3a2523', '#6a4227'); x.fill();
  x.strokeStyle = 'rgba(15,8,10,.38)'; x.lineWidth = .7 * k; for (let b = 4.5; b < 28; b += 4.5) { x.beginPath(); x.moveTo(X, Y - b * k); x.lineTo(X + 96 * k, Y - b * k); x.stroke(); }
  // çatı karı: kalın, kenarı sarkık
  x.beginPath(); x.moveTo(X + 17 * k, Y - 59 * k); x.quadraticCurveTo(X + 20 * k, Y - 63 * k, X + 26 * k, Y - 62 * k); x.lineTo(X + 82 * k, Y - 61 * k); x.quadraticCurveTo(X + 88 * k, Y - 61 * k, X + 90 * k, Y - 56 * k); x.lineTo(X + 103 * k, Y - 29 * k); x.quadraticCurveTo(X + 104 * k, Y - 23 * k, X + 98 * k, Y - 24 * k);
  for (let i = 0; i < 6; i++) { const a = 98 - i * 10; x.quadraticCurveTo(X + (a - 4) * k, Y - (20.5 + (i % 2) * 2) * k, X + (a - 10) * k, Y - 25 * k); } x.closePath(); x.fillStyle = lin(20, 62, 60, 22, '#c3cfea', '#8b9cc6', '#6677a6'); x.fill();
  x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(X - 5 * k, Y - 25 * k); x.lineTo(X + 19 * k, Y - 58 * k); x.lineTo(X + 43 * k, Y - 25 * k); x.lineWidth = 7.5 * k; x.strokeStyle = lin(0, 60, 0, 22, '#dfe7f7', '#93a4cd'); x.stroke();
  P([67.5, 68], [80.5, 68], [80.5, 70.5], [67.5, 70.5]); x.lineWidth = 3 * k; x.strokeStyle = '#c9d4ec'; x.stroke();
  // pencereler
  const W = [[11, 7, 16, 17], [47, 8, 14, 13], [71, 8, 14, 13]]; for (const [a, b, w, hh] of W) { halo(x, X + (a + w / 2) * k, Y - (b + hh / 2) * k, 30 * k, '255,164,72', .5); P([a, b], [a + w, b], [a + w, b + hh], [a, b + hh]); x.fillStyle = lin(0, b + hh, 0, b, '#ffd994', '#ffb052'); x.fill(); x.strokeStyle = '#3a2119'; x.lineWidth = 1.5 * k; x.stroke(); x.lineWidth = .9 * k; x.beginPath(); x.moveTo(X + (a + w / 2) * k, Y - b * k); x.lineTo(X + (a + w / 2) * k, Y - (b + hh) * k); x.moveTo(X + a * k, Y - (b + hh * .55) * k); x.lineTo(X + (a + w) * k, Y - (b + hh * .55) * k); x.stroke(); x.beginPath(); x.moveTo(X + (a - .5) * k, Y - (b - .4) * k); x.lineTo(X + (a + w + .5) * k, Y - (b - .4) * k); x.lineWidth = 2 * k; x.strokeStyle = '#cfd9ef'; x.stroke(); }
  return W.map(([a, b, w, hh]) => [X + (a + w / 2) * k, Y - (b + hh / 2) * k]);
}
function scene(c, W, H, base) { // base: alt çubuğun üst kenarı
  const q = Math.min(2, devicePixelRatio || 1); c.width = Math.round(W * q); c.height = Math.round(H * q); const x = c.getContext('2d'); x.scale(q, q); const R = rng(2027), n1 = noise1(5), gy = base - 30, wide = Math.min(1.35, Math.max(1, W / 430));
  let g = x.createLinearGradient(0, 0, 0, gy); for (const [s, v] of [[0, '#0b1122'], [.38, '#121a33'], [.68, '#232545'], [.88, '#44345a'], [1, '#6b4858']]) g.addColorStop(s, v); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 4200; i++) { x.globalAlpha = .12 + R() ** 3 * .6; x.fillStyle = R() < .3 ? '#ffe2bd' : '#dbe6ff'; x.beginPath(); x.arc(R() * W, R() ** 1.5 * gy * .72, .35 + R() ** 4 * .9, 0, 7); x.fill(); } x.globalAlpha = 1;
  const ridge = (y, amp, len, ph, top, bot) => { x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W + 4; i += 4) x.lineTo(i, y - amp * n1(i / len + ph) - amp * .3 * n1(i / len * 3.1 + ph)); x.lineTo(W + 4, H); x.closePath(); const f = x.createLinearGradient(0, y - amp, 0, y + amp * 2.6); f.addColorStop(0, top); f.addColorStop(1, bot); x.fillStyle = f; x.fill(); };
  const fog = (y, r, v) => { const f = x.createLinearGradient(0, y - r, 0, y + r); f.addColorStop(0, `rgba(${v},0)`); f.addColorStop(.6, `rgba(${v},.34)`); f.addColorStop(1, `rgba(${v},0)`); x.fillStyle = f; x.fillRect(0, y - r, W, 2 * r); };
  ridge(gy - 74, 26, 92, 3, '#4b4a72', '#3a3459'); fog(gy - 46, 40, '122,92,120');
  for (let i = -6; i < W + 12; i += 9 + R() * 8) pine(x, i, gy - 22 - 8 * n1(i / 80 + 20), 26 + R() * 24, '#2b2d50', 'rgba(150,160,205,.32)', R); fog(gy - 16, 30, '98,82,120');
  ridge(gy - 14, 9, 120, 11, '#53608f', '#2d3a63');
  const cx = W * .5 + 22 * wide, k = .86 * wide, cy = gy + 6;
  for (const [f, s] of [[.02, 92], [.13, 70], [.235, 104], [.34, 62], [.9, 98], [1.0, 80]]) pine(x, W * f, gy + 3 + 5 * n1(f * 9), s * wide * (.94 + R() * .12), '#141a34', 'rgba(176,190,228,.62)', R);
  halo(x, cx + 42 * k, cy - 10, 150 * wide, '255,150,70', .2); const win = cabin(x, cx, cy, k);
  pine(x, cx - 25 * wide, cy + 5, 66 * wide, '#16233a', 'rgba(190,203,236,.6)', R, true); halo(x, cx - 25 * wide, cy + 3 - 66 * wide * 1.03, 13, '255,214,140', .95);
  ridge(gy + 16, 6, 150, 30, '#7484b4', '#26325a');
  x.save(); x.globalCompositeOperation = 'lighter'; x.translate(cx + 40 * k, gy + 15); x.scale(1, .2); halo(x, 0, 0, 118 * wide, '255,146,64', .42); x.restore();
  ridge(gy + 38, 8, 118, 44, '#55659a', SCENE_END); g = x.createLinearGradient(0, gy + 40, 0, H); g.addColorStop(0, 'rgba(27,36,64,0)'); g.addColorStop(.75, SCENE_END); x.fillStyle = g; x.fillRect(0, gy + 40, W, H);
  return { win, k };
}

// ---- ışık zinciri: başlığın üstünde, sayfayla birlikte kayar
export function garland() {
  const W = Math.min(innerWidth, 1600), n = Math.max(3, Math.round(W / 132)), s = W / n, sag = 15, B = [], y = t => 4 + sag * (1 - (2 * t - 1) ** 2); let d = `M0 4`;
  for (let i = 0; i < n; i++) { d += `Q${(i + .5) * s} ${4 + 2 * sag} ${(i + 1) * s} 4`; for (const t of [.14, .38, .62, .86]) B.push([(i + t) * s, y(t), (t - .5) * -26]); }
  const C = ['#ffd79a', '#ffc273', '#ffe6bd', '#ffb765'], glow = o => B.filter((_, i) => i % 2 === o).map(([a, b]) => `radial-gradient(22px circle at ${a.toFixed(1)}px ${(b + 9).toFixed(1)}px,rgba(255,206,130,.72),rgba(255,164,72,.26) 34%,rgba(255,150,60,.07) 66%,transparent)`).join(',');
  const e = h('div.zincir', { 'aria-hidden': 'true', style: { width: W + 'px' } }, h('i.isp', { style: { background: glow(0) } }), h('i.isp', { style: { background: glow(1) } }));
  e.insertAdjacentHTML('beforeend', `<svg width="${W}" height="44" viewBox="0 0 ${W} 44"><path d="${d}" fill="none" stroke="#2a3a34" stroke-width="1.6"/><path d="${d}" fill="none" stroke="rgba(190,215,205,.25)" stroke-width=".6" transform="translate(0 -.5)"/>${B.map(([a, b, r], i) => `<g transform="translate(${a.toFixed(1)} ${b.toFixed(1)}) rotate(${r.toFixed(1)})"><rect x="-1.9" y="-.6" width="3.8" height="4.4" rx="1.1" fill="#26332f"/><path d="M-2.5 3.6C-3.9 7-3.3 10.6 0 13.6 3.3 10.6 3.9 7 2.5 3.6z" fill="${C[i % 4]}"/><path d="M-1.3 5.2c-.7 1.9-.5 3.6.4 5" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width=".9" stroke-linecap="round"/></g>`).join('')}</svg>`);
  return e;
}
export function greeting(d = new Date()) {
  const m = d.getMonth(), y = d.getFullYear(); if (m === 0 && d.getDate() <= 7) return `Mutlu yıllar! ${y} bol kitaplı olsun.`; if (m !== 11) return '';
  const n = Math.round((new Date(y + 1, 0, 1) - new Date(y, 11, d.getDate())) / 864e5); return n === 1 ? 'Yılın son günü. Mutlu yıllar!' : `Yeni yıla ${n} gün kaldı`;
}

// ---- kar taneleri
function sprites() {
  const soft = (r, core) => { const c = canvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(core, 'rgba(250,252,255,.86)'); g.addColorStop(1, 'rgba(226,236,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; };
  const crystal = kind => { const c = canvas(64, 64), x = c.getContext('2d'); x.translate(32, 32); x.strokeStyle = 'rgba(244,249,255,.95)'; x.lineCap = 'round'; for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.lineWidth = 3.4; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -28); x.lineWidth = 3; for (const [p, l] of kind ? [[-12, 7], [-20, 6]] : [[-17, 9]]) { x.moveTo(-l, p - l * .8); x.lineTo(0, p); x.lineTo(l, p - l * .8); } x.stroke(); } return c; };
  return { soft: [soft(31, .35), soft(31, .12)], cry: [crystal(0), crystal(1)] };
}

const FPS = 1000 / 31, IDLE = 75000, REST = 25000;
export class Winter {
  constructor(lib) {
    this.lib = lib; this.root = lib.root; this.F = []; this.P = []; this.raf = 0; this.last = 0; this.touched = performance.now(); this.wiped = -1e9; this.wind = 0; this.gustV = 0; this.kick = this.kick.bind(this); this.tick = this.tick.bind(this);
    // Kitap, panel ve kapak uçuşu sırasında dur
    const mo = new MutationObserver(() => this.wake()); mo.observe($('#layers'), { childList: true }); mo.observe($('#reader'), { attributes: true, attributeFilter: ['class'] }); document.addEventListener('visibilitychange', () => this.wake());
    addEventListener('pointerdown', this.kick, { passive: true, capture: true }); let y = 0; lib.view.addEventListener('scroll', () => { const t = lib.view.scrollTop, d = clamp(t - y, -60, 60); y = t; if (!this.on) return; this.root.classList.toggle('kaydi', t > 60); this.kick(); for (const f of this.F) f.y -= d * (.08 + .3 * f.d); }, { passive: true });
    this.bindWipe(); new ResizeObserver(() => this.on && this.build()).observe(this.root); this.apply();
  }
  apply() { // ayar değişince ve açılışta
    const on = winter(); this.on = on; this.root.classList.toggle('kis', on); setBack();
    if (!on) { this.stop(); for (const e of [this.back, this.sky, this.bar]) e?.remove(); this.back = this.sky = this.bar = this.snow = null; this.size = ''; this.F = []; this.P = []; return; }
    if (!this.back) { this.back = h('div.manzara', { 'aria-hidden': 'true' }, h('canvas'), h('i.isp.ev')); this.sky = h('canvas.kar', { 'aria-hidden': 'true' }); this.bar = h('canvas.kar.cubuk', { 'aria-hidden': 'true' }); this.root.prepend(this.back); this.lib.dockEl.before(this.sky); this.lib.dockEl.after(this.bar); }
    this.build(); this.caps(); this.wake();
  }
  build() {
    const W = this.root.clientWidth, H = this.root.clientHeight, D = this.lib.dockEl, key = [W, H, D.offsetTop].join(); if (!W || !H || !D.offsetHeight || key === this.size) return; this.size = key; this.W = W; this.H = D.offsetTop + 3;
    const { win, k } = scene(this.back.firstChild, W, H, D.offsetTop), ev = this.back.lastChild, mx = win.reduce((a, p) => a + p[0], 0) / win.length; Object.assign(ev.style, { left: mx - 90 * k + 'px', top: win[0][1] - 62 * k + 'px', width: 180 * k + 'px', height: 124 * k + 'px' });
    const q = this.q = Math.min(2, devicePixelRatio || 1); this.sky.width = W * q; this.sky.height = this.H * q; Object.assign(this.sky.style, { width: W + 'px', height: this.H + 'px' }); this.sp ||= sprites();
    // Alt çubuğun karı: çubuğun ve + düğmesinin ölçüsüne göre
    const up = 96, box = [...D.children].map(e => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight, r: Math.min(32, e.offsetHeight / 2) })), x0 = Math.min(...box.map(b => b.x)) - 6, x1 = Math.max(...box.map(b => b.x + b.w)) + 6; this.up = up; this.ox = x0; this.oy = D.offsetTop - 22; this.box = box.map(b => ({ ...b, x: b.x - x0, y: b.y + 22 }));
    const s = this.snow = new Snow(x1 - x0, D.offsetHeight + 26, q); this.box.forEach((b, i) => s.pile(b, { cap: i ? 10 : 8.5, drape: i ? 25 : 27, seed: 21 + i * 40 }));
    this.bh = Math.min(H - D.offsetTop + up, up + D.offsetHeight + 60); this.bar.width = W * q; this.bar.height = this.bh * q; Object.assign(this.bar.style, { width: W + 'px', height: this.bh + 'px', top: D.offsetTop - up + 'px' });
    this.F = []; if (still.matches || this.grown) { s.H.set(s.T); s.light(); this.dirty = true; } this.stock(); if (this.dirty) this.drawBar(); this.kick();
  }
  // Kitap kapaklarının ve kartların üstündeki sabit kar
  async caps() { if (this.capped) return; this.capped = true; const L = [[132, 9, 11, 5], [132, 8, 9, 83], [132, 10, 12, 140], [350, 8, 9, 33]]; for (const [i, [w, cap, drape, seed]] of L.entries()) { const s = new Snow(w, 40, 2); s.pile({ x: 0, y: 14, w, h: 26, r: i === 3 ? 20 : 6 }, { cap: cap * .8, drape: drape * .8, frost: 0, thick: 5, seed }); s.H.set(s.T); s.light(); this.root.style.setProperty('--kar' + i, `url(${await blobUrl(s.c)})`); } }

  // ---- ne zaman çalışır
  get free() { return this.on && !document.hidden && !$('#layers').childElementCount && !$('#reader').classList.contains('on'); }
  wake() {
    const f = this.free; this.root.classList.toggle('uyku', !f); if (!f) { this.slept ??= performance.now(); this.P = []; this.stop(); return; }
    if (this.slept != null) { const away = performance.now() - this.slept; this.slept = null; if (away > 60000 && this.grown) this.grow(); this.build(); if (this.snow) this.drawBar(); } this.kick();
  }
  stop() { clearTimeout(this.to); if (this.raf > 0) cancelAnimationFrame(this.raf); this.raf = 0; }
  // Kareler arasında ekranı boşuna uyandırma: silerken her kare, yağarken 30 kare (raf -1: sırada bekliyor)
  next(fast) { this.stop(); if (fast) this.raf = requestAnimationFrame(this.tick); else { this.raf = -1; this.to = setTimeout(() => { this.raf = requestAnimationFrame(this.tick); }, Math.max(0, FPS - 4 - performance.now() + this.last)); } }
  start() { if (this.on) this.build(); this.ready = true; this.grow(); this.kick(); } // açılış animasyonu bitince
  kick() { this.touched = performance.now(); if (!this.ready || !this.free) return; this.calm = false; if (!this.raf) { this.last = performance.now() - FPS; this.next(true); } else if (this.raf < 0 && this.dirty) this.next(true); }
  grow() { if (!this.snow) return; if (still.matches) { this.snow.H.set(this.snow.T); this.snow.light(); this.drawBar(); return; } this.g0 = this.snow.H.slice(); this.gt = 0; }
  gust(d) { this.gustV = clamp(this.gustV - d * 130, -200, 200); this.kick(); }

  // ---- yağış
  flake(f, y) { const d = f.d = Math.random() ** 1.7; f.x = Math.random() * (this.W + 80) - 40; f.y = y; f.v = 15 + d * 33 + Math.random() * 7; f.p = Math.random() * 6.28; f.w = .5 + Math.random() * .7; f.s = 4 + d * 11; f.c = d > .42 && Math.random() < .2 ? 1 + (Math.random() * 2 | 0) : 0; f.r = f.c ? 2.8 + d * 2.4 : 1.05 + d * 2.9; f.a = f.c ? .62 : d > .8 ? .6 : .5 + .4 * d; f.t = Math.random() * 6.28; return f; }
  stock() { if (still.matches) return; const n = this.n ||= Math.round(clamp(this.W * this.H / 4700, 40, 100)); this.F.length = Math.min(this.F.length, n); while (this.F.length < n) this.F.push(this.flake({}, Math.random() * this.H)); }
  // Tane çubuğun üstüne denk geldiyse oradaki kara karışır
  hit(f) { if (f.d < .2 || !this.grown) return false; const u = f.x - this.ox; for (const b of this.box) { if (u < b.x + 9 || u > b.x + b.w - 9) continue; const e = u - b.x, n = e < b.r ? (b.r - e) / b.r : e > b.w - b.r ? (e - b.w + b.r) / b.r : 0, yt = b.y + b.r - b.r * Math.sqrt(1 - n * n), y = f.y - this.oy; if (y < yt - 7) return false; this.snow.land(u, yt - 1 - Math.random() * 4, 2.4 + f.d * 2, .5 + f.d * .5); this.dirty = true; return true; } return false; }
  fall(dt, now) {
    const x = this.sky.getContext('2d'), q = this.q, { W, H } = this; this.gustV *= Math.exp(-dt * 1.5); this.wind = 7 * Math.sin(now / 6100) + 4 * Math.sin(now / 2300) + this.gustV; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.sky.width, this.sky.height); this.lull = this.calm ? Math.max(0, (this.lull ?? 1) - dt / 8) : Math.min(1, (this.lull ?? 1) + dt / 2); if (!this.lull) return 0; let live = 0; // dokunulmayınca kar 8 saniyede diner
    for (const f of this.F) {
      live++; f.y += f.v * dt; f.p += f.w * dt; f.x += (this.wind * (.3 + f.d) + Math.cos(f.p) * f.s * f.w) * dt;
      if (f.x < -44) f.x += W + 86; else if (f.x > W + 44) f.x -= W + 86; if (f.y < -H * .85) f.y += H * 1.8;
      if (f.y > H + 6 || (f.y > H - 34 && this.hit(f))) { this.flake(f, -8 - Math.random() * 24); continue; } if (f.y < -9) continue;
      x.globalAlpha = this.lull * f.a * clamp((H + 6 - f.y) / 34, 0, 1); const r = f.r * q;
      if (f.c) { f.t += f.w * dt * .5; const c = Math.cos(f.t) * r, s = Math.sin(f.t) * r; x.setTransform(c / 32, s / 32, -s / 32, c / 32, f.x * q, f.y * q); x.drawImage(this.sp.cry[f.c - 1], -32, -32); } else { x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(this.sp.soft[f.d > .8 ? 1 : 0], f.x * q - r, f.y * q - r, 2 * r, 2 * r); }
    }
    return live;
  }
  drawBar() {
    this.snow.flush(); const x = this.bar.getContext('2d'), q = this.q; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, this.bar.width, this.bar.height); const oy = this.up - 22; x.drawImage(this.snow.c, Math.round(this.ox * q), oy * q);
    for (const p of this.P) { x.globalAlpha = Math.min(1, p.l * 2.4) * p.a; const r = p.r * q; x.drawImage(this.sp.soft[0], p.x * q - r, p.y * q - r, 2 * r, 2 * r); } x.globalAlpha = 1; this.dirty = false;
  }
  tick() {
    const now = performance.now(); /* karenin kendi saati uykudan dönünce bir önceki kareyi gösterebiliyor */ this.raf = 0; if (!this.free || !this.snow) return; const el = now - this.last, busy = this.P.length || this.dirty; if (el < FPS - 5 && !busy) return this.next();
    const s = this.snow;
    if (el >= FPS - 5) { // yağış ve ışıklar 30 kare
      const dt = Math.min(.05, el / 1000); this.last = now; this.k = (this.k || 0) + 1; if (now - this.touched > IDLE) this.calm = true;
      this.live = still.matches ? 0 : this.fall(dt, now); if (this.k % 3 === 0 && !still.matches) { this.L ||= this.root.getElementsByClassName('isp'); for (let i = 0; i < this.L.length; i++) this.L[i].style.opacity = (.8 + .13 * Math.sin(now / 900 + i * 2.4) + .07 * Math.sin(now / 310 + i * 1.7)).toFixed(2); }
      if (this.g0) { this.gt = Math.min(1, this.gt + dt / 1.7); const { H, T, G, w } = s, g0 = this.g0, sw = noise1(8); for (let i = 0; i < H.length; i++) if (T[i] > .02 || g0[i] > .02) H[i] = g0[i] + (Math.max(T[i], g0[i]) - g0[i]) * step(0, 1, this.gt * 1.7 - .35 - .3 * sw(i % w / 34 / this.q) - .05 * G[i]); s.light(); this.dirty = true; if (this.gt === 1) { this.g0 = null; this.grown = true; } }
      else if (now - this.wiped > REST && now - (this.re || 0) > 1100 && !this.calm) { this.re = now; const { H, T, G } = s; let any = 0; for (let i = 0; i < H.length; i++) { const d = T[i] - H[i]; if (d > .04) { H[i] += d * .05 * G[i]; any = 1; } } if (any) { s.light(); this.dirty = true; } } // silinen yer yavaşça yine karlanır
      this.slow = (this.slow || 0) * .95 + (el > 48) * .05; if (this.slow > .5 && this.n > 20) { this.n = Math.round(this.n * .7); this.F.length = Math.min(this.F.length, this.n); this.slow = 0; } // telefon zorlanıyorsa taneleri azalt
    }
    if (this.P.length) { const dt = Math.min(.04, (now - (this.pt || now)) / 1000); this.P = this.P.filter(p => { p.vy += 520 * dt; p.vx *= 1 - 1.6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt; return p.l > 0 && p.y < this.bh + 8; }); this.dirty = true; } this.pt = now;
    if (this.dirty) this.drawBar();
    if (this.live || this.P.length || this.g0 || this.dirty) this.next(this.P.length);
  }

  // ---- silme: karlı yerden başlayan hareket yalnız siler, sekme değiştirmez; kısa dokunuş yine sekmeyi açar
  bindWipe() {
    const D = this.lib.dockEl; let id = null, lx = 0, ly = 0, dist = 0, mine = false, blockUntil = 0;
    const at = e => { const r = this.root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const rub = (x, y, rx, ry, vx, vy) => { const v = this.snow.wipe(x - this.ox, y - this.oy, rx, ry); if (v > 6) this.puff(x, y - (this.oy + 22 - this.up), Math.min(9, v / 60), vx, vy, rx); this.dirty = true; this.wiped = performance.now(); this.g0 = null; this.grown = true; };
    D.addEventListener('pointerdown', e => {
      if (!this.on || !this.snow || !e.isPrimary || e.button) return; [lx, ly] = at(e); id = e.pointerId; dist = 0; mine = this.snow.depth(lx - this.ox, ly - this.oy) > .42; if (mine) { e.stopPropagation(); rub(lx, ly, 13, 14, 0, 0); this.kick(); }
      addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    }, true);
    const move = e => {
      if (e.pointerId !== id || !this.snow) return; const [x, y] = at(e), dx = x - lx, dy = y - ly, l = Math.hypot(dx, dy); if (l < 1.5) return; dist += l; if (dist < 5) return; const n = Math.min(12, Math.ceil(l / 7)); // hızlı harekette boşluk kalmasın
      for (let i = 1; i <= n; i++) rub(lx + dx * i / n, ly + dy * i / n, 23, 36, dx * 9, dy * 9); lx = x; ly = y; this.kick();
    };
    const up = e => { if (e.pointerId !== id) return; id = null; if (mine && dist > 10) blockUntil = Date.now() + 350; removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    D.addEventListener('click', e => { if (Date.now() < blockUntil) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  puff(x, y, n, vx, vy, r) { if (still.matches) return; for (let i = 0; i < n && this.P.length < 110; i++) { const a = Math.random() * 6.28, b = Math.random(); this.P.push({ x: x + Math.cos(a) * r * b, y: y + Math.sin(a) * r * b, vx: clamp(vx, -260, 260) * (.25 + Math.random() * .5) + (Math.random() - .5) * 90, vy: clamp(vy, -200, 200) * .35 - 40 - Math.random() * 120, r: .9 + Math.random() ** 2 * 3.1, a: .55 + Math.random() * .45, l: .45 + Math.random() * .5 }); } }
}
