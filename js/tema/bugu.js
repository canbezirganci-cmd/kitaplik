// Buğulu Cam: yağmurlu bir gece, cam kenarında çay, mum ve kedi. Alt çubuk buğulu; yavaş sürünce ince çizer
// (kalp, harf), hızlı sürünce geniş siler. Çizginin altında su birikir ve damla damla akar.
import { clamp } from '../util.js';
import { WINTERS } from '../settings.js';
import { rng, noise1, noise2, step, canvas, sheet2d, fillV, halo, inside, Surface } from './ortak.js';

const END = WINTERS.bugu.end;

// ---- su damlası: ışığı ters çevirir, altı parlak üstü koyu
let dropS, steamS;
function dropSprite() {
  const c = canvas(64, 64), x = c.getContext('2d'); x.save(); x.beginPath(); x.ellipse(32, 33, 25, 28, 0, 0, 7); x.clip();
  x.fillStyle = fillV(x, 5, 61, [[0, 'rgba(8,12,24,.62)'], [.45, 'rgba(70,84,116,.3)'], [.8, 'rgba(226,220,226,.62)'], [1, 'rgba(255,240,220,.85)']]); x.fillRect(0, 0, 64, 64);
  const g = x.createRadialGradient(32, 30, 12, 32, 33, 29); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(6,10,20,.5)'); x.fillStyle = g; x.fillRect(0, 0, 64, 40); x.restore();
  x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(23, 19, 5.5, 3.6, -.6, 0, 7); x.fill(); return c;
}
function steam() { const c = canvas(64, 64), x = c.getContext('2d'); halo(x, 32, 32, 32, '236,232,240', .9); return c; }

