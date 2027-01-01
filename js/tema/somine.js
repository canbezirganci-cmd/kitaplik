// Şömine Başı: loş oda, canlı ateş, karlı pencere ve koltuk. Alt çubukta köz var: parmak geçince alevlenir,
// kıvılcım saçar, kenarları kor gibi yanıp yavaşça söner.
import { h, clamp } from '../util.js';
import { WINTERS } from '../settings.js';
import { rng, ramp, noise1, noise2, step, canvas, sheet2d, fillV, halo, pine, stars, inside, Surface } from './ortak.js';

const END = WINTERS.somine.end;
// Kor rengi: 0 sönük … 1 beyaza yakın sarı
const heat = v => v < .35 ? [90 + 420 * v, 14 + 60 * v, 10] : v < .7 ? [237 + 40 * (v - .35), 35 + 300 * (v - .35), 10 + 60 * (v - .35)] : [252, 140 + 330 * (v - .7), 31 + 480 * (v - .7)];
const HEAT = ramp(heat);
let sparkS;
function spark() { const c = canvas(64, 64), x = c.getContext('2d'); halo(x, 32, 32, 32, '255,122,36', .85); halo(x, 32, 32, 13, '255,214,130', 1); halo(x, 32, 32, 7, '255,250,226', 1); return c; }

// ---- çam dalı: başlıkta ve şömine rafında
function branch(x, P, size, R, { berry = 0, bulb = 0 } = {}) { // P: eğri üstündeki noktalar
  x.lineCap = 'round'; for (let pass = 0; pass < 3; pass++) for (const [a, b] of P) for (let i = 0; i < 5; i++) { const t = R() * 6.283, l = size * (.55 + R() * .6), sag = size * .16; x.strokeStyle = [['#132a20', '#183326'], ['#1f4a33', '#245439'], ['#3c7450', '#4f8a5e']][pass][i % 2]; x.globalAlpha = pass === 2 ? .7 : 1; x.lineWidth = size * (pass === 2 ? .055 : .1); const u = a + (R() - .5) * size * .5, v = b + (R() - .5) * size * .45; x.beginPath(); x.moveTo(u, v); x.quadraticCurveTo(u + Math.cos(t) * l * .5, v + Math.sin(t) * l * .4, u + Math.cos(t) * l, v + Math.sin(t) * l * .62 + sag); x.stroke(); } x.globalAlpha = 1;
  const at = []; for (const [i, [a, b]] of P.entries()) { if (berry && i % berry === (berry >> 1)) for (const [dx, dy] of [[-.16, .1], [.14, .16], [0, -.1]]) { const u = a + dx * size * 1.3, v = b + dy * size * 1.3, r = size * .125, g = x.createRadialGradient(u - r * .3, v - r * .4, 0, u, v, r); g.addColorStop(0, '#ff8a72'); g.addColorStop(.4, '#cf2a26'); g.addColorStop(1, '#6d0f14'); x.fillStyle = g; x.beginPath(); x.arc(u, v, r, 0, 7); x.fill(); } if (bulb && i % bulb === 1) { const u = a + (R() - .5) * size * .4, v = b + size * (.1 + R() * .3); at.push([u, v]); halo(x, u, v, size * .62, '255,190,100', .9); halo(x, u, v, size * .16, '255,246,216', 1); } }
  return at;
}
function bow(x, X, Y, k) { const L = (...p) => { x.beginPath(); x.moveTo(X, Y); x.bezierCurveTo(...p.map((v, i) => i % 2 ? Y + v * k : X + v * k)); }; x.lineCap = x.lineJoin = 'round'; for (const d of [-1, 1]) { L(d * 2, 3, d * 5, 9, d * 5.5, 14); x.lineWidth = 3 * k; x.strokeStyle = '#8f1d20'; x.stroke(); L(d * 4, -8, d * 13, -7, d * 11, 0); x.bezierCurveTo(X + d * 11 * k, Y + 5 * k, X + d * 4 * k, Y + 3 * k, X, Y); x.fillStyle = fillV(x, Y - 7 * k, Y + 5 * k, [[0, '#e8534a'], [1, '#9c1f22']]); x.fill(); } x.fillStyle = '#c93a35'; x.beginPath(); x.arc(X, Y, 2.5 * k, 0, 7); x.fill(); }
function garland() {
  const W = Math.min(innerWidth, 1600), n = Math.max(2, Math.round(W / 196)), s = W / n, c = canvas(1, 1), q = Math.min(2, devicePixelRatio || 1), x = sheet2d(c, W, 56, q), R = rng(61), P = []; for (let i = 0; i <= W / 7; i++) { const t = (i * 7 / s) % 1; P.push([i * 7, 12 + 15 * (1 - (2 * t - 1) ** 2)]); }
  const B = branch(x, P, 14, R, { berry: 9, bulb: 5 }); for (let i = 0; i <= n; i++) bow(x, clamp(i * s, 9, W - 9), 12, .95); c.style.cssText = `width:${W}px;height:56px`;
  const glow = o => B.filter((_, i) => i % 2 === o).map(([a, b]) => `radial-gradient(18px circle at ${a.toFixed(1)}px ${b.toFixed(1)}px,rgba(255,196,110,.5),rgba(255,150,60,.16) 45%,transparent)`).join(','); return h('div.zincir.dal', { 'aria-hidden': 'true', style: { width: W + 'px' } }, c, h('i.isp', { style: { background: glow(0) } }), h('i.isp', { style: { background: glow(1) } }));
}

