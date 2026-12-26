// Kuzey Işıkları: donmuş göl, karlı dağlar, ışığı yanan cam iglo ve gökte dalgalanan ışıklar.
// Alt çubuk buz tutar; parmak buzu eritir, ardında yavaşça sönen renkli bir ışık izi bırakır.
import { clamp } from '../util.js';
import { WINTERS } from '../settings.js';
import { rng, ramp, noise1, noise2, step, canvas, sheet2d, fillV, halo, stars, pine, inside, Surface } from './ortak.js';

const END = WINTERS.kuzey.end, HUE = [[76, 255, 158], [54, 226, 206], [92, 150, 255], [176, 104, 255], [255, 116, 206]];
const hue = t => { t = (t % 1 + 1) % 1 * HUE.length; const i = t | 0, f = t - i, a = HUE[i], b = HUE[(i + 1) % HUE.length]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }, HUES = ramp(v => hue(v * .9999));

// ---- gökteki ışıklar: küçük ızgarada hesaplanır, büyütülünce yumuşar
const AW = 112, AH = 64, n1 = noise1(71), n2 = noise2(72); let ac, ax, ai;
function aurora(t, k = 1) {
  ac ||= canvas(AW, AH); ax ||= ac.getContext('2d'); ai ||= ax.createImageData(AW, AH); const d = ai.data, S = new Float32Array(AW * AH * 3);
  for (let c = 0; c < 3; c++) for (let x = 0; x < AW; x++) {
    const u = x / AW, yb = .74 - .15 * c + .17 * n1(u * 1.9 + c * 9.3 + t * .045) + .05 * n1(u * 5.2 - t * .1 + c * 5), ray = .52 + .3 * n2(u * 15 + c * 31 + t * .22, t * .16 + c) + .26 * n2(u * 37 - t * .3 + c * 11, t * .24), env = step(-.45, .55, n1(u * 1.7 + c * 17 - t * .038)), I = Math.max(0, ray) * env * [1.25, .95, .7][c] * k, L = .3 + .14 * n1(u * 3 + t * .06 + c * 40); if (I < .01) continue;
    for (let y = 0; y < AH; y++) { const v = yb - y / AH, f = I * (v < 0 ? Math.exp(v * 34) : Math.exp(-v / L * 2.2) * (1 - .3 * Math.exp(-v * 40))); if (f < .008) continue; const o = (y * AW + x) * 3, m = clamp(v / L * .9, 0, 1); S[o] += f * (52 + 130 * m); S[o + 1] += f * (255 - 150 * m); S[o + 2] += f * (150 + 105 * m); }
  }
  for (let i = 0, o = 0; i < AW * AH; i++, o += 4) { const r = S[i * 3], g = S[i * 3 + 1], b = S[i * 3 + 2], m = Math.max(r, g, b), y = i / AW | 0, a = Math.min(1, m / 255) * Math.min(1, y / 9, (AH - 1 - y) / 5); if (m < 2) { d[o + 3] = 0; continue; } d[o] = r / m * 255; d[o + 1] = g / m * 255; d[o + 2] = b / m * 255; d[o + 3] = a * 235; }
  ax.putImageData(ai, 0, 0); return ac;
}