// ---- pervazdakiler
function tea(x, X, Y, k) { // ince belli bardak; X: orta, Y: tabağın altı
  const E = (cx, cy, rx, ry, f) => { x.beginPath(); x.ellipse(X + cx * k, Y + cy * k, rx * k, ry * k, 0, 0, 7); x.fillStyle = f; x.fill(); }, S = (...s) => { const g = x.createLinearGradient(X - 14 * k, 0, X + 14 * k, 0); s.forEach((v, i) => g.addColorStop(i / (s.length - 1), v)); return g; };
  E(0, 0, 25, 5.4, 'rgba(8,5,8,.5)'); E(0, -2, 23, 5, S('#8d8794', '#f3ecea', '#c9bfc4', '#8a8290')); E(0, -2.6, 17.5, 3.3, '#b3353a'); E(0, -2.9, 15, 2.7, '#ece4e2'); E(0, -3, 9.5, 1.7, 'rgba(90,50,50,.45)');
  const body = () => { x.beginPath(); x.moveTo(X - 11.5 * k, Y - 45 * k); x.bezierCurveTo(X - 11 * k, Y - 35 * k, X - 5.4 * k, Y - 30 * k, X - 6.6 * k, Y - 23 * k); x.bezierCurveTo(X - 8 * k, Y - 16 * k, X - 11.4 * k, Y - 13 * k, X - 8.6 * k, Y - 5 * k); x.quadraticCurveTo(X, Y - 2.2 * k, X + 8.6 * k, Y - 5 * k); x.bezierCurveTo(X + 11.4 * k, Y - 13 * k, X + 8 * k, Y - 16 * k, X + 6.6 * k, Y - 23 * k); x.bezierCurveTo(X + 5.4 * k, Y - 30 * k, X + 11 * k, Y - 35 * k, X + 11.5 * k, Y - 45 * k); x.closePath(); };
  x.save(); body(); x.clip(); x.fillStyle = 'rgba(210,222,240,.16)'; x.fillRect(X - 14 * k, Y - 46 * k, 28 * k, 46 * k);
  x.fillStyle = S('#5c120c', '#c2401a', '#ee7a2c', '#a52d12', '#4c0f0b'); x.fillRect(X - 14 * k, Y - 39.5 * k, 28 * k, 36 * k); x.fillStyle = fillV(x, Y - 40 * k, Y - 4 * k, [[0, 'rgba(255,190,110,.35)'], [.4, 'rgba(120,20,8,0)'], [1, 'rgba(40,4,4,.5)']]); x.fillRect(X - 14 * k, Y - 40 * k, 28 * k, 37 * k); x.restore();
  E(0, -39.5, 10.6, 2, '#f08d3c'); E(0, -39.3, 8.6, 1.4, '#c24a1c'); body(); x.strokeStyle = 'rgba(235,242,255,.5)'; x.lineWidth = .8 * k; x.stroke();
  x.lineCap = 'round'; x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 1.3 * k; x.beginPath(); x.moveTo(X - 8.6 * k, Y - 41 * k); x.quadraticCurveTo(X - 7.4 * k, Y - 34 * k, X - 4.6 * k, Y - 29 * k); x.stroke(); x.beginPath(); x.moveTo(X - 7.4 * k, Y - 13 * k); x.quadraticCurveTo(X - 7.8 * k, Y - 10 * k, X - 6.6 * k, Y - 7.5 * k); x.stroke();
  x.beginPath(); x.ellipse(X, Y - 45 * k, 11.5 * k, 2.2 * k, 0, 0, 7); x.strokeStyle = '#e9c27a'; x.lineWidth = 1 * k; x.stroke();
}
function candle(x, X, Y, k) { // kavanozda mum
  halo(x, X, Y - 24 * k, 92 * k, '255,160,70', .5); x.beginPath(); x.ellipse(X, Y, 17 * k, 3.6 * k, 0, 0, 7); x.fillStyle = 'rgba(8,5,8,.5)'; x.fill();
  const r = (a, b, w, h, rr) => { x.beginPath(); x.roundRect(X + a * k, Y + b * k, w * k, h * k, rr * k); };
  r(-13, -31, 26, 31, 5); const g = x.createLinearGradient(X - 13 * k, 0, X + 13 * k, 0); g.addColorStop(0, 'rgba(255,190,120,.3)'); g.addColorStop(.5, 'rgba(255,170,90,.12)'); g.addColorStop(1, 'rgba(255,190,120,.26)'); x.fillStyle = g; x.fill();
  r(-10.5, -17, 21, 15.5, 2.5); x.fillStyle = fillV(x, Y - 17 * k, Y, [[0, '#ffe0ae'], [.35, '#f0b274'], [1, '#a9653c']]); x.fill(); x.beginPath(); x.ellipse(X, Y - 17 * k, 10.5 * k, 2.2 * k, 0, 0, 7); x.fillStyle = '#fff0cf'; x.fill();
  x.strokeStyle = '#3a211a'; x.lineWidth = 1 * k; x.beginPath(); x.moveTo(X, Y - 17 * k); x.lineTo(X, Y - 20 * k); x.stroke();
  halo(x, X, Y - 25 * k, 17 * k, '255,196,110', .95); x.beginPath(); x.moveTo(X, Y - 33 * k); x.bezierCurveTo(X + 4.6 * k, Y - 26 * k, X + 3.4 * k, Y - 19.6 * k, X, Y - 19.4 * k); x.bezierCurveTo(X - 3.4 * k, Y - 19.6 * k, X - 4 * k, Y - 26 * k, X, Y - 33 * k); x.fillStyle = fillV(x, Y - 33 * k, Y - 19 * k, [[0, '#ffe9b0'], [.55, '#fff6da'], [1, '#ffad52']]); x.fill();
  r(-13, -31, 26, 31, 5); x.strokeStyle = 'rgba(255,226,190,.55)'; x.lineWidth = .9 * k; x.stroke(); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 1.4 * k; x.beginPath(); x.moveTo(X - 10 * k, Y - 27 * k); x.lineTo(X - 10 * k, Y - 12 * k); x.stroke();
}
function cat(x, X, Y, k) { // camdan bakan kedi, arkadan
  const M = (a, b) => [X + a * k, Y + b * k], B = (a, b, c, d, e, f) => x.bezierCurveTo(...M(a, b), ...M(c, d), ...M(e, f)), Q = (a, b, c, d) => x.quadraticCurveTo(...M(a, b), ...M(c, d));
  x.beginPath(); x.ellipse(X, Y, 25 * k, 4 * k, 0, 0, 7); x.fillStyle = 'rgba(6,4,8,.55)'; x.fill();
  const fur = x.createLinearGradient(X - 20 * k, 0, X + 22 * k, 0); for (const [s, v] of [[0, '#17131c'], [.5, '#231b24'], [.82, '#4a3230'], [1, '#9a6242']]) fur.addColorStop(s, v);
  x.lineCap = 'round'; x.strokeStyle = '#1c161f'; x.lineWidth = 6.4 * k; x.beginPath(); x.moveTo(...M(-13, -4)); B(-26, 0, -34, -4, -31, -12); x.stroke(); // kuyruk
  x.beginPath(); x.moveTo(...M(-17, 0)); B(-24, -16, -14, -31, -8.5, -38); Q(-13, -44, -12.4, -50); x.lineTo(...M(-12.6, -61.5)); Q(-9, -60, -5.4, -55.6); Q(0, -57.2, 5.4, -55.6); Q(9, -60, 12.6, -61.5); x.lineTo(...M(12.4, -50)); Q(13, -44, 8.5, -38); B(14, -31, 24, -16, 17, 0); x.closePath(); x.fillStyle = fur; x.fill();
  x.strokeStyle = 'rgba(255,186,120,.72)'; x.lineWidth = 1.1 * k; x.beginPath(); x.moveTo(...M(12.2, -60)); x.lineTo(...M(12.2, -50)); Q(12.8, -44, 8.6, -38.3); B(14, -31, 23.6, -16, 17, -1); x.stroke(); x.strokeStyle = 'rgba(140,170,220,.3)'; x.lineWidth = .9 * k; x.beginPath(); x.moveTo(...M(-12.4, -60)); x.lineTo(...M(-12.2, -50)); Q(-12.8, -44, -8.6, -38.3); B(-14, -31, -23.6, -16, -17, -1); x.stroke();
  x.strokeStyle = 'rgba(10,7,12,.5)'; x.lineWidth = 1.6 * k; for (const [a, w] of [[-31, 6], [-25, 8.5], [-19, 9.5]]) { x.beginPath(); x.moveTo(...M(-w, a)); Q(0, a + 3.4, w, a); x.stroke(); }
}