// ---- oda
function windowPane(x, X, Y, w, hh, R) {
  x.fillStyle = '#1a0f10'; x.fillRect(X - 7, Y - 7, w + 14, hh + 16); x.save(); x.beginPath(); x.rect(X, Y, w, hh); x.clip(); x.fillStyle = fillV(x, Y, Y + hh, [[0, '#0e1a38'], [.6, '#24386a'], [1, '#4c5f96']]); x.fillRect(X, Y, w, hh);
  x.translate(X, Y); stars(x, w, hh * .6, R, 16, .1); halo(x, w * .72, hh * .24, 26, '214,226,255', .55); x.fillStyle = '#e9efff'; x.beginPath(); x.arc(w * .72, hh * .24, 6.4, 0, 7); x.fill(); for (const [f, s] of [[.08, 46], [.3, 34], [.52, 52], [.78, 38], [.97, 50]]) pine(x, w * f, hh + 3, s * hh / 118, '#142144', 'rgba(190,206,244,.7)', R); for (let i = 0; i < 46; i++) { x.fillStyle = `rgba(240,245,255,${.3 + R() * .55})`; x.beginPath(); x.arc(R() * w, R() * hh, .5 + R() * .9, 0, 7); x.fill(); } x.restore();
  x.fillStyle = fillV(x, Y, Y + hh, [[0, '#5b3a2a'], [1, '#6f4630']]); for (const r of [[X + w / 2 - 1.8, Y, 3.6, hh], [X, Y + hh * .48, w, 3.4], [X - 6, Y - 6, w + 12, 6], [X - 6, Y - 6, 6, hh + 12], [X + w, Y - 6, 6, hh + 12]]) x.fillRect(...r); x.fillStyle = '#7d5038'; x.fillRect(X - 11, Y + hh, w + 22, 7); x.fillStyle = 'rgba(255,180,110,.4)'; x.fillRect(X - 11, Y + hh, w + 22, 1);
  x.fillStyle = 'rgba(228,236,252,.9)'; for (const [a, b] of [[0, w / 2 - 1.8], [w / 2 + 1.8, w]]) for (const y of [Y + hh * .48, Y + hh]) { x.beginPath(); x.moveTo(X + a, y); x.quadraticCurveTo(X + a + 3, y - 6, X + a + 12, y - 3.2); x.quadraticCurveTo(X + (a + b) / 2, y - 1, X + b - 9, y - 2.6); x.quadraticCurveTo(X + b - 2, y - 5, X + b, y); x.fill(); }
  for (const d of [0, 1]) { // perde
    const e = d ? X + w + 9 : X - 9, s = d ? 1 : -1; x.beginPath(); x.moveTo(e - s * 20, Y - 12); x.bezierCurveTo(e - s * 17, Y + hh * .35, e - s * 5, Y + hh * .5, e - s * 2, Y + hh * .62); x.bezierCurveTo(e - s * 4, Y + hh * .8, e - s * 9, Y + hh, e - s * 10, Y + hh + 26); x.lineTo(e + s * 9, Y + hh + 26); x.lineTo(e + s * 9, Y - 12); x.closePath(); const g = x.createLinearGradient(e - s * 18, 0, e + s * 9, 0); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, i % 2 ? '#7d2a28' : '#4b1719'); x.fillStyle = g; x.fill(); x.fillStyle = '#d29a4e'; x.fillRect(Math.min(e - s * 5, e + s * 9), Y + hh * .61, 14, 3.4);
  } x.fillStyle = '#8a5a35'; x.fillRect(X - 24, Y - 15, w + 48, 3.6);
}
function chair(x, X, Y, k) { // berjer; ateşe bakan kenarı aydınlık
  const M = (a, b) => [X + a * k, Y - b * k], P = f => { x.beginPath(); f(); x.closePath(); }, B = (...p) => x.bezierCurveTo(...M(p[0], p[1]), ...M(p[2], p[3]), ...M(p[4], p[5])), cl = (a, b, ...s) => { const g = x.createLinearGradient(X + a * k, 0, X + b * k, 0); s.forEach((v, i) => g.addColorStop(i / (s.length - 1), v)); return g; };
  x.fillStyle = 'rgba(6,2,3,.5)'; x.beginPath(); x.ellipse(...M(2, 0), 42 * k, 5 * k, 0, 0, 7); x.fill(); x.fillStyle = '#2a1510'; for (const a of [-27, 25]) x.fillRect(X + a * k, Y - 9 * k, 4 * k, 9 * k);
  P(() => { x.moveTo(...M(-29, 12)); B(-33, 40, -36, 66, -25, 79); B(-15, 88, 12, 88, 21, 79); B(29, 68, 27, 40, 27, 12); }); x.fillStyle = cl(-34, 28, '#173431', '#24504a', '#3f7263'); x.fill();
  x.fillStyle = 'rgba(8,22,20,.55)'; for (const [a, b] of [[-14, 68], [0, 70], [13, 68], [-8, 55], [7, 55]]) { x.beginPath(); x.arc(...M(a, b), 1.5 * k, 0, 7); x.fill(); }
  P(() => { x.moveTo(...M(-24, 28)); B(-24, 36, 22, 36, 24, 28); x.lineTo(...M(25, 16)); x.lineTo(...M(-25, 16)); }); x.fillStyle = cl(-24, 26, '#2b5a52', '#4a8272', '#79a184'); x.fill();
  for (const [a, w] of [[-38, 15], [22, 15]]) { P(() => { x.moveTo(...M(a, 9)); x.lineTo(...M(a, 34)); B(a - 1, 45, a + w + 1, 45, a + w, 34); x.lineTo(...M(a + w, 9)); }); x.fillStyle = a < 0 ? cl(-38, -22, '#14302d', '#2b5750') : cl(22, 38, '#2f6257', '#c08a5a'); x.fill(); } x.fillStyle = cl(-30, 30, '#173733', '#4b7a68'); x.fillRect(X - 25 * k, Y - 17 * k, 49 * k, 8 * k);
  P(() => { x.moveTo(...M(21, 45)); B(26, 47, 36, 46, 39, 41); B(41, 32, 40, 22, 41, 14); x.lineTo(...M(23, 13)); B(24, 24, 20, 34, 21, 45); }); x.fillStyle = cl(20, 42, '#8c3a2a', '#c8643c', '#f0a060'); x.fill(); x.strokeStyle = 'rgba(255,224,180,.55)'; x.lineWidth = 1.2 * k; for (const y of [38, 31, 24, 18]) { x.beginPath(); x.moveTo(...M(22, y)); x.quadraticCurveTo(...M(31, y + 2), ...M(40.5, y - 1)); x.stroke(); }
  x.save(); x.translate(...M(-3, 36)); x.rotate(-.16); x.fillStyle = '#6b2430'; x.fillRect(-11 * k, -1 * k, 22 * k, 3.4 * k); x.fillStyle = '#f3e2c4'; x.fillRect(-10.5 * k, -2.6 * k, 21 * k, 2.4 * k); x.fillStyle = '#8c3340'; x.fillRect(-11 * k, -4 * k, 22 * k, 1.6 * k); x.restore();
}
function stocking(x, X, Y, k, c, lit) { x.save(); x.translate(X, Y); x.scale(k, k); x.beginPath(); x.moveTo(-5, 4); x.lineTo(-4.4, 15); x.bezierCurveTo(-5, 19, -9, 19, -9, 22.4); x.bezierCurveTo(-9, 26.5, -2, 26.4, 1.4, 23.6); x.bezierCurveTo(5, 20.4, 5, 12, 5, 4); x.closePath(); const g = x.createLinearGradient(-8, 0, 6, 0); g.addColorStop(0, c[lit ? 0 : 1]); g.addColorStop(1, c[lit ? 1 : 0]); x.fillStyle = g; x.fill(); x.fillStyle = '#f4ead9'; x.beginPath(); x.roundRect(-6.2, 0, 12.4, 5.6, 2.4); x.fill(); x.restore(); }

