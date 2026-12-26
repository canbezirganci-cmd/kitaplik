// İstanbul'da Kar: Galata Kulesi, karşı kıyıda camiler, Boğaz'dan geçen vapur ve mozaik lambalar. Alt çubuk karlı.
import { h } from '../util.js';
import { WINTERS } from '../settings.js';
import { rng, noise1, canvas, sheet2d, fillV, halo, stars, fog } from './ortak.js';
import { Snowfall, snowBar } from './yagis.js';

const END = WINTERS.istanbul.end, SNOW = '#d3ddf4';
const lin = (x, a, b, ...s) => { const g = x.createLinearGradient(a, 0, b, 0); s.forEach((v, i) => g.addColorStop(i / (s.length - 1), v)); return g; };

function mosque(x, X, Y, k, col, snow) { // karşı kıyıdaki siluet: ana kubbe, yarım kubbeler, dört minare
  const dome = (cx, by, r, f = .86) => { x.fillStyle = col; x.beginPath(); x.ellipse(X + cx * k, Y - by * k, r * k, r * f * k, 0, Math.PI, 0); x.fill(); x.fillRect(X + (cx - .5) * k, Y - (by + r * f + 5) * k, 1 * k, 6 * k); x.fillStyle = snow; x.beginPath(); x.ellipse(X + cx * k, Y - by * k, r * k, r * f * k, 0, Math.PI * 1.12, Math.PI * 1.72); x.ellipse(X + (cx + r * .1) * k, Y - (by - r * .12) * k, r * .86 * k, r * f * .82 * k, 0, Math.PI * 1.72, Math.PI * 1.12, true); x.fill(); };
  const min = (cx, hh) => { x.fillStyle = col; x.fillRect(X + (cx - 1.3) * k, Y - hh * k, 2.6 * k, hh * k); for (const b of [.62, .8]) x.fillRect(X + (cx - 2.3) * k, Y - hh * b * k, 4.6 * k, 1.6 * k); x.beginPath(); x.moveTo(X + (cx - 1.7) * k, Y - hh * k); x.lineTo(X + cx * k, Y - (hh + 13) * k); x.lineTo(X + (cx + 1.7) * k, Y - hh * k); x.fill(); x.fillStyle = 'rgba(255,206,130,.95)'; for (const b of [.62, .8]) x.fillRect(X + (cx - 1.9) * k, Y - (hh * b + 1.2) * k, 3.8 * k, .9 * k); };
  min(-34, 62); min(34, 62); x.fillStyle = col; x.fillRect(X - 30 * k, Y - 17 * k, 60 * k, 17 * k); x.fillRect(X - 19 * k, Y - 27 * k, 38 * k, 12 * k); dome(-20, 17, 9.5); dome(20, 17, 9.5); dome(0, 27, 17, .82); min(-46, 48); min(46, 48);
  x.fillStyle = 'rgba(255,196,112,.85)'; for (let i = -26; i <= 26; i += 5.2) { x.beginPath(); x.roundRect(X + (i - .9) * k, Y - 10 * k, 1.8 * k, 4.4 * k, 1 * k); x.fill(); } for (let i = -13; i <= 13; i += 4.4) x.fillRect(X + (i - .7) * k, Y - 24.5 * k, 1.4 * k, 2.4 * k);
}
function house(x, X, Y, w, hh, col, R, lit, dim) {
  x.fillStyle = lin(x, X, X + w, col[0], col[1]); x.fillRect(X, Y - hh, w, hh + 3); const n = Math.max(2, Math.round(w / 7.4)), s = w / n; for (let b = Y - hh + 6; b < Y - 3; b += 10.5) for (let i = 0; i < n; i++) { const on = R() < lit, a = X + i * s + s * .24, ww = s * .52; if (on && !dim) halo(x, a + ww / 2, b + 3, 7, '255,170,80', .22); x.fillStyle = on ? ['#ffd592', '#ffc06a', '#ffe4b4', '#ffab58'][R() * 4 | 0] : 'rgba(14,16,40,.55)'; x.globalAlpha = on && dim ? .6 : 1; x.fillRect(a, b, ww, 6); x.globalAlpha = 1; if (on) { x.fillStyle = 'rgba(70,36,30,.6)'; x.fillRect(a + ww / 2 - .3, b, .6, 6); } x.fillStyle = 'rgba(211,221,244,.65)'; x.fillRect(a - .6, b + 6, ww + 1.2, .8); }
  const gable = R() < .5, r = gable ? 5 + w * .16 : 2.4; x.fillStyle = dim ? '#8f9cc6' : SNOW; x.beginPath(); if (gable) { x.moveTo(X - 2, Y - hh + .8); x.lineTo(X + w / 2, Y - hh - r); x.lineTo(X + w + 2, Y - hh + .8); x.quadraticCurveTo(X + w * .75, Y - hh + 2.4, X + w / 2, Y - hh + .9); x.quadraticCurveTo(X + w * .25, Y - hh + 2.6, X - 2, Y - hh + .8); } else x.roundRect(X - 1.4, Y - hh - r, w + 2.8, r + 1.2, 1.6); x.fill();
  if (R() < .5) { const c = X + w * (.2 + R() * .55); x.fillStyle = col[1]; x.fillRect(c, Y - hh - r - 3.5, 3.4, 5); x.fillStyle = dim ? '#8f9cc6' : SNOW; x.fillRect(c - .5, Y - hh - r - 4.5, 4.4, 1.5); }
}
function tower(x, X, Y, k) { // Galata Kulesi, alttan ışıklı
  const P = (...p) => { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](X + a * k, Y - b * k)); x.closePath(); }, stone = (r, d = 0) => lin(x, X - r * k, X + r * k, `rgb(${92 - d},${74 - d},${84 - d})`, `rgb(${196 - d},${146 - d},${112 - d})`, `rgb(${158 - d},${112 - d},${98 - d})`, `rgb(${74 - d},${58 - d},${78 - d})`);
  halo(x, X, Y - 60 * k, 95 * k, '255,170,90', .3); P([-15.5, 0], [15.5, 0], [14, 78], [-14, 78]); x.fillStyle = stone(15); x.fill(); x.fillStyle = fillV(x, Y - 78 * k, Y, [[0, 'rgba(30,20,50,.42)'], [.7, 'rgba(30,20,50,0)'], [1, 'rgba(255,196,120,.3)']]); x.fill();
  x.strokeStyle = 'rgba(50,30,44,.28)'; x.lineWidth = .5 * k; for (let b = 5; b < 78; b += 5) { x.beginPath(); x.moveTo(X - 15 * k, Y - b * k); x.quadraticCurveTo(X, Y - (b - 1.4) * k, X + 15 * k, Y - b * k); x.stroke(); }
  const win = (a, b, w, hh, c = '#ffd48e') => { x.fillStyle = c; x.beginPath(); x.roundRect(X + (a - w / 2) * k, Y - (b + hh) * k, w * k, hh * k, [w * k / 2, w * k / 2, 0, 0]); x.fill(); }; for (const [a, b] of [[-6, 22], [5, 22], [0, 38], [-7, 54], [6, 54], [0, 66]]) { halo(x, X + a * k, Y - (b + 3) * k, 8 * k, '255,180,90', .4); win(a, b, 2.8, 6); }
  P([-16.4, 77], [16.4, 77], [17, 80], [-17, 80]); x.fillStyle = stone(17, -14); x.fill(); P([-14.6, 80], [14.6, 80], [14.6, 93], [-14.6, 93]); x.fillStyle = stone(15, 10); x.fill(); halo(x, X, Y - 86 * k, 26 * k, '255,176,84', .5); for (let i = -2.5; i <= 2.5; i++) win(i * 4.7 * (1 - Math.abs(i) * .02), 82, 3.1, 8.4, '#ffdc9c');
  P([-17.6, 93], [17.6, 93], [17, 95.6], [-17, 95.6]); x.fillStyle = stone(17, -14); x.fill(); x.fillStyle = SNOW; x.fillRect(X - 17.4 * k, Y - 96.8 * k, 34.8 * k, 1.5 * k); P([-11.4, 96], [11.4, 96], [11.4, 105], [-11.4, 105]); x.fillStyle = stone(12, 4); x.fill(); for (let i = -2; i <= 2; i++) win(i * 4.4, 97.5, 2.4, 5.6);
  P([-13.4, 105], [13.4, 105], [0, 139]); x.fillStyle = lin(x, X - 13 * k, X + 13 * k, '#4a4d78', '#737aa8', '#3b3c66'); x.fill(); x.fillStyle = SNOW; x.beginPath(); x.moveTo(X, Y - 139 * k); x.quadraticCurveTo(X - 6 * k, Y - 120 * k, X - 14 * k, Y - 104.6 * k); for (const [a, b] of [[-9, 108.6], [-5.4, 105.6], [-2.4, 112], [1.4, 108.4], [3, 118]]) x.quadraticCurveTo(X + (a - 2.2) * k, Y - (b - 3) * k, X + a * k, Y - b * k); x.quadraticCurveTo(X + 2 * k, Y - 128 * k, X, Y - 139 * k); x.fill();
  x.fillStyle = '#e8bd6c'; x.fillRect(X - .5 * k, Y - 146 * k, 1 * k, 8 * k); x.beginPath(); x.arc(X, Y - 142 * k, 1.5 * k, 0, 7); x.fill();
}
// Şehir Hatları vapuru, yansımasıyla; sağa bakar
function ferry(k, q) {
  const c = canvas(1, 1), x = sheet2d(c, 132 * k, 70 * k, q); x.scale(k, k);
  const draw = () => {
    for (let i = 0; i < 9; i++) { const t = i / 8; halo(x, 55 - t * 46, 9 - Math.sin(t * 3) * 3 - t * 2, 4 + t * 7, '196,200,224', .2 * (1 - t) + .02); }
    x.fillStyle = '#f0ece6'; x.beginPath(); x.moveTo(12, 34); x.lineTo(126, 33); x.quadraticCurveTo(121, 40, 116, 46); x.lineTo(16, 46); x.quadraticCurveTo(12, 41, 12, 34); x.fill(); x.fillStyle = '#23233c'; x.beginPath(); x.moveTo(13.4, 40); x.lineTo(121, 39.6); x.lineTo(116, 46); x.lineTo(16, 46); x.closePath(); x.fill(); x.fillStyle = '#b9423c'; x.fillRect(16, 44.6, 100.6, 1.4);
    x.fillStyle = '#e4e0de'; x.fillRect(20, 25, 88, 9.6); x.fillStyle = '#f5f1ea'; x.fillRect(27, 16.4, 68, 9); for (const [y, a, b, w] of [[27, 23, 105, 5.8], [18.4, 30, 92, 5.4]]) for (let i = a; i < b; i += 7.6) { x.fillStyle = '#ffce7e'; x.fillRect(i, y, w, 5); x.fillStyle = 'rgba(255,244,214,.7)'; x.fillRect(i, y, w, 1.4); }
    x.fillStyle = '#efebe4'; x.fillRect(80, 10, 15, 7); x.fillStyle = '#ffe2a8'; x.fillRect(82, 11.6, 11.6, 3.2); x.fillStyle = SNOW; for (const [a, y, w] of [[25, 15, 56], [18, 23.8, 10], [94, 23.8, 16], [78.6, 8.6, 18]]) { x.beginPath(); x.roundRect(a, y, w, 2, 1); x.fill(); }
    x.fillStyle = '#e3a53a'; x.beginPath(); x.moveTo(52, 15.4); x.lineTo(53, 6); x.lineTo(62, 6); x.lineTo(63, 15.4); x.fill(); x.fillStyle = '#22223a'; x.fillRect(52.8, 4, 9.4, 3); x.fillStyle = '#b8322f'; x.beginPath(); x.arc(57.5, 11, 1.9, 0, 7); x.fill(); x.fillStyle = '#d8d4d0'; x.fillRect(104, 12, .9, 13); x.fillRect(24, 13, .8, 12); halo(x, 104.5, 11.6, 7, '255,236,200', .9); halo(x, 24.4, 12.6, 5, '255,120,90', .8);
  };
  x.save(); x.globalAlpha = .3; x.translate(0, 91); x.scale(1, -1); draw(); x.restore(); const g = x.createLinearGradient(0, 46, 0, 68); g.addColorStop(0, 'rgba(0,0,0,.1)'); g.addColorStop(1, '#000'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 46, 132, 24); x.globalCompositeOperation = 'source-over'; draw();
  x.strokeStyle = 'rgba(226,234,255,.55)'; x.lineWidth = 1.1; x.lineCap = 'round'; for (const [a, b, y] of [[0, 20, 46.6], [6, 118, 47], [112, 128, 46]]) { x.beginPath(); x.moveTo(a, y); x.quadraticCurveTo((a + b) / 2, y + 1.6, b, y); x.stroke(); }
  c.style.cssText = `position:absolute;left:0;top:0;width:${132 * k}px;height:${70 * k}px;will-change:transform`; return c;
}

