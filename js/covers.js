// Kapak üretici: başlıktan renk ve desen seçer ya da kitaptaki bir resmi kapağa çevirir.
import { FONTS } from './settings.js';

const PAL = [['#0f2a3d', '#1f5d73', '#f2c46d', '#e8704a'], ['#3a1226', '#8a2f45', '#f5b78a', '#f0e2cc'], ['#12302a', '#2f6b52', '#f0d48a', '#e58b5a'], ['#1b1a3f', '#4a3f8f', '#f3a6b8', '#ffd98a'], ['#4a1d10', '#a8492a', '#ffd9a0', '#2b1a14'], ['#22262e', '#4f6272', '#e9b872', '#d8e2e6'], ['#0c2f4a', '#2a7f9e', '#ffe0b0', '#f07f63'], ['#2d1b2e', '#6a3a63', '#f7c873', '#e4735f']];
export const hash = s => { let k = 7; for (const x of s) k = (k * 31 + x.codePointAt(0)) >>> 0; return k; };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export async function load(src) { const own = src instanceof Blob, u = own ? URL.createObjectURL(src) : src, i = new Image(); i.src = u; try { await i.decode(); } finally { if (own) setTimeout(() => URL.revokeObjectURL(u), 5000); } return i; }
const blob = c => new Promise(r => c.toBlob(r, 'image/jpeg', .9));
function stats(img) {
  const c = mk(40, 60), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 40, 60); const d = x.getImageData(0, 0, 40, 60).data, bg = [d[4 * 41], d[4 * 41 + 1], d[4 * 41 + 2]]; let same = 0, sat = 0, R = 0, G = 0, B = 0, T = 0;
  for (let i = 0; i < d.length; i += 4) { const [r, g, b] = [d[i], d[i + 1], d[i + 2]], s = (Math.max(r, g, b) - Math.min(r, g, b)) / 255, w = .02 + s; if (Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]) < 60) same++; sat += s; R += r * w; G += g * w; B += b * w; T += w; }
  const n = d.length / 4; return { flat: same / n, sat: sat / n, tone: [R / T, G / T, B / T] };
}
export async function coverStats(b) { return stats(await load(b)); }
// Düz beyaz (ya da düz gri) yazı sayfası mı?
export async function isPlain(b) { const s = await coverStats(b); return s.flat > .84 && s.sat < .09; }
export function dark([r, g, b], L = 62) { const l = r * .3 + g * .6 + b * .1 || 1, k = Math.min(1, L / l); return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`; }

export function wrap(x, text, w, max) {
  const out = []; let l = ''; for (const t of text.split(/\s+/)) { const n = l ? l + ' ' + t : t; if (x.measureText(n).width <= w || !l) l = n; else { out.push(l); l = t; } } if (l) out.push(l);
  if (out.length > max) { out.length = max; let z = out[max - 1]; while (z && x.measureText(z + '…').width > w) z = z.slice(0, -1); out[max - 1] = z.trimEnd() + '…'; } return out;
}
export function fitText(x, text, w, max, size, min, font) { for (let s = size; ; s -= 3) { x.font = font(s); const L = wrap(x, text, w, 99); if ((L.length <= max && L.every(l => x.measureText(l).width <= w)) || s <= min) return { s, L: wrap(x, text, w, max) }; } }
export const serif = (w, st = '') => s => `${st} ${w} ${s}px ${FONTS.literata.f}`;
export const fontsReady = () => Promise.race([Promise.allSettled(['700 40px Literata', '500 40px Literata', 'italic 500 40px Literata'].map(f => document.fonts.load(f, 'aşğıİ'))), new Promise(r => setTimeout(r, 2500))]);

export async function makeCover({ title, author, img, seed = hash(title) }) {
  await fontsReady(); const W = 480, H = 720, c = mk(W, H), x = c.getContext('2d'); let rnd = seed || 1; const R = () => (rnd = (rnd * 48271) % 2147483647) / 2147483647; R(); R();
  let ink = '#fdf3e2', ty = 470;
  if (img) {
    const i = await load(img), t = stats(i), bg = dark(t.tone, 46), hh = 430, k = Math.max(W / i.naturalWidth, hh / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k; x.fillStyle = bg; x.fillRect(0, 0, W, H); x.drawImage(i, (W - w) / 2, (hh - h) / 2, w, h);
    const g = x.createLinearGradient(0, hh - 130, 0, hh + 2); g.addColorStop(0, bg.replace('rgb', 'rgba').replace(')', ',0)')); g.addColorStop(1, bg); x.fillStyle = g; x.fillRect(0, hh - 130, W, 134); x.fillStyle = bg; x.fillRect(0, hh, W, H - hh);
  } else {
    const p = PAL[seed % PAL.length], g = x.createLinearGradient(0, 0, W * .3, H); g.addColorStop(0, p[1]); g.addColorStop(1, p[0]); x.fillStyle = g; x.fillRect(0, 0, W, H); const kind = Math.floor(seed / 8) % 4;
    if (kind === 0) { // güneş ve dalgalar
      const sx = 130 + R() * 220, r = 78 + R() * 34; x.fillStyle = p[2]; x.beginPath(); x.arc(sx, 190, r, 0, 7); x.fill();
      for (let i = 0; i < 5; i++) { x.globalAlpha = .5 + i * .12; x.fillStyle = i % 2 ? p[0] : i === 2 ? p[3] : p[1]; x.beginPath(); const y = 232 + i * 40, f = 1 + R(), o = R() * 6; x.moveTo(0, H); for (let q = 0; q <= W; q += 8) x.lineTo(q, y + Math.sin(q / W * 6.28 * f + o) * 20); x.lineTo(W, H); x.fill(); } x.globalAlpha = 1; const s = x.createLinearGradient(0, 380, 0, 470); s.addColorStop(0, 'transparent'); s.addColorStop(1, p[0]); x.fillStyle = s; x.fillRect(0, 380, W, H);
    } else if (kind === 1) { // iç içe yaylar
      const cx = R() < .5 ? 0 : W; for (let i = 7; i > 0; i--) { x.fillStyle = [p[2], p[0], p[3], p[1]][i % 4]; x.beginPath(); x.arc(cx, 0, i * 58, 0, 7); x.fill(); }
    } else if (kind === 2) { // üst üste geçen daireler
      x.globalCompositeOperation = 'screen'; [[150, 190, 118, p[3]], [300, 150, 96, p[2]], [280, 290, 122, p[1]], [130, 330, 70, p[2]]].forEach(([a, b, r, f]) => { x.globalAlpha = .72; x.fillStyle = f; x.beginPath(); x.arc(a + R() * 40 - 20, b + R() * 30 - 15, r, 0, 7); x.fill(); }); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    } else { // eş yükselti çizgileri
      x.lineWidth = 5; const cx = 150 + R() * 180, a = R() * 6; for (let i = 1; i < 13; i++) { x.strokeStyle = i === 3 ? p[3] : p[2]; x.globalAlpha = i === 3 ? 1 : .85 - i * .055; x.beginPath(); for (let q = 0; q <= 6.3; q += .06) { const r = i * 23 * (1 + .13 * Math.sin(q * 3 + a + i * .22)); x.lineTo(cx + Math.cos(q) * r, 210 + Math.sin(q) * r * .86); } x.closePath(); x.stroke(); } x.globalAlpha = 1; const s = x.createLinearGradient(0, 360, 0, 460); s.addColorStop(0, 'transparent'); s.addColorStop(1, p[0]); x.fillStyle = s; x.fillRect(0, 360, W, H);
    }
  }
  x.fillStyle = ink; x.textBaseline = 'alphabetic'; const f = fitText(x, title, W - 80, 4, 62, 26, serif(700)), lh = f.s * 1.12; x.font = serif(700)(f.s); let y = Math.max(ty, H - 92 - (f.L.length - 1) * lh); if (!img && y > ty + 30) y = Math.max(ty, y - 20); f.L.forEach((l, i) => x.fillText(l, 40, y + i * lh));
  if (author) { x.globalAlpha = .82; x.font = serif(500)(24); x.fillText(wrap(x, author, W - 80, 1)[0], 40, H - 40); x.globalAlpha = 1; }
  return blob(c);
}

// ---- kitap bitirme kartı (1080×1920)
export async function finishCard({ title, author, cover, stats: st, quote, when }) {
  await fontsReady(); const W = 1080, H = 1920, c = mk(W, H), x = c.getContext('2d'), i = cover && await load(cover).catch(() => null), tone = i ? stats(i).tone : [150, 80, 40], a = dark(tone, 74), b = dark(tone, 16);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(.62, b); g.addColorStop(1, '#0b0a09'); x.fillStyle = g; x.fillRect(0, 0, W, H); const l = x.createRadialGradient(W / 2, 560, 60, W / 2, 560, 760); l.addColorStop(0, 'rgba(255,225,180,.3)'); l.addColorStop(1, 'rgba(255,225,180,0)'); x.fillStyle = l; x.fillRect(0, 0, W, H);
  x.textAlign = 'center'; x.fillStyle = '#ffd9a6'; x.font = '600 40px system-ui, sans-serif'; x.fillText('Bitirdim', W / 2, 176); if (when) { x.fillStyle = 'rgba(255,255,255,.66)'; x.font = '500 32px system-ui, sans-serif'; x.fillText(when, W / 2, 226); }
  const ch = quote ? 640 : 800, cw = i ? Math.min(620, ch * i.naturalWidth / i.naturalHeight) : ch * 2 / 3, X = (W - cw) / 2, Y = 286, rr = (r, x0, y0, w, h) => { x.beginPath(); x.roundRect(x0, y0, w, h, r); };
  x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 90; x.shadowOffsetY = 44; x.fillStyle = '#222'; rr([10, 22, 22, 10], X, Y, cw, ch); x.fill(); x.restore(); x.save(); rr([10, 22, 22, 10], X, Y, cw, ch); x.clip(); if (i) { const k = Math.max(cw / i.naturalWidth, ch / i.naturalHeight); x.drawImage(i, X + (cw - i.naturalWidth * k) / 2, Y + (ch - i.naturalHeight * k) / 2, i.naturalWidth * k, i.naturalHeight * k); } const sp = x.createLinearGradient(X, 0, X + cw * .1, 0); sp.addColorStop(0, 'rgba(255,255,255,.3)'); sp.addColorStop(.3, 'rgba(0,0,0,.28)'); sp.addColorStop(1, 'transparent'); x.fillStyle = sp; x.fillRect(X, Y, cw * .1, ch); x.restore();
  let y = Y + ch + 118; x.fillStyle = '#fff8ee'; const t = fitText(x, title, W - 180, 2, 76, 46, serif(700)); x.font = serif(700)(t.s); t.L.forEach((s, k) => x.fillText(s, W / 2, y + k * t.s * 1.14)); y += (t.L.length - 1) * t.s * 1.14 + 60; if (author) { x.fillStyle = 'rgba(255,248,238,.72)'; x.font = serif(500)(38); x.fillText(wrap(x, author, W - 200, 1)[0], W / 2, y); y += 40; }
  const S = st.filter(Boolean); if (S.length) { y += 52; const w = Math.min(300, (W - 160) / S.length); let sx = W / 2 - w * S.length / 2 + w / 2; for (const [n, d] of S) { x.fillStyle = '#ffd9a6'; x.font = '700 58px system-ui, sans-serif'; while (x.measureText(n).width > w - 16) x.font = x.font.replace(/(\d+)px/, (_, q) => q - 3 + 'px'); x.fillText(n, sx, y + 28); x.fillStyle = 'rgba(255,255,255,.66)'; x.font = '500 30px system-ui, sans-serif'; x.fillText(d, sx, y + 74); sx += w; } y += 130; }
  if (quote) { const top = y + 26, room = H - 130 - top; let s = 46, L; do { x.font = serif(500, 'italic')(s); L = wrap(x, '“' + quote + '”', W - 190, 99); s -= 2; } while (L.length * (s + 2) * 1.42 > room - 60 && s > 30); const lh = (s + 2) * 1.42, n = Math.max(1, Math.floor((room - 60) / lh)); if (L.length > n) { L.length = n; L[n - 1] = L[n - 1].replace(/[\s,;.]*\S*$/, '…”'); } const h = L.length * lh + 76, y0 = top + Math.max(0, (room - h) / 2); x.fillStyle = 'rgba(255,255,255,.09)'; rr(44, 60, y0, W - 120, h); x.fill(); x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 1.5; x.stroke(); x.fillStyle = '#fff3e0'; L.forEach((q, k) => x.fillText(q, W / 2, y0 + 38 + lh * .76 + k * lh)); }
  x.fillStyle = 'rgba(255,255,255,.4)'; x.font = '500 28px system-ui, sans-serif'; x.fillText('Kitaplık', W / 2, H - 56); return new Promise(r => c.toBlob(r, 'image/png'));
}

// ---- yıl özeti kartı (1080×1920)
export async function yearImage({ year, books, stats: st, best, top }) {
  await fontsReady(); const W = 1080, H = 1920, c = mk(W, H), x = c.getContext('2d'), sans = (w, s) => `${w} ${s}px system-ui, sans-serif`;
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5a3216'); g.addColorStop(.55, '#1d120b'); g.addColorStop(1, '#0b0a09'); x.fillStyle = g; x.fillRect(0, 0, W, H); const l = x.createRadialGradient(W / 2, 620, 60, W / 2, 620, 820); l.addColorStop(0, 'rgba(255,205,140,.32)'); l.addColorStop(1, 'rgba(255,205,140,0)'); x.fillStyle = l; x.fillRect(0, 0, W, H);
  x.textAlign = 'center'; x.fillStyle = '#ffd9a6'; x.font = sans(600, 42); x.fillText('Okuma yılım', W / 2, 190); x.fillStyle = '#fff8ee'; x.font = serif(700)(190); x.fillText(String(year), W / 2, 372);
  const B = books.slice(-9), n = B.length, per = n <= 3 ? n : n <= 4 ? 2 : 3, rows = Math.ceil(n / (per || 1)), top0 = 450, room = 850, gap = 30, ch = n ? Math.min(560, (room - gap * (rows - 1)) / rows, ((W - 200 - gap * (per - 1)) / per) * 1.5) : 0, cw = ch / 1.5; let y = top0 + (room - rows * ch - gap * (rows - 1)) / 2;
  for (let r = 0; r < rows && n; r++, y += ch + gap) { const R = B.slice(r * per, r * per + per); let X = (W - R.length * cw - (R.length - 1) * gap) / 2; for (const b of R) { const i = b.cover && await load(b.cover).catch(() => null); x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 50; x.shadowOffsetY = 24; x.fillStyle = '#3a2618'; x.beginPath(); x.roundRect(X, y, cw, ch, [8, 16, 16, 8]); x.fill(); x.restore(); x.save(); x.beginPath(); x.roundRect(X, y, cw, ch, [8, 16, 16, 8]); x.clip(); if (i) { const k = Math.max(cw / i.naturalWidth, ch / i.naturalHeight); x.drawImage(i, X + (cw - i.naturalWidth * k) / 2, y + (ch - i.naturalHeight * k) / 2, i.naturalWidth * k, i.naturalHeight * k); } else { x.fillStyle = '#fff3e0'; const t = fitText(x, b.title, cw - 30, 4, 40, 16, serif(700)); x.font = serif(700)(t.s); t.L.forEach((q, k) => x.fillText(q, X + cw / 2, y + ch * .3 + k * t.s * 1.15)); } x.restore(); X += cw + gap; } }
  if (!n) { x.fillStyle = 'rgba(255,248,238,.8)'; x.font = serif(500, 'italic')(54); x.fillText('Sayfa sayfa, gün gün', W / 2, top0 + room / 2); }
  const w = 300; st.forEach(([a, b], k) => { const X = W / 2 + (k - (st.length - 1) / 2) * w; let s = 68; do x.font = sans(700, s); while (x.measureText(a).width > w - 20 && (s -= 3) > 24); x.fillStyle = '#ffd9a6'; x.fillText(a, X, 1420); x.fillStyle = 'rgba(255,255,255,.68)'; x.font = sans(500, 32); x.fillText(b, X, 1470); });
  const line = (a, b, Y) => { x.fillStyle = 'rgba(255,255,255,.66)'; x.font = sans(500, 31); x.fillText(a, W / 2, Y); x.fillStyle = '#fff8ee'; const t = fitText(x, b, W - 180, 1, 52, 30, serif(700)); x.font = serif(700)(t.s); x.fillText(t.L[0], W / 2, Y + 60); };
  if (best) line('En çok okuduğum ay', best, 1572); if (top) line('En çok vakit geçirdiğim kitap', top, best ? 1706 : 1572);
  x.fillStyle = 'rgba(255,255,255,.42)'; x.font = sans(500, 28); x.fillText('Kitaplık', W / 2, H - 56); return new Promise(r => c.toBlob(r, 'image/png'));
}