// ---- manzara
function peaks(x, W, y, amp, R, dark, lit, bot) { // sivri dağlar: her tepenin ay gören yüzü aydınlık
  const P = [[-20, y - amp * .3]]; for (let a = -20; a < W + 30;) { const w = amp * (.34 + R() * .5), up = amp * (.5 + R() * .62); P.push([a + w, y - up], [a + w * (1.75 + R() * .5), y - amp * (.12 + R() * .22)]); a = P.at(-1)[0]; }
  x.beginPath(); x.moveTo(-20, y + 60); for (const p of P) x.lineTo(...p); x.lineTo(W + 60, y + 60); x.fillStyle = fillV(x, y - amp, y + 14, [[0, dark], [1, bot]]); x.fill();
  for (let i = 1; i < P.length - 1; i += 2) { const [a, b] = P[i], [c, d] = P[i + 1], h = d - b; x.fillStyle = fillV(x, b, d, [[0, lit], [1, 'rgba(120,190,196,0)']]); x.beginPath(); x.moveTo(a, b); let py = b; for (let s = 1; s <= 5; s++) { const t = s / 5; py = b + h * t; x.lineTo(a - (s % 2 ? 1 : -1) * amp * .035 - amp * .06 * t, py); } x.lineTo(c, d); x.closePath(); x.fill(); }
}
function igloo(x, X, Y, k) { // cam iglo
  const r = 35 * k; halo(x, X, Y - 14 * k, 120 * k, '255,164,80', .42); x.save(); x.beginPath(); x.arc(X, Y - 2 * k, r, Math.PI, 0); x.closePath(); x.clip(); const g = x.createRadialGradient(X - 4 * k, Y - 8 * k, 2, X, Y - 6 * k, r * 1.1); g.addColorStop(0, '#ffe9b8'); g.addColorStop(.4, '#ffbf68'); g.addColorStop(.8, '#c96a34'); g.addColorStop(1, '#6e3a3c'); x.fillStyle = g; x.fillRect(X - r, Y - r - 4, 2 * r, r + 4);
  // içeride kitap okuyan biri, lamba ve yatak
  x.fillStyle = 'rgba(74,30,26,.88)'; x.beginPath(); x.roundRect(X - 25 * k, Y - 9.5 * k, 34 * k, 9 * k, 2.4 * k); x.fill(); x.beginPath(); x.roundRect(X - 27 * k, Y - 15 * k, 5 * k, 15 * k, 2 * k); x.fill(); x.beginPath(); x.arc(X - 14.6 * k, Y - 19 * k, 3.7 * k, 0, 7); x.fill(); x.beginPath(); x.moveTo(X - 21 * k, Y - 8 * k); x.quadraticCurveTo(X - 20 * k, Y - 16 * k, X - 14 * k, Y - 15.6 * k); x.quadraticCurveTo(X - 8 * k, Y - 14 * k, X - 7.6 * k, Y - 9 * k); x.lineTo(X + 7 * k, Y - 9 * k); x.lineTo(X + 7 * k, Y - 6 * k); x.lineTo(X - 21 * k, Y - 6 * k); x.fill();
  x.fillStyle = '#fff6e0'; x.beginPath(); x.moveTo(X - 7 * k, Y - 12.6 * k); x.lineTo(X - 10 * k, Y - 17.2 * k); x.lineTo(X - 6.6 * k, Y - 16.4 * k); x.lineTo(X - 3 * k, Y - 17.6 * k); x.lineTo(X - 1.6 * k, Y - 12.8 * k); x.closePath(); x.fill(); x.fillStyle = 'rgba(74,30,26,.88)'; x.fillRect(X + 15 * k, Y - 17 * k, 1.2 * k, 16 * k); x.fillStyle = '#fff3cf'; x.beginPath(); x.moveTo(X + 11.6 * k, Y - 16 * k); x.lineTo(X + 13.4 * k, Y - 22 * k); x.lineTo(X + 17.8 * k, Y - 22 * k); x.lineTo(X + 19.6 * k, Y - 16 * k); x.fill(); halo(x, X + 15.6 * k, Y - 18 * k, 19 * k, '255,240,196', .75); x.restore();
  x.save(); x.beginPath(); x.arc(X, Y - 2 * k, r, Math.PI, 0); x.closePath(); x.clip(); x.strokeStyle = 'rgba(214,240,246,.62)'; x.lineWidth = .9 * k; for (const f of [.3, .58, .82]) { x.beginPath(); x.ellipse(X, Y - 2 * k - r * f, r * Math.sqrt(1 - f * f), 2.4 * k, 0, 0, 7); x.stroke(); } for (const f of [-.78, -.4, 0, .4, .78]) { x.beginPath(); x.ellipse(X, Y - 2 * k, Math.abs(f) * r + .1, r, 0, f < 0 ? Math.PI : Math.PI * 1.5, f < 0 ? Math.PI * 1.5 : 0); x.stroke(); } x.restore();
  x.beginPath(); x.arc(X, Y - 2 * k, r, Math.PI, 0); x.strokeStyle = 'rgba(206,244,240,.95)'; x.lineWidth = 1.5 * k; x.stroke(); x.strokeStyle = 'rgba(130,255,200,.7)'; x.lineWidth = 2.2 * k; x.lineCap = 'round'; x.beginPath(); x.arc(X, Y - 2 * k, r * .92, Math.PI * 1.13, Math.PI * 1.4); x.stroke();
  x.fillStyle = fillV(x, Y - 8 * k, Y + 5 * k, [[0, '#e6f5f6'], [1, '#6f9eae']]); x.beginPath(); x.moveTo(X - 47 * k, Y + 5 * k); x.quadraticCurveTo(X - 41 * k, Y - 7 * k, X - 33 * k, Y - 5 * k); x.quadraticCurveTo(X - 12 * k, Y + 1.4 * k, X, Y); x.quadraticCurveTo(X + 14 * k, Y + 1 * k, X + 33 * k, Y - 5.4 * k); x.quadraticCurveTo(X + 42 * k, Y - 7 * k, X + 48 * k, Y + 5 * k); x.fill();
}
function deer(x, X, Y, k, f) { // ren geyiği silueti
  x.save(); x.translate(X, Y); x.scale(k * f, k); x.fillStyle = x.strokeStyle = '#0b1f2b'; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(-13, -19); x.bezierCurveTo(-8, -23.5, 4, -22.6, 9, -23); x.bezierCurveTo(12, -26, 13, -30, 15, -33.4); x.bezierCurveTo(17, -36, 20, -35, 21.4, -33); x.lineTo(26.4, -29.6); x.bezierCurveTo(27, -27.4, 24.4, -26.6, 22, -27.4); x.bezierCurveTo(19, -27, 18, -22, 15.4, -17); x.bezierCurveTo(12, -12, 6, -12.6, 1, -12.6); x.bezierCurveTo(-5, -12, -9, -11, -12, -12.4); x.bezierCurveTo(-15.4, -14, -15.4, -17, -13, -19); x.fill(); x.beginPath(); x.moveTo(-14, -19.6); x.lineTo(-16.8, -17.4); x.lineTo(-13.6, -16); x.fill();
  x.lineWidth = 2.3; for (const L of [[[-11, -14], [-12.6, -7], [-11.4, 0]], [[-8, -13], [-7.6, -7], [-8.8, 0]], [[9, -14], [8.4, -7], [9, 0]], [[12, -15], [13.4, -7], [12.6, 0]]]) { x.beginPath(); L.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.stroke(); }
  x.lineWidth = 1.25; for (const [d, s] of [[0, 1], [2.6, .86]]) { x.beginPath(); x.moveTo(17 + d, -34.6); x.bezierCurveTo(12 + d, -40, 11 + d, -46 * s, 15 + d, -51 * s); x.moveTo(12.8 + d, -41); x.quadraticCurveTo(9 + d, -42, 7.6 + d, -46); x.moveTo(12.6 + d, -45); x.quadraticCurveTo(9.4 + d, -47, 9.6 + d, -50.6); x.moveTo(16 + d, -36); x.quadraticCurveTo(20.6 + d, -38, 21.6 + d, -42); x.stroke(); }
  x.strokeStyle = 'rgba(120,255,196,.5)'; x.lineWidth = .8; x.beginPath(); x.moveTo(-13, -19.4); x.bezierCurveTo(-8, -24, 4, -23, 9, -23.4); x.bezierCurveTo(12, -26.4, 13, -30.4, 15, -33.8); x.stroke(); x.restore();
}
function scene(c, W, H, base, q, small) {
  const x = sheet2d(c, W, H, q), R = rng(68), k = Math.min(1.3, Math.max(1, W / 430)), gy = base - 46 * k; // gy: göl kıyısı
  x.fillStyle = fillV(x, 0, gy, [[0, '#050b1a'], [.45, '#0a1a30'], [.8, '#0f3447'], [1, '#1c5560']]); x.fillRect(0, 0, W, H); stars(x, W, gy * .9, R, W * H / 1900, .12); x.save(); x.globalCompositeOperation = 'lighter'; x.translate(W * .4, gy * .5); x.scale(1, .55); halo(x, 0, 0, W * .8, '40,190,140', .2); x.restore();
  if (small) x.drawImage(aurora(31, 1.5), 0, 0, W, gy * .8);
  peaks(x, W, gy - 14 * k, 120 * k, R, '#17384c', 'rgba(150,214,214,.62)', '#123442'); peaks(x, W, gy - 2, 66 * k, R, '#0f2b3c', 'rgba(170,236,224,.6)', '#0e2836'); x.fillStyle = fillV(x, gy - 40, gy + 4, [[0, 'rgba(120,220,200,0)'], [1, 'rgba(120,220,200,.3)']]); x.fillRect(0, gy - 40, W, 44);
  for (const [f, s] of [[-.01, 78], [.07, 58], [.135, 40], [.46, 34], [.52, 46], [.94, 66], [1.01, 84]]) pine(x, W * f, gy + 3, s * k, '#0a202c', 'rgba(158,214,218,.6)', R);
  // göl
  x.fillStyle = fillV(x, gy, H, [[0, '#2c7a7c'], [.09, '#1a5363'], [.34, '#10303f'], [.75, END]]); x.fillRect(0, gy, W, H); x.save(); x.beginPath(); x.rect(0, gy + 1, W, H); x.clip(); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < W / 9; i++) { x.save(); x.translate(R() * W, gy + 10); x.scale(.16 + R() * .22, 1); halo(x, 0, 0, 40 + R() * 44, '70,240,176', .1 + R() * .16); x.restore(); } x.translate(W * .73, gy + 13 * k); x.scale(1, .2); halo(x, 0, 0, 104 * k, '255,150,70', .55); x.restore();
  x.lineCap = 'round'; for (let i = 0; i < 17; i++) { let a = R() * W, b = gy + 8 + R() ** 1.3 * (H - gy) * .55, t = R() * 6.28; x.strokeStyle = `rgba(206,250,244,${.1 + R() * .22})`; x.lineWidth = .5 + R() * .6; x.beginPath(); x.moveTo(a, b); for (let s = 0; s < 5; s++) { t += (R() - .5) * 1.1; a += Math.cos(t) * (8 + R() * 16); b += Math.sin(t) * (2 + R() * 4); x.lineTo(a, Math.max(gy + 6, b)); } x.stroke(); }
  // kıyı karı
  const n = noise1(17); for (const [o, a, top, bot] of [[0, 4, '#9fd2d6', '#3b7383'], [6, 3, '#d8f0f1', '#5b93a2']]) { x.fillStyle = fillV(x, gy - 6 + o, gy + 9 + o, [[0, top], [1, bot]]); for (const [l, r] of [[-10, W * (.36 - o * .012)], [W * (.52 + o * .008), W + 10]]) { x.beginPath(); x.moveTo(l, gy + 8 + o); for (let i = 0; i <= 24; i++) { const t = i / 24, e = Math.min(1, Math.min(l < 0 ? 9 : t, r > W ? 9 : 1 - t) * 6); x.lineTo(l + (r - l) * t, gy + 6 + o - (6 + a * n(t * 5 + o)) * e); } x.lineTo(r, gy + 8 + o); x.fill(); } }
  deer(x, W * .22, gy + 6, .95 * k, 1); deer(x, W * .1, gy + 5, .66 * k, 1); igloo(x, W * .73, gy + 9 * k, 1.04 * k); x.fillStyle = fillV(x, base + 10, H, [[0, 'rgba(10,28,40,0)'], [.7, END]]); x.fillRect(0, base + 10, W, H);
  return { sky: gy * .8, lake: [gy + 8, 74 * k], glow: [[W * .73, gy - 8 * k, 96 * k, 72 * k, '255,170,84', .36]] };
}