function scene(c, W, H, base, q) {
  const x = sheet2d(c, W, H, q), R = rng(4242), sill = base - 26, wide = Math.min(1.3, Math.max(1, W / 430));
  x.fillStyle = fillV(x, 0, sill, [[0, '#0c1424'], [.4, '#14213a'], [.74, '#27314f'], [1, '#57405a']]); x.fillRect(0, 0, W, H);
  // Şehir küçük çizilip büyütülür: odak dışı görünür (Safari'de canvas bulanıklığı yok)
  const s = .15, t = canvas(W * s, sill * s), y = t.getContext('2d'); y.scale(s, s);
  for (const [top, amp, col, lit] of [[210, 80, '#1d2944', .22], [135, 70, '#141c33', .36]]) for (let i = -10; i < W;) { const w = 26 + R() * 40, hh = top - 40 + R() * amp; y.fillStyle = col; y.fillRect(i, sill - hh, w - 3, hh); for (let a = i + 5; a < i + w - 9; a += 9) for (let b = sill - hh + 8; b < sill - 12; b += 12) if (R() < lit) { y.fillStyle = ['rgba(255,190,110,.95)', 'rgba(255,220,160,.8)', 'rgba(255,150,80,.85)', 'rgba(170,205,255,.6)'][R() * 4 | 0]; y.fillRect(a, b, 6, 7.5); } i += w; }
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, W, sill);
  // Bulanık ışık topları
  const C = ['255,176,92', '255,206,140', '255,120,84', '120,190,220', '255,150,60', '240,226,255']; for (let i = 0; i < W / 7.5; i++) { const f = R(), r = (4 + R() ** 2 * 17) * wide, bx = R() * W, by = sill - 14 - f ** 1.7 * 210, k = C[R() ** 1.5 * C.length | 0], a = .1 + R() * .26; const g = x.createRadialGradient(bx, by, 0, bx, by, r); g.addColorStop(0, `rgba(${k},${a * .75})`); g.addColorStop(.82, `rgba(${k},${a})`); g.addColorStop(.93, `rgba(${k},${a * 1.25})`); g.addColorStop(1, `rgba(${k},0)`); x.fillStyle = g; x.fillRect(bx - r, by - r, 2 * r, 2 * r); }
  x.fillStyle = fillV(x, sill - 90, sill, [[0, 'rgba(190,170,190,0)'], [1, 'rgba(190,150,150,.2)']]); x.fillRect(0, sill - 90, W, 90);
  // Camdaki durgun damlalar
  dropS ||= dropSprite(); for (let i = 0; i < W * sill / 1150; i++) { const r = .7 + R() ** 5 * 3.3, dx = R() * W, dy = R() * (sill - 12); x.globalAlpha = .35 + R() * .45; x.drawImage(dropS, dx - r, dy - r * 1.1, 2 * r, 2.2 * r); } x.globalAlpha = 1;
  // Pencere çıtası ve ahşap pervaz
  x.fillStyle = fillV(x, sill - 13, sill, [[0, '#6b4632'], [.25, '#3d2620'], [1, '#22161a']]); x.fillRect(0, sill - 13, W, 13); x.fillStyle = 'rgba(255,205,150,.3)'; x.fillRect(0, sill - 13, W, .8);
  x.fillStyle = fillV(x, sill, sill + 36, [[0, '#2b1b1b'], [.12, '#5a3a2a'], [1, '#6f4932']]); x.fillRect(0, sill, W, 36); const n = noise1(9); x.lineWidth = .7; for (let i = 0; i < 9; i++) { x.strokeStyle = `rgba(28,14,12,${.16 + R() * .2})`; x.beginPath(); for (let a = 0; a <= W; a += 8) x.lineTo(a, sill + 4 + i * 3.7 + 1.6 * n(a / 60 + i * 9)); x.stroke(); }
  x.fillStyle = fillV(x, sill + 36, H, [[0, '#8a5d3e'], [.012, '#4a2f25'], [.1, '#2b1c1d'], [.5, END]]); x.fillRect(0, sill + 36, W, H);
  const k = 1.02 * wide, cx = W * .8, tx = W * .5, ty = sill + 13; x.save(); x.globalCompositeOperation = 'lighter'; x.translate(cx, sill + 17); x.scale(1, .24); halo(x, 0, 0, 150 * wide, '255,150,70', .5); x.restore();
  cat(x, W * .19, sill + 12, 1.16 * wide); tea(x, tx, ty + 3, k); candle(x, cx, ty + 1, 1.05 * k);
  return { glow: [[cx, ty - 25 * k, 84 * k, 74 * k, '255,170,90', .4]], cup: [tx, ty - 44 * k] };
}

