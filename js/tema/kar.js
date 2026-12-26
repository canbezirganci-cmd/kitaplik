// Kar Gecesi: çam ormanı, ışıkları yanan kulübe, ampul zinciri. Alt çubuk karlı.
import { h } from '../util.js';
import { WINTERS } from '../settings.js';
import { rng, noise1, sheet2d, fillV, stars, ridge, fog, halo, pine } from './ortak.js';
import { Snowfall, snowBar } from './yagis.js';

const END = WINTERS.kar.end;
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
function scene(c, W, H, base, q) { // base: alt çubuğun üst kenarı, q: css pikseli başına nokta
  const x = sheet2d(c, W, H, q), R = rng(2027), n1 = noise1(5), gy = base - 30, wide = Math.min(1.35, Math.max(1, W / 430));
  x.fillStyle = fillV(x, 0, gy, [[0, '#0b1122'], [.38, '#121a33'], [.68, '#232545'], [.88, '#44345a'], [1, '#6b4858']]); x.fillRect(0, 0, W, H);
  stars(x, W, gy * .72, R, W * H / 4200);
  const rg = (...a) => ridge(x, W, H, n1, ...a), fg = (...a) => fog(x, W, ...a);
  rg(gy - 74, 26, 92, 3, '#4b4a72', '#3a3459'); fg(gy - 46, 40, '122,92,120');
  for (let i = -6; i < W + 12; i += 9 + R() * 8) pine(x, i, gy - 22 - 8 * n1(i / 80 + 20), 26 + R() * 24, '#2b2d50', 'rgba(150,160,205,.32)', R); fg(gy - 16, 30, '98,82,120');
  rg(gy - 14, 9, 120, 11, '#53608f', '#2d3a63');
  const cx = W * .5 + 22 * wide, k = .86 * wide, cy = gy + 6;
  for (const [f, s] of [[.02, 92], [.13, 70], [.235, 104], [.34, 62], [.9, 98], [1.0, 80]]) pine(x, W * f, gy + 3 + 5 * n1(f * 9), s * wide * (.94 + R() * .12), '#141a34', 'rgba(176,190,228,.62)', R);
  halo(x, cx + 42 * k, cy - 10, 150 * wide, '255,150,70', .2); const win = cabin(x, cx, cy, k);
  pine(x, cx - 25 * wide, cy + 5, 66 * wide, '#16233a', 'rgba(190,203,236,.6)', R, true); halo(x, cx - 25 * wide, cy + 3 - 66 * wide * 1.03, 13, '255,214,140', .95);
  rg(gy + 16, 6, 150, 30, '#7484b4', '#26325a');
  x.save(); x.globalCompositeOperation = 'lighter'; x.translate(cx + 40 * k, gy + 15); x.scale(1, .2); halo(x, 0, 0, 118 * wide, '255,146,64', .42); x.restore();
  rg(gy + 38, 8, 118, 44, '#55659a', END); x.fillStyle = fillV(x, gy + 40, H, [[0, 'rgba(27,36,64,0)'], [.75, END]]); x.fillRect(0, gy + 40, W, H);
  const mx = win.reduce((a, p) => a + p[0], 0) / win.length; return { glow: [[mx, win[0][1], 90 * k, 62 * k, '255,165,80']] };
}

// Işık zinciri: başlığın üstünde, sayfayla birlikte kayar
function garland() {
  const W = Math.min(innerWidth, 1600), n = Math.max(3, Math.round(W / 132)), s = W / n, sag = 15, B = [], y = t => 4 + sag * (1 - (2 * t - 1) ** 2); let d = `M0 4`;
  for (let i = 0; i < n; i++) { d += `Q${(i + .5) * s} ${4 + 2 * sag} ${(i + 1) * s} 4`; for (const t of [.14, .38, .62, .86]) B.push([(i + t) * s, y(t), (t - .5) * -26]); }
  const C = ['#ffd79a', '#ffc273', '#ffe6bd', '#ffb765'], glow = o => B.filter((_, i) => i % 2 === o).map(([a, b]) => `radial-gradient(22px circle at ${a.toFixed(1)}px ${(b + 9).toFixed(1)}px,rgba(255,206,130,.72),rgba(255,164,72,.26) 34%,rgba(255,150,60,.07) 66%,transparent)`).join(',');
  const e = h('div.zincir', { 'aria-hidden': 'true', style: { width: W + 'px' } }, h('i.isp', { style: { background: glow(0) } }), h('i.isp', { style: { background: glow(1) } }));
  e.insertAdjacentHTML('beforeend', `<svg width="${W}" height="44" viewBox="0 0 ${W} 44"><path d="${d}" fill="none" stroke="#2a3a34" stroke-width="1.6"/><path d="${d}" fill="none" stroke="rgba(190,215,205,.25)" stroke-width=".6" transform="translate(0 -.5)"/>${B.map(([a, b, r], i) => `<g transform="translate(${a.toFixed(1)} ${b.toFixed(1)}) rotate(${r.toFixed(1)})"><rect x="-1.9" y="-.6" width="3.8" height="4.4" rx="1.1" fill="#26332f"/><path d="M-2.5 3.6C-3.9 7-3.3 10.6 0 13.6 3.3 10.6 3.9 7 2.5 3.6z" fill="${C[i % 4]}"/><path d="M-1.3 5.2c-.7 1.9-.5 3.6.4 5" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width=".9" stroke-linecap="round"/></g>`).join('')}</svg>`);
  return e;
}

export default { caps: true, scene, header: garland, surface: snowBar, live: e => new Snowfall(e) };