function scene(c, W, H, base, q, small) {
  const x = sheet2d(c, W, H, q), R = rng(1453), n1 = noise1(34), k = Math.min(1.3, Math.max(1, W / 430)), wl = base - 50 * k;
  x.fillStyle = fillV(x, 0, wl, [[0, '#0d1430'], [.4, '#18224a'], [.72, '#37386e'], [.9, '#6a5078'], [1, '#9a6a70']]); x.fillRect(0, 0, W, H); stars(x, W, wl * .6, R, W * H / 7000, .25);
  const mx = W * .24, my = wl - 246 * k; halo(x, mx, my, 74 * k, '226,226,255', .24); x.fillStyle = '#f4efdf'; x.beginPath(); x.arc(mx, my, 13 * k, .55, 5.05); x.arc(mx + 5.6 * k, my - 2.6 * k, 10.6 * k, 4.75, .85, true); x.fill(); // hilal
  // karşı kıyı
  x.fillStyle = '#50497a'; x.beginPath(); x.moveTo(0, wl); for (let i = 0; i <= W; i += 5) x.lineTo(i, wl - 26 * k - 9 * n1(i / 60)); x.lineTo(W, wl); x.fill(); for (let i = 0; i < W * .62; i += 5 + R() * 5) { const b = 6 + R() * 12; x.fillStyle = ['#46406f', '#3f3a69', '#544c7c'][R() * 3 | 0]; x.fillRect(i, wl - 24 * k - b, 8, b + 30); x.fillStyle = 'rgba(196,206,240,.6)'; x.fillRect(i, wl - 24 * k - b - 1, 8, 1.4); if (R() < .6) { x.fillStyle = 'rgba(255,200,120,.8)'; x.fillRect(i + 2 + R() * 3, wl - 21 * k - b * R(), 1.3, 1.8); } }
  mosque(x, W * .2, wl - 29 * k, .98 * k, '#3b3766', 'rgba(196,206,240,.72)'); mosque(x, W * .435, wl - 26 * k, .52 * k, '#4b4576', 'rgba(196,206,240,.5)'); fog(x, W, wl - 18 * k, 34 * k, '190,150,170', .34);
  // Galata yamacı
  const hx = W * .73, D = [['#594468', '#3b3158'], ['#6a4c5c', '#46344f'], ['#4b5280', '#353a62'], ['#75584f', '#4b3848']], F = [['#8a5a52', '#553949'], ['#a5774f', '#654850'], ['#4d6488', '#34406a'], ['#7b4a5a', '#4b3150'], ['#b08d6c', '#6d5558'], ['#56786f', '#36495c']];
  const hill = a => Math.max(0, 1 - Math.abs(a - hx) / (W * .4 + 20)) ** .8; tower(x, hx - 4 * k, wl - 62 * k, 1.12 * k);
  for (const [lift, set, dim] of [[62, D, 1], [38, D, 1], [15, F, 0], [-3, F, 0]]) for (let a = hx - W * .36 - R() * 12; a < W + 10;) { const w = (15 + R() * 13) * k, m = a + w / 2, l = hill(m), hh = (19 + R() * 18) * k; if (l > .05) house(x, a, wl - 3 - lift * l * k, w, hh * (.65 + .35 * l), set[R() * set.length | 0], R, dim ? .42 : .56, dim); a += w + (dim ? .5 : 1.2); }
  // rıhtım, lambalar
  x.fillStyle = fillV(x, wl - 4, wl + 2, [[0, SNOW], [.35, '#8f97bd'], [1, '#2c3056']]); x.fillRect(hx - W * .42, wl - 3.4, W, 5); for (let a = hx - W * .38; a < W; a += 30 * k) { x.fillStyle = '#23254a'; x.fillRect(a, wl - 16 * k, 1.2, 13 * k); halo(x, a + .6, wl - 17 * k, 13 * k, '255,204,130', .85); }
  // su ve yansımalar
  x.fillStyle = fillV(x, wl, H, [[0, '#4d4672'], [.1, '#2c3262'], [.34, '#1b2349'], [.7, END]]); x.fillRect(0, wl + 1.4, W, H); x.save(); x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < W / 2.6; i++) { const a = R() * W, near = a > hx - W * .4, l = (10 + R() * 44) * (near ? 1 : .6) * k; x.fillStyle = `rgba(255,${160 + R() * 60 | 0},${80 + R() * 50 | 0},${(near ? .16 : .07) * (.4 + R())})`; for (let y = 0; y < l; y += 3.1) { const w = 1.4 + R() * 3.6; x.fillRect(a - w / 2 + (R() - .5) * 2.6, wl + 3 + y, w, 1.5); } } halo(x, hx - 4 * k, wl + 8, 60 * k, '255,170,90', .2); x.restore();
  for (let i = 0; i < 60; i++) { const y = wl + 4 + R() ** 1.4 * (H - wl) * .7, w = 6 + R() * 26; x.fillStyle = `rgba(190,200,240,${.05 + R() * .1})`; x.fillRect(R() * W, y, w, .9); }
  x.fillStyle = fillV(x, base + 20, H, [[0, 'rgba(22,29,60,0)'], [.6, END]]); x.fillRect(0, base + 20, W, H);
  const gull = (a, b, s) => { x.strokeStyle = 'rgba(236,240,255,.85)'; x.lineWidth = 1.3 * s; x.lineCap = 'round'; x.beginPath(); x.moveTo(a - 8 * s, b - 2 * s); x.quadraticCurveTo(a - 4 * s, b - 6 * s, a, b); x.quadraticCurveTo(a + 4 * s, b - 6 * s, a + 8 * s, b - 2.6 * s); x.stroke(); }; gull(W * .43, wl - 118 * k, .9); gull(W * .5, wl - 132 * k, .65); gull(W * .37, wl - 140 * k, .55);
  const fy = base - 63 * k; if (small) x.drawImage(ferry(k * .95, 2), W * .1, fy, 125 * k, 66 * k);
  return { ferry: [k, fy], glow: [[hx - 4 * k, wl - 150 * k, 70 * k, 84 * k, '255,180,96', .26], [hx + 8 * k, wl - 26 * k, W * .3, 54 * k, '255,168,86', .2]] };
}