// ---- camdan süzülen damlalar, uzaktaki yağmur ve çayın dumanı (yazıların arkasında)
class Rain {
  constructor(e, info) { this.e = e; this.cup = info.cup; this.end = e.H - 42; dropS ||= dropSprite(); steamS ||= steam(); this.D = Array.from({ length: Math.round(clamp(e.W / 32, 10, 24)) }, () => this.drop({}, true)); this.B = []; this.S = Array.from({ length: 38 }, () => ({ x: Math.random() * (e.W + 60), y: Math.random() * this.end, v: 620 + Math.random() * 420, l: 9 + Math.random() * 13 })); this.slant = .1; this.G = 0; this.P = Array.from({ length: 9 }, (_, i) => ({ t: i / 9, p: i * 2.1 })); }
  drop(d, any) { d.x = Math.random() * this.e.W; d.y = any ? Math.random() * this.end : -6; d.r = 1.7 + Math.random() ** 2 * 2.7; d.v = 0; d.w = Math.random() * 3; d.b = 0; return d; } // w: durup beklediği süre
  gust(d) { this.G = clamp(this.G - d * .5, -.9, .9); }
  thin() { this.S.length = Math.max(12, this.S.length * .6 | 0); }
  step(x, q, dt, now, lull) {
    const { W } = this.e, end = this.end; this.G *= Math.exp(-dt * 1.2); const sl = this.slant + this.G + .05 * Math.sin(now / 4000);
    x.setTransform(q, 0, 0, q, 0, 0); x.strokeStyle = `rgba(190,206,236,${.17 * lull})`; x.lineWidth = .8; x.beginPath(); for (const s of this.S) { s.y += s.v * dt; s.x -= s.v * dt * sl; if (s.y > end) { s.y = -20; s.x = Math.random() * (W + 80) - 20; } if (s.x < -20) s.x += W + 40; else if (s.x > W + 60) s.x -= W + 60; const b = Math.min(end, s.y + s.l); x.moveTo(s.x, s.y); x.lineTo(s.x - (b - s.y) * sl, b); } x.stroke();
    for (const d of this.D) { // takılıp kalkarak iner, arkasında küçük damlalar bırakır
      if (d.w > 0) { d.w -= dt; d.v *= .8; } else { d.v += (26 + d.r * 34 - d.v) * dt * 2.4; if (Math.random() < dt * .55) d.w = .4 + Math.random() * 2.2; } const m = d.v * dt; d.y += m; d.x += Math.sin(d.y / 13 + d.r * 9) * m * .16; d.b += m; if (d.b > 5 + d.r * 2) { d.b = 0; if (this.B.length < 150) this.B.push({ x: d.x + (Math.random() - .5) * 1.2, y: d.y - d.r * 1.6, r: .55 + Math.random() * d.r * .24, l: 2.4 + Math.random() * 2.4 }); }
      if (d.y > end + 4) this.drop(d); const s = 1 + Math.min(.55, d.v / 150); x.globalAlpha = lull * .9 * clamp((end - d.y) / 10, 0, 1); x.drawImage(dropS, d.x - d.r, d.y - d.r * 1.12 * s, 2 * d.r, 2.24 * d.r * s);
    }
    let j = 0; for (const b of this.B) { b.l -= dt; if (b.l <= 0) continue; this.B[j++] = b; x.globalAlpha = lull * Math.min(1, b.l) * .75; x.drawImage(dropS, b.x - b.r, b.y - b.r, 2 * b.r, 2.2 * b.r); } this.B.length = j;
    const [cx, cy] = this.cup; for (const p of this.P) { p.t += dt * .17; if (p.t > 1) p.t -= 1; const t = p.t, r = 5 + t * 15; x.globalAlpha = lull * .17 * Math.sin(Math.PI * Math.min(1, t * 1.25)) * (1 - t * .5); x.drawImage(steamS, cx + Math.sin(t * 5 + p.p + now / 1700) * (2 + 8 * t) - r, cy - t * 78 - r, 2 * r, 2 * r * 1.3); }
  }
}