function scene(c, W, H, base, q, small) {
  const x = sheet2d(c, W, H, q), R = rng(777), wide = Math.min(1.25, Math.max(1, W / 430)), fl = base - 14, fx = W * .66, k = wide, fw = 84 * k, top = fl - 138 * k;
  x.fillStyle = fillV(x, 0, fl, [[0, '#170d10'], [.45, '#24130f'], [1, '#4a2818']]); x.fillRect(0, 0, W, H); for (let i = 0; i < W; i += 26) { x.fillStyle = i / 26 % 2 ? 'rgba(255,190,130,.018)' : 'rgba(0,0,0,.05)'; x.fillRect(i, 0, 26, fl); }
  halo(x, fx, fl - 60, 300 * k, '255,126,48', .34);
  // lambri
  const wy = fl - 62 * k; x.fillStyle = fillV(x, wy, fl, [[0, '#54301f'], [.08, '#3b2118'], [1, '#2c1813']]); x.fillRect(0, wy, W, fl - wy); x.fillStyle = 'rgba(255,190,120,.25)'; x.fillRect(0, wy, W, 1); for (let i = 8; i < W; i += 46 * k) { x.strokeStyle = 'rgba(12,5,5,.5)'; x.lineWidth = 1; x.strokeRect(i, wy + 9, 38 * k, fl - wy - 18); x.strokeStyle = 'rgba(255,190,130,.09)'; x.strokeRect(i + 1, wy + 10, 38 * k, fl - wy - 18); }
  windowPane(x, W * .5 - 163 * k, fl - 192 * k, 74 * k, 104 * k, R);
  // yer ve halı
  x.fillStyle = fillV(x, fl, H, [[0, '#5a3220'], [.12, '#3a2017'], [.6, END]]); x.fillRect(0, fl, W, H); x.strokeStyle = 'rgba(14,6,5,.45)'; x.lineWidth = 1; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(0, fl + i * i * 2.6); x.lineTo(W, fl + i * i * 2.6); x.stroke(); }
  x.fillStyle = '#6e2623'; x.beginPath(); x.ellipse(fx - 18 * k, fl + 17, 132 * k, 13, 0, 0, 7); x.fill(); x.strokeStyle = '#d6a25c'; x.lineWidth = 1.6; x.beginPath(); x.ellipse(fx - 18 * k, fl + 17, 122 * k, 10.6, 0, 0, 7); x.stroke(); x.fillStyle = 'rgba(30,60,56,.7)'; x.beginPath(); x.ellipse(fx - 18 * k, fl + 17, 84 * k, 7, 0, 0, 7); x.fill();
  // şömine: tuğla gövde
  x.fillStyle = '#2a1512'; x.fillRect(fx - fw, top, 2 * fw, fl - top); const bh = 9.5 * k, bw = 23 * k; for (let r = 0, y = top + 1; y < fl - 2; r++, y += bh) for (let a = fx - fw - (r % 2 ? bw / 2 : 0); a < fx + fw; a += bw) { const l = Math.max(a, fx - fw), e = Math.min(a + bw - 1.3, fx + fw), d = Math.hypot((l + e) / 2 - fx, y - fl + 40), t = clamp(1.25 - d / (118 * k), .12, 1), v = .82 + R() * .3; x.fillStyle = `rgb(${(96 + 112 * t) * v},${(44 + 52 * t) * v},${(34 + 22 * t) * v})`; if (e > l) x.fillRect(l, y, e - l, bh - 1.3); }
  // ağız: kemerli
  const ow = 50 * k, oh = 82 * k, hole = o => { x.beginPath(); x.moveTo(fx - ow - o, fl); x.lineTo(fx - ow - o, fl - oh * .62); x.bezierCurveTo(fx - ow - o, fl - oh - o * 1.2, fx + ow + o, fl - oh - o * 1.2, fx + ow + o, fl - oh * .62); x.lineTo(fx + ow + o, fl); x.closePath(); }; hole(9 * k); x.fillStyle = fillV(x, fl - oh, fl, [[0, '#c2714a'], [1, '#8a4630']]); x.fill(); x.save(); hole(9 * k); x.clip(); x.strokeStyle = 'rgba(42,18,14,.8)'; x.lineWidth = 1.3; for (let i = 0; i < 22; i++) { const a = Math.PI * (1.04 + i / 21 * .92), cy = fl - oh * .52; x.beginPath(); x.moveTo(fx + Math.cos(a) * 20, cy + Math.sin(a) * 14); x.lineTo(fx + Math.cos(a) * 110 * k, cy + Math.sin(a) * 90 * k); x.stroke(); } x.restore();
  hole(0); x.fillStyle = fillV(x, fl - oh, fl, [[0, '#0e0606'], [.5, '#2a0e08'], [1, '#6a240e']]); x.fill(); x.save(); hole(0); x.clip(); halo(x, fx, fl - 12, 66 * k, '255,112,30', .8);
  for (const [a, b, l, t, w] of [[-34, 6, 68, .05, 11], [-30, 15, 58, -.14, 10], [-20, 17, 50, .2, 9]]) { x.save(); x.translate(fx + a * k, fl - b * k); x.rotate(t); const g = x.createLinearGradient(0, -w * k / 2, 0, w * k / 2); g.addColorStop(0, '#6e3a1e'); g.addColorStop(.5, '#2c130c'); g.addColorStop(1, '#ff6a1c'); x.fillStyle = g; x.beginPath(); x.roundRect(0, -w * k / 2, l * k, w * k, 4 * k); x.fill(); x.fillStyle = '#c98a52'; x.beginPath(); x.ellipse(l * k, 0, 2.6 * k, w * k / 2, 0, 0, 7); x.fill(); x.restore(); } if (small) flame(x, fx - 46 * k, fl - 84 * k, 92 * k, 80 * k, 7.3); x.restore();
  // raf ve üstündekiler
  x.fillStyle = 'rgba(8,3,3,.45)'; x.fillRect(fx - fw - 2, top + 4, 2 * fw + 4, 7); x.fillStyle = fillV(x, top - 8, top + 4, [[0, '#a66a3e'], [.2, '#7c4a2b'], [1, '#3d2116']]); x.beginPath(); x.roundRect(fx - fw - 10 * k, top - 8, 2 * fw + 20 * k, 12, 2.5); x.fill(); const my = top - 8;
  for (const [i, [w, hh, col]] of [[7, 25, '#8d3a34'], [6, 29, '#2f5d58'], [8, 23, '#c08a45'], [6, 27, '#3b4470'], [7, 22, '#7b4a63']].entries()) { const a = fx - fw + (4 + [0, 8, 15, 24, 31][i]) * k; x.fillStyle = col; x.fillRect(a, my - hh * k, w * k, hh * k); x.fillStyle = 'rgba(255,226,170,.6)'; x.fillRect(a, my - hh * k + 4, w * k, 1.2); x.fillRect(a, my - 6, w * k, 1); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(a, my - hh * k, 1.4, hh * k); }
  x.fillStyle = '#4a2a1c'; x.beginPath(); x.arc(fx + 4 * k, my - 19 * k, 19 * k, 0, 7); x.fill(); x.fillStyle = '#f6e6c8'; x.beginPath(); x.arc(fx + 4 * k, my - 19 * k, 15 * k, 0, 7); x.fill(); x.strokeStyle = '#3a221a'; x.lineWidth = 1.5 * k; x.lineCap = 'round'; x.beginPath(); x.moveTo(fx + 4 * k, my - 30 * k); x.lineTo(fx + 4 * k, my - 19 * k); x.lineTo(fx - .5 * k, my - 26.5 * k); x.stroke(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.fillStyle = '#6a4630'; x.beginPath(); x.arc(fx + 4 * k + Math.cos(a) * 12.6 * k, my - 19 * k + Math.sin(a) * 12.6 * k, .8 * k, 0, 7); x.fill(); }
  for (const [a, hh] of [[42, 23], [54, 32], [66, 18]]) { const X = fx + a * k; halo(x, X, my - hh * k - 5, 26 * k, '255,176,84', .6); x.fillStyle = fillV(x, my - hh * k, my, [[0, '#fff0cc'], [.3, '#f0cf9c'], [1, '#b98f66']]); x.fillRect(X - 3.6 * k, my - hh * k, 7.2 * k, hh * k); x.fillStyle = '#fff3cf'; x.beginPath(); x.ellipse(X, my - hh * k - 5 * k, 1.8 * k, 4.6 * k, 0, 0, 7); x.fill(); }
  const P = []; for (let i = 0; i <= 34; i++) { const t = i / 34, s = (t * 3) % 1; P.push([fx - fw - 6 * k + t * (2 * fw + 12 * k), top + 1 + 11 * k * (1 - (2 * s - 1) ** 2)]); } branch(x, P, 10.5 * k, R, { berry: 7, bulb: 4 });
  for (const [a, cl] of [[-67, ['#d8443c', '#8c1f22']], [-50, ['#3f7f6c', '#1f4a40']], [67, ['#d8443c', '#8c1f22']]]) stocking(x, fx + a * k, top + 11 * k, 1.12 * k, cl, a < 0);
  // ateşin yere ve odaya vuran ışığı
  x.save(); x.globalCompositeOperation = 'lighter'; x.translate(fx, fl + 12); x.scale(1, .16); halo(x, 0, 0, 190 * k, '255,120,40', .55); x.restore(); chair(x, W * .5 - 120 * k, fl + 13, 1.02 * k);
  x.fillStyle = fillV(x, fl + 34, H, [[0, 'rgba(23,13,13,0)'], [.5, END]]); x.fillRect(0, fl + 34, W, H);
  return { fire: [fx - 50 * k, fl - 88 * k, 100 * k, 85 * k], glow: [[fx, fl - 46 * k, 176 * k, 150 * k, '255,122,44', .34], [fx, fl - 26 * k, 74 * k, 66 * k, '255,170,80', .4]] };
}