// ---- mozaik lambalar
function lamps() {
  const W = Math.min(innerWidth, 1600), n = Math.max(4, Math.round(W / 68)), c = canvas(1, 1), q = Math.min(2, devicePixelRatio || 1), x = sheet2d(c, W, 64, q), R = rng(29), B = [], C = [['46,196,190', '#0e5f66'], ['240,92,70', '#7a1a1e'], ['255,190,84', '#8a4a12'], ['90,136,255', '#1c2a7c'], ['96,206,120', '#12562f'], ['226,96,190', '#64184f']]; c.style.cssText = `width:${W}px;height:64px`;
  for (let i = 0; i < n; i++) {
    const X = (i + .5) * W / n, r = 7.6 + (i * 7 % 3) * 1.5, Y = 26 + (i * 5 % 4) * 5.2 + r * .4, [a, b] = C[i % 6]; B.push([X, Y, a]); x.strokeStyle = fillV(x, 0, Y, [[0, 'rgba(214,170,96,0)'], [.5, 'rgba(214,170,96,.9)']]); x.lineWidth = 1; x.setLineDash([1.8, 1.2]); x.beginPath(); x.moveTo(X, 0); x.lineTo(X, Y - r - 3); x.stroke(); x.setLineDash([]);
    halo(x, X, Y, r * 2.7, a, .5); const g = x.createRadialGradient(X, Y + 1, 0, X, Y, r); g.addColorStop(0, '#fff4d6'); g.addColorStop(.34, `rgb(${a})`); g.addColorStop(1, b); x.fillStyle = g; x.beginPath(); x.ellipse(X, Y, r, r * .94, 0, 0, 7); x.fill();
    x.save(); x.clip(); for (const [ry, m, s] of [[-.6, 5, 1.1], [-.22, 7, 1.45], [.2, 7, 1.45], [.6, 5, 1.1]]) for (let j = 0; j < m; j++) { const t = (j + .5) / m * 2 - 1, px = X + Math.sin(t * 1.45) * r * Math.sqrt(1 - ry * ry), py = Y + ry * r; x.fillStyle = [`rgba(255,246,220,.85)`, `rgba(${C[(i + 2) % 6][0]},.85)`, `rgba(${C[(i + 3) % 6][0]},.7)`][(j + (ry * 5 | 0) + 9) % 3]; x.beginPath(); x.moveTo(px, py - s); x.lineTo(px + s * .9, py); x.lineTo(px, py + s); x.lineTo(px - s * .9, py); x.fill(); } x.restore();
    x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.ellipse(X - r * .4, Y - r * .45, r * .2, r * .13, -.6, 0, 7); x.fill(); x.fillStyle = lin(x, X - 4, X + 4, '#8a5f28', '#f0cc84', '#8a5f28'); x.beginPath(); x.roundRect(X - 3.6, Y - r - 3, 7.2, 3.6, 1.4); x.fill(); x.beginPath(); x.roundRect(X - 2.4, Y + r * .9 - .4, 4.8, 2.2, 1); x.fill(); x.beginPath(); x.arc(X, Y + r * .9 + 3, 1.2, 0, 7); x.fill();
  }
  const glow = o => B.filter((_, i) => i % 2 === o).map(([a, b, v]) => `radial-gradient(24px circle at ${a.toFixed(1)}px ${b.toFixed(1)}px,rgba(${v},.42),rgba(${v},.12) 50%,transparent)`).join(','); return h('div.zincir.lamba', { 'aria-hidden': 'true', style: { width: W + 'px' } }, c, h('i.isp', { style: { background: glow(0) } }), h('i.isp', { style: { background: glow(1) } }));
}

class Bosphorus extends Snowfall { // kar + ağır ağır gidip gelen vapur
  constructor(e, { ferry: [k, y] }) { super(e); this.k = k; this.y = y; this.c = ferry(k * .95, e.q); e.back.children[0].after(this.c); this.x = e.W * .08; this.d = 1; this.t = 0; this.put(); }
  put() { const w = 125 * this.k; this.c.style.transform = `translate3d(${(this.x + (this.d < 0 ? w : 0)).toFixed(2)}px,${(this.y + .7 * Math.sin(this.t * .9)).toFixed(2)}px,0) rotate(${(.35 * Math.sin(this.t * .7)).toFixed(3)}deg) scaleX(${this.d})`; }
  step(x, q, dt, now, lull, k) { super.step(x, q, dt, now, lull); this.t += dt; const w = 125 * this.k; this.x += this.d * 6.5 * lull * dt; if (this.x > this.e.W + 30) this.d = -1; else if (this.x < -w - 30) this.d = 1; if (k % 2) this.put(); }
}

export default { caps: true, header: lamps, scene, surface: snowBar, live: (e, info) => new Bosphorus(e, info) };