// ---- buğu
class Mist extends Surface {
  static grip = .3; rest = 9000; refill = .085;
  constructor(w, h, q, box) {
    super(w, h, q); const n2 = noise2(31), W = this.w; this.D = []; this.r = 9;
    for (const b of box) for (let j = Math.floor(b.y * q); j < (b.y + b.h) * q && j < this.h; j++) for (let i = Math.floor(b.x * q); i < (b.x + b.w) * q; i++) { const px = i / q, py = j / q, e = inside(b, px, py); if (e <= 0) continue; const k = j * W + i; this.T[k] = step(0, 1.6, e) * clamp(.52 + .1 * n2(px / 34, py / 22) + .36 * Math.exp(-e / 9), 0, 1.05); }
    // Buğunun arkasından sızan bulanık ışıklar: her noktanın rengi baştan hesaplanır
    const R = rng(8), C = [[255, 168, 84], [255, 196, 120], [110, 170, 214], [255, 128, 96], [255, 180, 90], [150, 150, 220]], B = Array.from({ length: Math.round(w / 24) }, (_, i) => [(i + .2 + R() * .6) * 24, 24 + R() * 58, 11 + R() * 17, C[R() * C.length | 0], .3 + R() * .55]), I = this.C = new Uint8ClampedArray(this.H.length * 3);
    for (let j = 0, k = 0; j < this.h; j++) for (let i = 0; i < W; i++, k++) { const px = i / q, py = j / q, g = (py - 22) / 62; let r = 172 + 26 * (1 - g), gr = 188 + 22 * (1 - g), bl = 216 + 12 * (1 - g); for (const [bx, by, br, c, m] of B) { const d = ((px - bx) ** 2 + (py - by) ** 2) / (br * br); if (d < 1) { const t = m * (1 - d) * (1 - d); r += (c[0] * 1.08 - r) * t; gr += (c[1] * 1.08 - gr) * t; bl += (c[2] * 1.05 - bl) * t; } } I[k * 3] = r; I[k * 3 + 1] = gr; I[k * 3 + 2] = bl; this.G[k] = .62 + .38 * n2(px / 9 + 3, py / 8); } // G: geri buğulanma hızı, yumuşak lekeler halinde
  }
  light(x0 = 0, y0 = 0, x1 = this.w, y1 = this.h) {
    const { w, h, H, C } = this, d = this.im.data; x0 = Math.max(1, x0 | 0); y0 = Math.max(1, y0 | 0); x1 = Math.min(w - 1, Math.ceil(x1)); y1 = Math.min(h - 1, Math.ceil(y1)); if (x1 <= x0 || y1 <= y0) return;
    for (let y = y0; y < y1; y++) for (let x = x0, i = y * w + x; x < x1; x++, i++) {
      const v = H[i], o = i * 4; if (v < .015) { d[o + 3] = 0; continue; }
      const gx = H[i + 1] - H[i - 1], gy = H[i + w] - H[i - w], rim = this.T[i] > .5 ? clamp((-gy * .9 - gx * .35) * 2.2, -.35, .55) : 0, a = clamp(v * .8 + Math.max(0, rim) * .35, 0, .92), l = 1 + rim * .4; // rim: silinen yerin kıyısında biriken su
      d[o] = C[i * 3] * l; d[o + 1] = C[i * 3 + 1] * l; d[o + 2] = C[i * 3 + 2] * l; d[o + 3] = a * 255;
    }
    this.x.putImageData(this.im, 0, 0, x0, y0, x1 - x0, y1 - y0);
  }
  erase(x, y, rx, ry) { const { w, h, H, q } = this, X = x * q, Y = y * q, A = rx * q, B = ry * q; let sum = 0; const x0 = Math.max(0, X - A | 0), x1 = Math.min(w, X + A), y0 = Math.max(0, Y - B | 0), y1 = Math.min(h, Y + B); for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const e = Math.hypot((i - X) / A, (j - Y) / B); if (e >= 1) continue; const k = j * w + i, cut = H[k] * (e < .62 ? 1 : 1 - step(.62, 1, e)); H[k] -= cut; sum += cut; } this.mark(x0 - 2, y0 - 2, x1 + 2, y1 + 2); return sum / (q * q); }
  rub(x, y, dx, dy, tap) {
    const now = performance.now(), sp = tap ? 0 : Math.hypot(dx, dy) / Math.max(8, now - (this.at || 0)) * 16; if (now !== this.at && now - (this.at || 0) > 3) { this.at = now; this.r += ((tap ? 7.5 : 7.5 + clamp((sp - 9) * 1.5, 0, 17)) - this.r) * (tap ? 1 : .35); }
    const r = this.r, v = this.erase(x, y, r, r * (1 + (r - 7.5) / 34)); if (this.D.length < 26 && v > 3 && Math.random() < (r > 14 ? .16 : .07)) this.D.push({ x: x + (Math.random() - .5) * r, y: y + r * .8, r: 1.3 + Math.random() * 1.3, v: 0, w: .15 + Math.random() * .9 }); return [v, r];
  }
  puff(v, x, y, vx, vy, r) { return r > 15 && v > 20 && Math.random() < .5 ? [{ x, y: y + r, vx: vx * .2 + (Math.random() - .5) * 50, vy: 20, g: 620, r: 1 + Math.random() * 1.2, a: .9, l: .6, s: dropS }] : []; }
  cool(dt) { // biriken sular aşağı akar, geçtiği yeri açar
    if (!this.D.length) return false; const { w, h, T, q } = this; this.D = this.D.filter(d => { if (d.w > 0) { d.w -= dt; return true; } d.v += (30 + d.r * 14 - d.v) * dt * 3; const y = d.y + d.v * dt; if (Math.random() < dt * 1.2) d.w = Math.random() * .5; this.erase(d.x, (d.y + y) / 2, d.r * .95, d.r * .95 + (y - d.y)); d.y = y; d.x += Math.sin(y / 5 + d.r * 7) * d.v * dt * .1; const i = (y * q | 0) * w + (d.x * q | 0); return y * q < h && T[i] > .05; }); return true;
  }
  over(x, q, ox, oy) { for (const d of this.D) { const r = d.r * q * 1.15; x.globalAlpha = .95; x.drawImage(dropS, (d.x + ox) * q - r, (d.y + oy) * q - r * 1.15, 2 * r, 2.4 * r); } x.globalAlpha = 1; }
}

export default { behind: true, scene, surface: (w, h, q, box) => new Mist(w, h, q, box), live: (e, info) => new Rain(e, info) };