// ---- ateş: küçük bir ızgarada hesaplanır, ekran kartı büyütürken yumuşar
const FW = 60, FH = 54, fn = noise2(91); let fc, fx, fi;
function flameTo(t, k = 1) {
  fc ||= canvas(FW, FH); fx ||= fc.getContext('2d'); fi ||= fx.createImageData(FW, FH); const d = fi.data;
  for (let j = 0, o = 0; j < FH; j++) { const v = 1 - j / (FH - 1); for (let i = 0; i < FW; i++, o += 4) {
    const u = i / (FW - 1) * 2 - 1, sway = .16 * fn(t * .7, v * 1.4) * v, a = u + sway + .2 * v * fn(u * 1.6 + 5, v * 1.5 - t * 1.5), n = fn(a * 2.6 + 11, v * 1.9 - t * 2.1) * .62 + fn(a * 5.4, v * 3.8 - t * 3.6) * .34, tall = .84 + .16 * fn(a * 1.9 + 30, t * .8);
    const lick = 1 - Math.abs(fn(a * 2.1 + 40, v * 1.1 - t * 1.3)) * 1.25; // sivri diller
    let I = (.98 * tall - v * 1.28 - a * a * (.8 + v * 1.7) + n * (.42 + v * .5) + (lick - .55) * (.22 + v * .42)) * 1.55 * k; I *= Math.min(1, (1 - Math.abs(u)) * 7) * Math.min(1, j / 5); if (I <= .04) { d[o + 3] = 0; continue; } I = Math.min(1, I); const c = (Math.min(1, .16 + I * (.62 + .22 * n) + (1 - v) * .1) * 255 | 0) * 3; d[o] = HEAT[c]; d[o + 1] = HEAT[c + 1]; d[o + 2] = HEAT[c + 2]; d[o + 3] = Math.min(1, I * 2.1) * (v < .22 ? 90 + 640 * v : 235); } }
  fx.putImageData(fi, 0, 0); return fc;
}
function flame(x, X, Y, w, hh, t) { x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(flameTo(t), X, Y, w, hh); }