class Sky { // dalgalanan ışıklar, göz kırpan buz tozu ve arada kayan yıldız
  constructor(e, info) {
    this.e = e; this.sky = info.sky; const mk = (top, hh, o) => { const c = canvas(AW, AH); c.style.cssText = `position:absolute;left:0;top:${top}px;width:100%;height:${hh}px;opacity:${o}`; e.back.children[0].after(c); return c.getContext('2d'); };
    this.b = mk(info.lake[0], info.lake[1], .34); this.a = mk(0, info.sky, 1); this.t = Math.random() * 400; this.F = Array.from({ length: 34 }, () => ({ x: Math.random() * e.W, y: Math.random() * e.H, v: 5 + Math.random() * 11, p: Math.random() * 6.28, s: 1.1 + Math.random() * 2.2, r: .5 + Math.random() * 1.1 })); this.star = 4; this.G = 0; this.draw(1);
  }
  draw(k) { const c = aurora(this.t, k); this.a.clearRect(0, 0, AW, AH); this.a.drawImage(c, 0, 0); this.b.setTransform(1, 0, 0, -1, 0, AH); this.b.clearRect(0, 0, AW, AH); this.b.drawImage(c, 0, AH * .3, AW, AH * .7, 0, 0, AW, AH); }
  gust(d) { this.G = clamp(this.G - d * 60, -110, 110); this.rush = 1; } scroll(d) { for (const f of this.F) f.y -= d * .1; } thin() { this.F.length = Math.max(10, this.F.length * .6 | 0); }
  step(x, q, dt, now, lull, k) {
    this.rush = (this.rush || 0) * Math.exp(-dt * 1.2); this.t += dt * lull * (1.5 + 9 * this.rush); if (k % 2) this.draw(.85 + .15 * lull); this.G *= Math.exp(-dt * 1.3); x.setTransform(q, 0, 0, q, 0, 0); const { W, H } = this.e; x.fillStyle = '#e6fff6';
    for (const f of this.F) { f.p += dt * f.s; f.y += f.v * dt; f.x += (4 * Math.sin(now / 5000 + f.s * 9) + this.G * .5) * dt; if (f.y > H - 30) { f.y = -4; f.x = Math.random() * W; } else if (f.y < -40) f.y += H; if (f.x < -4) f.x += W + 8; else if (f.x > W + 4) f.x -= W + 8; const a = Math.max(0, Math.sin(f.p)) ** 6; if (a < .03) continue; x.globalAlpha = a * lull * .95; const r = f.r * (.7 + a); x.beginPath(); x.moveTo(f.x, f.y - 3 * r); x.quadraticCurveTo(f.x, f.y, f.x + 3 * r, f.y); x.quadraticCurveTo(f.x, f.y, f.x, f.y + 3 * r); x.quadraticCurveTo(f.x, f.y, f.x - 3 * r, f.y); x.quadraticCurveTo(f.x, f.y, f.x, f.y - 3 * r); x.fill(); }
    this.star -= dt; if (this.star < 0) { if (!this.m) this.m = { x: W * (.15 + Math.random() * .7), y: this.sky * (.06 + Math.random() * .35), d: Math.random() < .5 ? -1 : 1, t: 0 }; const m = this.m; m.t += dt / .75; if (m.t >= 1) { this.m = null; this.star = 7 + Math.random() * 13; } else { const a = m.x + m.d * m.t * 150, b = m.y + m.t * 62, l = 58 * Math.sin(Math.PI * m.t), g = x.createLinearGradient(a, b, a - m.d * l, b - l * .41); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(190,255,230,0)'); x.globalAlpha = lull * Math.sin(Math.PI * m.t); x.strokeStyle = g; x.lineWidth = 1.6; x.lineCap = 'round'; x.beginPath(); x.moveTo(a, b); x.lineTo(a - m.d * l, b - l * .41); x.stroke(); } }
  }
}

// ---- buz
let moteS, chipS;
class Ice extends Surface {
  static grip = .3; rest = 16000; refill = .075;
  constructor(w, h, q, box) {
    super(w, h, q); const W = this.w, n = this.H.length, R = rng(23), nn = noise2(51), nb = noise1(4); this.E = new Float32Array(n); this.U = new Float32Array(n); this.L = new Float32Array(n); this.ph = 0; moteS ||= (() => { const c = canvas(64, 64), x = c.getContext('2d'); halo(x, 32, 32, 32, '96,255,190', .8); halo(x, 32, 32, 9, '236,255,246', 1); return c; })(); chipS ||= (() => { const c = canvas(64, 64), x = c.getContext('2d'); x.fillStyle = 'rgba(214,248,252,.95)'; x.beginPath(); x.moveTo(30, 6); x.lineTo(52, 28); x.lineTo(38, 58); x.lineTo(14, 36); x.fill(); x.fillStyle = 'rgba(120,190,210,.8)'; x.beginPath(); x.moveTo(30, 6); x.lineTo(34, 34); x.lineTo(14, 36); x.fill(); return c; })();
    const cell = 21, cw = Math.ceil(w / cell) + 2, P = Array.from({ length: cw * (Math.ceil(h / cell) + 2) }, (_, i) => [((i % cw) - .5 + (R() - .5) * .95) * cell, ((i / cw | 0) - .5 + (R() - .5) * .95) * cell, R() * 2 - 1, R() * 2 - 1, R()]);
    for (const b of box) {
      for (let j = Math.floor(b.y * q); j < (b.y + b.h) * q; j++) for (let i = Math.floor(b.x * q); i < (b.x + b.w) * q; i++) {
        const px = i / q, py = j / q, e = inside(b, px, py); if (e <= 0) continue; const k = j * W + i, wx = px + 1.3 * nn(px / 3, py / 3), wy = py + 1.3 * nn(px / 3 + 20, py / 3); let f1 = 99, f2 = 99, p0 = P[0]; const ci = wx / cell + .5 | 0, cj = wy / cell + .5 | 0; // çatlaklarla ayrılmış buz yüzleri
        for (let a = Math.max(0, cj - 1); a <= cj + 2; a++) for (let c = Math.max(0, ci - 1); c <= ci + 2; c++) { const p = P[a * cw + c]; if (!p) continue; const d = Math.hypot(wx - p[0], wy - p[1]); if (d < f1) { f2 = f1; f1 = d; p0 = p; } else if (d < f2) f2 = d; }
        const crack = Math.exp(-(f2 - f1) / .75), vein = (1 - Math.abs(nn(px / 5 + 40, py / 5))) ** 9, rim = Math.exp(-e / 3.2); this.T[k] = step(0, 1.2, e) * clamp(.6 + .08 * p0[4] + .3 * rim + .05 * nn(px / 9, py / 9), 0, 1);
        this.L[k] = clamp(.2 + .15 * (p0[2] * (px - p0[0]) + p0[3] * (py - p0[1])) / 9 + .13 * p0[4] + .42 * crack + .1 * vein + .66 * rim + (e < 9 && py < b.y + 11 ? .22 * (1 - e / 9) : 0), 0, 1.25); this.G[k] = clamp(.35 + .9 * crack + .5 * vein + .5 * rim, 0, 1.6);
      }
      // sarkıtlar
      const room = h - b.y - b.h - 1; if (room > 5) for (let a = b.x + b.r * .62; a < b.x + b.w - b.r * .62; a += 5 + R() * 11) { const l = Math.min(room, (5 + R() ** 1.6 * 19) * (.65 + .35 * nb(a / 30))), hw = 1.5 + l * .1 + R(), dx = Math.max(0, b.x + b.r - a, a - (b.x + b.w - b.r)), y0 = b.y + b.h - b.r + Math.sqrt(b.r * b.r - dx * dx) - 1.6; for (let j = y0 * q | 0; j < (y0 + l) * q && j < this.h; j++) { const t = (j / q - y0) / l, r = hw * (1 - t) ** .8 * (1 + .12 * Math.sin(t * 13)) + .25; for (let i = (a - r - 1) * q | 0; i <= (a + r + 1) * q; i++) { const u = (i / q - a) / r, m = step(1.15, .75, Math.abs(u)), k = j * W + i; if (m > this.T[k]) { this.T[k] = m * .86; this.L[k] = clamp(.42 + .75 * Math.exp(-((u + .38) ** 2) / .05) - .22 * Math.abs(u) + .3 * t, 0, 1.2); this.G[k] = .9; } } } }
    }
  }
  light(x0 = 0, y0 = 0, x1 = this.w, y1 = this.h) {
    const { w, h, H, L, E, U, T } = this, d = this.im.data; x0 = Math.max(1, x0 | 0); y0 = Math.max(1, y0 | 0); x1 = Math.min(w - 1, Math.ceil(x1)); y1 = Math.min(h - 1, Math.ceil(y1)); if (x1 <= x0 || y1 <= y0) return;
    for (let y = y0; y < y1; y++) for (let x = x0, i = y * w + x; x < x1; x++, i++) {
      const v = H[i], t = E[i], o = i * 4; if (v < .015 && t < .015) { d[o + 3] = 0; continue; }
      const edge = T[i] > .4 ? Math.max(0, Math.min(.6, (H[i - 1] - H[i + 1]) * .5 + H[i - w] - H[i + w])) : 0, l = Math.min(1.25, L[i] + edge); let r = 8 + 226 * l * l, g = 92 + 160 * l, b = 138 + 122 * l, a = Math.min(.96, v * (.42 + .66 * l));
      if (t > .015) { const c = ((U[i] - Math.floor(U[i])) * 255 | 0) * 3, m = Math.min(1, t * 1.15), z = Math.max(0, t - .62) * 1.9, A = Math.max(a, m * .92), f = m / (m + a * .55); r += (HUES[c] + (255 - HUES[c]) * z - r) * f; g += (HUES[c + 1] + (255 - HUES[c + 1]) * z - g) * f; b += (HUES[c + 2] + (255 - HUES[c + 2]) * z - b) * f; a = A; }
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = a * 255;
    }
    this.x.putImageData(this.im, 0, 0, x0, y0, x1 - x0, y1 - y0);
  }
  rub(x, y, dx, dy, tap) {
    const { w, h, H, E, U, T, q } = this, r = this.nib(dx, dy, tap, 8, 18), X = x * q, Y = y * q, A = r * q, B = r * (1 + (r - 8) / 24) * q, m = 1.6; let sum = 0; this.ph += tap ? .12 : Math.hypot(dx, dy) / 7 > 1 ? .016 : .006; const x0 = Math.max(0, X - A * m | 0), x1 = Math.min(w, X + A * m), y0 = Math.max(0, Y - B * m | 0), y1 = Math.min(h, Y + B * m);
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const e = Math.hypot((i - X) / A, (j - Y) / B), k = j * w + i; if (e >= m || !(T[k] > 0)) continue; if (e < 1) { const cut = H[k] * (1 - step(.62, 1, e)); H[k] -= cut; sum += cut; } const z = Math.hypot((i - X) / A, (j - Y) / (A * .8)), g = z < m ? ((m - Math.max(z, .5)) / (m - .5)) ** 1.1 : 0; if (g > E[k]) { E[k] = g; U[k] = this.ph + (j - Y) / h * .22; } }
    this.mark(x0 - 2, y0 - 2, x1 + 2, y1 + 2); this.warm(x0, y0, x1, y1); return [sum / (q * q), r];
  }
  puff(v, x, y, vx, vy, r) { const o = []; if (Math.random() < .5) o.push({ x: x + (Math.random() - .5) * r, y: y + (Math.random() - .5) * 18, vx: clamp(vx, -160, 160) * .25 + (Math.random() - .5) * 50, vy: -20 - Math.random() * 60, g: -16, r: 1.6 + Math.random() * 2.6, a: .95, l: .7 + Math.random() * .9, s: moteS }); if (v > 14) for (let i = 0; i < Math.min(3, v / 60 + 1) | 0; i++) o.push({ x: x + (Math.random() - .5) * 2 * r, y: y + Math.random() * 22, vx: clamp(vx, -240, 240) * (.2 + Math.random() * .4) + (Math.random() - .5) * 80, vy: -30 - Math.random() * 90, g: 560, r: .9 + Math.random() * 1.7, a: .9, l: .5 + Math.random() * .4, s: chipS }); return o; }
  cool(dt) { return this.chill(dt, 2.1); }
}

export default { caps: true, behind: true, scene, surface: (w, h, q, box) => new Ice(w, h, q, box), live: (e, info) => new Sky(e, info) };