class Hearth { // ateş ile havada süzülen kıvılcımlar
  constructor(e, { fire: [X, Y, w, hh] }) { this.e = e; sparkS ||= spark(); this.c = canvas(FW, FH); this.x = this.c.getContext('2d'); Object.assign(this.c.style, { position: 'absolute', left: X + 'px', top: Y + 'px', width: w + 'px', height: hh + 'px' }); e.back.children[0].after(this.c); this.t = Math.random() * 50; this.src = [X + w / 2, Y + hh * .5, w * .4]; this.F = Array.from({ length: 24 }, () => this.born({}, true)); this.G = 0; this.draw(1); }
  draw(k) { this.x.clearRect(0, 0, FW, FH); this.x.drawImage(flameTo(this.t, k), 0, 0); }
  born(f, any) { const [x, y, r] = this.src; f.x = x + (Math.random() - .5) * 2 * r; f.y = y; f.v = 16 + Math.random() * 38; f.l = f.m = 5 + Math.random() * 8; f.r = 1.5 + Math.random() ** 2 * 3; f.p = Math.random() * 6.28; f.s = 9 + Math.random() * 20; if (any) { const a = Math.random() * f.l; f.l -= a; f.y -= f.v * a; f.x += (Math.random() - .5) * 26 * a; } else if (Math.random() < .5) f.w = Math.random() * 3; return f; }
  gust(d) { this.G = clamp(this.G - d * 90, -150, 150); } scroll(d) { for (const f of this.F) f.y -= d * .12; } thin() { this.F.length = Math.max(8, this.F.length * .6 | 0); }
  step(x, q, dt, now, lull, k) {
    this.t += dt * lull; if (k % 2) this.draw(.82 + .18 * lull); this.G *= Math.exp(-dt * 1.3); x.setTransform(q, 0, 0, q, 0, 0);
    for (const f of this.F) { if (f.w > 0) { f.w -= dt; continue; } f.l -= dt; if (f.l <= 0 || f.y < -8) { this.born(f); continue; } f.p += dt * 1.1; f.y -= f.v * dt; f.x += (Math.cos(f.p) * f.s + this.G + 5 * Math.sin(now / 3000)) * dt; const a = f.l / f.m; x.globalAlpha = lull * Math.min(1, (1 - a) * 9, a * 2.2) * (.62 + .38 * Math.sin(now / 90 + f.p * 7)); x.drawImage(sparkS, f.x - f.r, f.y - f.r, 2 * f.r, 2 * f.r); }
  }
}

// ---- köz
class Embers extends Surface {
  static grip = .4; rest = 14000; refill = .07;
  depth(x) { return super.depth(x, this.h / this.q * .7, 9); } // köz altta durur: o sütunda köz varsa hareket siler, sekme değiştirmez
  constructor(w, h, q, box) {
    super(w, h, q); const W = this.w, n = this.H.length, R = rng(19), n1 = noise1(12), n2 = noise2(44); this.E = new Float32Array(n); this.K = new Float32Array(n); this.S = new Float32Array(n); this.g = canvas(W, this.h); this.gx = this.g.getContext('2d'); this.gi = this.gx.createImageData(W, this.h); this.breath = 0;
    // Kömür parçaları: en yakın iki merkezin farkı aralarındaki çatlağı verir
    const cell = 9.5, cw = Math.ceil(w / cell) + 2, P = Array.from({ length: cw * (Math.ceil(h / cell) + 2) }, (_, i) => [((i % cw) - .5 + (R() - .5) * .85) * cell, ((i / cw | 0) - .5 + (R() - .5) * .85) * cell, .75 + R() * .5]);
    for (const b of box) for (let j = Math.floor(b.y * q); j < (b.y + b.h) * q; j++) for (let i = Math.floor(b.x * q); i < (b.x + b.w) * q; i++) {
      const px = i / q, py = j / q, e = inside(b, px, py); if (e <= 0) continue; const k = j * W + i, wx = px + 1.6 * n2(px / 4, py / 4), wy = py + 1.6 * n2(px / 4 + 20, py / 4); let f1 = 99, f2 = 99, s = 1; const ci = wx / cell + .5 | 0, cj = wy / cell + .5 | 0;
      for (let a = Math.max(0, cj - 1); a <= cj + 2; a++) for (let c = Math.max(0, ci - 1); c <= ci + 2; c++) { const p = P[a * cw + c]; if (!p) continue; const d = Math.hypot(wx - p[0], (wy - p[1]) * 1.15); if (d < f1) { f2 = f1; f1 = d; s = p[2]; } else if (d < f2) f2 = d; }
      const u = (px - b.x) / b.w, bowl = 15 * (2 * u - 1) ** 4, line = b.y + b.h - 25 - bowl - 6 * n1(px / 21) - 3 * n1(px / 7 + 50), pile = step(line - 2, line + 3, py - (f1 - 3) * .5), dust = .2 * step(line - 26, line, py) * (.6 + .4 * n2(px / 5, py / 5));
      this.T[k] = Math.max(pile, dust) * step(0, 1.4, e); this.K[k] = Math.exp(-(f2 - f1) / 1.25) * pile; this.S[k] = Math.max(0, 1 - f1 / (7.2 * s)) * 3.4 * pile + .35 * n2(px / 1.4, py / 1.4); this.G[k] = .5 + .5 * R();
    }
    // Kömürün üst yüzündeki kül: biçim değişmediği için bir kez hesaplanır
    const S = this.S, A = this.A = new Float32Array(n), s = q * .42; for (let i = W + 1; i < n - W - 1; i++) { const nx = (S[i - 1] - S[i + 1]) * s, ny = (S[i - W] - S[i + W]) * s; A[i] = clamp((-.25 * nx - .8 * ny + .3) / Math.sqrt(nx * nx + ny * ny + 1), 0, 1) ** 2; } this.S = null;
  }
  light(x0 = 0, y0 = 0, x1 = this.w, y1 = this.h) {
    const { w, h, H, A, K, E } = this, d = this.im.data, g = this.gi.data; x0 = Math.max(1, x0 | 0); y0 = Math.max(1, y0 | 0); x1 = Math.min(w - 1, Math.ceil(x1)); y1 = Math.min(h - 1, Math.ceil(y1)); if (x1 <= x0 || y1 <= y0) return;
    for (let y = y0; y < y1; y++) for (let x = x0, i = y * w + x; x < x1; x++, i++) {
      const v = H[i], t = E[i], o = i * 4; if (v < .02 && t < .02) { d[o + 3] = g[o + 3] = 0; continue; }
      const ash = A[i] * Math.min(1, v * 1.4), hv = Math.max(0, Math.min(1, K[i] * .5 + t * (.55 + .6 * K[i]) - ash * .16)), c = (hv * 255 | 0) * 3, m = Math.min(1, hv * 1.7), a = Math.max(Math.min(1, v * 1.15) * .97, Math.min(.9, t * .85));
      d[o] = (34 + 150 * ash) * (1 - m) + HEAT[c] * m; d[o + 1] = (25 + 138 * ash) * (1 - m) + HEAT[c + 1] * m; d[o + 2] = (25 + 132 * ash) * (1 - m) + HEAT[c + 2] * m; d[o + 3] = a * 255;
      g[o] = 255; g[o + 1] = 128; g[o + 2] = 36; g[o + 3] = (K[i] * v * .85 + t * .2) * 235;
    }
    this.x.putImageData(this.im, 0, 0, x0, y0, x1 - x0, y1 - y0); this.gx.putImageData(this.gi, 0, 0, x0, y0, x1 - x0, y1 - y0);
  }
  rub(x, y, dx, dy, tap) {
    const { w, h, H, E, T, q } = this, r = tap ? 12 : 20, X = x * q, Y = y * q, A = r * q, B = (tap ? 13 : 31) * q, m = 1.45; let sum = 0; const x0 = Math.max(0, X - A * m | 0), x1 = Math.min(w, X + A * m), y0 = Math.max(0, Y - B * m | 0), y1 = Math.min(h, Y + B * m);
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const e = Math.hypot((i - X) / A, (j - Y) / B), k = j * w + i; if (e >= m || !(T[k] > 0)) continue; if (e < 1) { const cut = H[k] * (1 - step(.7, 1, e)); H[k] -= cut; sum += cut; E[k] = Math.max(E[k], (.35 + .5 * Math.min(1, cut * 3)) * (1 - e * e * .6)); } if (e > .72) { const z = Math.sin((e - .72) / (m - .72) * Math.PI) * Math.min(1, H[k] * 1.6); if (z > E[k]) E[k] = z; } }
    this.mark(x0 - 2, y0 - 2, x1 + 2, y1 + 2); this.warm(x0, y0, x1, y1); return [sum / (q * q), r];
  }
  puff(v, x, y, vx, vy, r) { const n = v < 2 ? 0 : 1 + Math.min(4, v / 45) | 0; return Array.from({ length: n }, () => ({ x: x + (Math.random() - .5) * 2 * r, y: y + (Math.random() - .1) * 24, vx: clamp(vx, -220, 220) * (.2 + Math.random() * .5) + (Math.random() - .5) * 80, vy: -50 - Math.random() * 190, g: 70, r: 1.5 + Math.random() ** 2 * 3.4, a: 1, l: .5 + Math.random() * .8, s: sparkS })); }
  cool(dt, e) { // korlar söner; sönük halde de közün içi ağır ağır nefes alır
    this.breath += dt; if (this.chill(dt, .85)) return true;
    if (e.lull && e.k % 4 === 0) e.dirty = true; return false;
  }
  over(x, q, ox, oy) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = .34 + .2 * Math.sin(this.breath * 1.5) + .08 * Math.sin(this.breath * 4.3); x.drawImage(this.g, Math.round(ox * q), oy * q); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
}

export default { header: garland, scene, surface: (w, h, q, box) => new Embers(w, h, q, box), live: (e, info) => new Hearth(e, info) };
