// PDF: sayfa çizimi (temaya boyanmış, kenarları kırpılmış) ve akan metne çevirme.
import { hyphenate, isTurkish, plain } from './text.js';
import { cleanTitle } from './util.js';

let lib;
const V = new URL('../vendor/pdfjs/', import.meta.url).href;
async function load() {
  if (!lib) { lib = await import('../vendor/pdfjs/pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc = V + 'pdf.worker.min.mjs'; }
  return lib;
}
export async function openPdf(buf) {
  const L = await load();
  try {
    return await L.getDocument({ data: new Uint8Array(buf.slice(0)), cMapUrl: V + 'cmaps/', cMapPacked: true, standardFontDataUrl: V + 'standard_fonts/', wasmUrl: V + 'wasm/', iccUrl: V + 'iccs/' }).promise;
  } catch (e) { throw new Error(e?.name === 'PasswordException' ? 'Bu PDF şifreli, açılamaz' : 'PDF açılamadı, dosya bozuk olabilir'); }
}
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Sayfayı temanın kâğıt ve mürekkep rengine boyar
function tint(ctx, w, h, th, darkSrc, bg) {
  const f = (op, c) => { ctx.globalCompositeOperation = op; ctx.fillStyle = c; ctx.fillRect(0, 0, w, h); };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // önce hep “beyaz kâğıt, siyah yazı” haline getir, zemindeki kirli tonu temizle
  if (darkSrc) f('difference', '#fff');
  if (bg) f('color-dodge', bg);
  if (th.dark) f('difference', '#fff');
  if (th.dark) { f('multiply', th.ink); f('lighten', th.paper); } else { f('lighten', th.ink); f('multiply', th.paper); }
  ctx.globalCompositeOperation = 'source-over';
}

// Büyütülmüş siyah-beyaz çizgi: basamakları önce yumuşatır, sonra kenarı yeniden keskinleştirir
function firm(x, w, h, up) {
  const D = x.getImageData(0, 0, w, h), q = D.data, r = Math.max(1, Math.round(up * .55)), n = 2 * r + 1, k = Math.min(4, 1.3 + up * .45); let a = new Float32Array(w * h), b = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = q[i * 4];
  const pass = (N, M, dn, dm) => { for (let j = 0; j < M; j++) { const o = j * dm; let s = a[o] * r; for (let i = 0; i < r; i++) s += a[o + Math.min(N - 1, i) * dn]; for (let i = 0; i < N; i++) { s += a[o + Math.min(N - 1, i + r) * dn]; b[o + i * dn] = s / n; s -= a[o + Math.max(0, i - r) * dn]; } } [a, b] = [b, a]; };
  for (let t = 0; t < 2; t++) { pass(w, h, 1, w); pass(h, w, w, 1); }
  for (let i = 0; i < a.length; i++) q[i * 4] = q[i * 4 + 1] = q[i * 4 + 2] = Math.max(0, Math.min(255, (a[i] - 122) * k + 128)); x.putImageData(D, 0, 0);
}
// Düz zeminli çizimi sayfaya karıştırır: zemini kâğıda, siyah-beyaz çizgiyi mürekkebe uydurur.
// Fotoğraf, renkli şekil ve gölgeli resimler ters çevrilmez. Uygun değilse null döner.
export function blendFigure(c, th) {
  const x = c.getContext('2d'), w = c.width, h = c.height, d = x.getImageData(0, 0, w, h).data, st = Math.max(1, Math.round(Math.min(w, h) / 260)), at = (i, j) => { const k = (j * w + i) * 4; return [d[k], d[k + 1], d[k + 2]]; }, L = p => p[0] * .3 + p[1] * .6 + p[2] * .1, ring = [];
  const m = Math.max(2, Math.round(Math.min(w, h) * .012)); for (let i = m; i < w - m; i += st) ring.push(at(i, m), at(i, h - 1 - m)); for (let j = m; j < h - m; j += st) ring.push(at(m, j), at(w - 1 - m, j)); if (ring.length < 20) return null;
  // zemin: resimde en çok geçen ton (çerçeve çizgileri kenara değse de bulunur)
  const G = new Array(16).fill(0), all = []; for (let j = 0; j < h; j += st) for (let i = 0; i < w; i += st) { const p = at(i, j); all.push(p); G[Math.min(15, L(p) >> 4)]++; } const n = all.length, g = G.indexOf(Math.max(...G)), B = all.filter(p => L(p) >> 4 === g), b = [0, 1, 2].map(k => B.map(p => p[k]).sort((q, r) => q - r)[B.length >> 1]), dark = L(b) < 90; if (!dark && L(b) < 165) return null;
  const near = p => Math.abs(p[0] - b[0]) + Math.abs(p[1] - b[1]) + Math.abs(p[2] - b[2]) < 54, edge = ring.filter(near).length / ring.length, same = all.filter(near).length / n, far = dark ? 255 - L(b) : L(b), T = all.map(p => Math.abs(L(p) - L(b)) / far), top = [...T].sort((q, r) => q - r)[Math.floor(n * .985)] || 1;
  const sat = all.reduce((q, p) => q + (Math.max(...p) - Math.min(...p)) / 255, 0) / n, mid = T.filter(t => t > top * .22 && t < top * .72).length / n;
  const line = same > .5 && edge > .22 && sat < .07 && mid < .17 && top > .35; if (!line && (edge < .62 || same < .12 || dark !== !!th.dark)) return null;
  const f = (op, q) => { x.globalCompositeOperation = op; x.fillStyle = typeof q === 'string' ? q : `rgb(${q.map(v => Math.round(Math.max(0, Math.min(255, v))))})`; x.fillRect(0, 0, w, h); }; x.setTransform(1, 0, 0, 1, 0, 0);
  if (line) { // önce “siyah zeminde beyaz çizgi” yap, çizgiyi tam parlaklığa getir, sonra temaya boya
    if (!dark) f('difference', '#fff'); f('difference', dark ? b : b.map(v => 255 - v)); f('saturation', '#808080'); const v = Math.max(60, Math.min(255, top * far)); f('color-dodge', [255 - v, 255 - v, 255 - v]);
    if (c.up) firm(x, w, h, c.up);
    if (th.dark) { f('multiply', th.ink); f('lighten', th.paper); } else { f('difference', '#fff'); f('lighten', th.ink); f('multiply', th.paper); }
  } else if (dark) { f('difference', b); f('multiply', '#e4e4e4'); f('screen', th.paper); } else { f('color-dodge', b.map(v => 255 - v)); f('multiply', th.paper); }
  x.globalCompositeOperation = 'source-over';
  return { line };
}

export class PdfPages {
  kind = 'page';
  constructor(pdf) { this.pdf = pdf; this.n = pdf.numPages; this.crop = null; this.darkSrc = false; this.cache = new Map(); this.sizes = new Map(); }
  async size(i) {
    if (!this.sizes.has(i)) { const v = (await this.pdf.getPage(i + 1)).getViewport({ scale: 1 }); this.sizes.set(i, { w: v.width, h: v.height }); }
    return this.sizes.get(i);
  }
  async analyze() { // boş kenarlar ve zemin rengi
    if (this.crop) return;
    const pick = [...new Set([.08, .2, .35, .5, .65, .8, .92].map(x => Math.floor(x * this.n)))], box = { l: 1, t: 1, r: 1, b: 1 }; let dark = 0, seen = 0; const bgs = [];
    for (const i of pick) {
      const pg = await this.pdf.getPage(i + 1), v1 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: 220 / v1.width });
      const c = canvas(Math.round(v.width), Math.round(v.height)); await pg.render({ canvas: c, viewport: v }).promise;
      const { data: d, width: w, height: h } = c.getContext('2d').getImageData(0, 0, c.width, c.height), L = (x, y) => { const k = (y * w + x) * 4; return (d[k] * 3 + d[k + 1] * 6 + d[k + 2]) / 10; };
      const cor = [[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]].sort((a, b) => L(...a) - L(...b))[1], bg = L(...cor), q = (cor[1] * w + cor[0]) * 4; if (bg < 90) dark++; bgs.push([d[q], d[q + 1], d[q + 2]]);
      let x0 = w, x1 = 0, y0 = h, y1 = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.abs(L(x, y) - bg) > 45) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 > x0) { seen++; box.l = Math.min(box.l, x0 / w); box.r = Math.min(box.r, 1 - x1 / w); box.t = Math.min(box.t, y0 / h); box.b = Math.min(box.b, 1 - y1 / h); }
    }
    this.darkSrc = dark > pick.length / 2;
    const m = [0, 1, 2].map(k => bgs.map(b => b[k]).sort((a, b) => a - b)[bgs.length >> 1]).map(v => this.darkSrc ? v : 255 - v); // beyazdan uzaklık
    this.bg = Math.max(...m) > 2 && Math.max(...m) < 90 ? `rgb(${m.join()})` : null;
    const p = v => Math.max(0, Math.min(.3, v - .018));
    this.crop = seen ? { l: p(box.l), t: p(box.t), r: p(box.r), b: p(box.b) } : { l: 0, t: 0, r: 0, b: 0 };
  }
  async fit(i, W, H, crop) {
    const s = await this.size(i), c = crop && this.crop || { l: 0, t: 0, r: 0, b: 0 }, w = s.w * (1 - c.l - c.r), h = s.h * (1 - c.t - c.b), k = Math.min(W / w, H / h);
    return { k, w: w * k, h: h * k, ox: c.l * s.w * k, oy: c.t * s.h * k };
  }
  // Önizleme anahtarı aynıysa bellekten gelir
  render(i, { W, H, th, tintOn, crop, zoom = 1 }) {
    const key = [i, W, H, tintOn && th.paper + th.ink, crop, zoom].join();
    if (!this.cache.has(key)) {
      const job = (async () => {
        const f = await this.fit(i, W, H, crop), pg = await this.pdf.getPage(i + 1);
        let q = Math.min(3, window.devicePixelRatio || 1) * zoom; const area = f.w * f.h * q * q; if (area > 12e6) q *= Math.sqrt(12e6 / area);
        const c = canvas(Math.max(1, Math.round(f.w * q)), Math.max(1, Math.round(f.h * q)));
        await pg.render({ canvas: c, viewport: pg.getViewport({ scale: f.k * q }), transform: [1, 0, 0, 1, -f.ox * q, -f.oy * q] }).promise;
        if (tintOn) tint(c.getContext('2d'), c.width, c.height, th, this.darkSrc, this.bg);
        c.style.width = f.w + 'px'; c.style.height = f.h + 'px';
        return c;
      })();
      job.catch(() => this.cache.delete(key));
      this.cache.set(key, job);
      while (this.cache.size > 6) this.cache.delete(this.cache.keys().next().value);
    }
    return this.cache.get(key);
  }
  async region(i, [x, y, w, h], big = 1, px = 0) { // sayfanın bir parçası, metin sütunu genişliğine yetecek netlikte
    const pg = await this.pdf.getPage(i + 1), v1 = pg.getViewport({ scale: 1 }), cw = w * v1.width, ch = h * v1.height, q = Math.min(1100 * big / cw, 1500 * big / ch, 6 * Math.max(1, big)), c = canvas(Math.max(1, Math.round(cw * q)), Math.max(1, Math.round(ch * q)));
    await pg.render({ canvas: c, viewport: pg.getViewport({ scale: q }), transform: [1, 0, 0, 1, -x * v1.width * q, -y * v1.height * q] }).promise; return smooth(c, px);
  }
  async toc() {
    const out = [], pdf = this.pdf;
    const walk = async (items, l) => { for (const it of items || []) {
      try { let d = it.dest; if (typeof d === 'string') d = await pdf.getDestination(d); if (d?.[0] != null) out.push({ t: (it.title || '').trim() || '—', l, pg: typeof d[0] === 'object' ? await pdf.getPageIndex(d[0]) : d[0] }); } catch { /* bozuk hedef */ }
      if (l < 3) await walk(it.items, l + 1);
    } };
    try { await walk(await pdf.getOutline(), 0); } catch { /* yok */ }
    return out;
  }
  destroy() { this.cache.clear(); this.pdf.loadingTask?.destroy?.(); }
}

export async function importPdf(buf, name) {
  const pdf = await openPdf(buf);
  try {
    const p = new PdfPages(pdf), c = await p.render(0, { W: 320, H: 480, crop: false });
    const cover = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    let author = ''; try { author = ((await pdf.getMetadata()).info?.Author || '').trim(); } catch { /* yok */ }
    if (/^(user|admin|unknown|pc|hp|asus|acer|lenovo|toshiba|casper|windows|anonymous|microsoft)\b/i.test(author) || author.length > 60) author = '';
    let chars = 0, seen = 0;
    for (const x of new Set([.1, .3, .5, .7, .9].map(k => Math.floor(k * pdf.numPages)))) { chars += (await (await pdf.getPage(x + 1)).getTextContent()).items.reduce((a, t) => a + (t.str?.length || 0), 0); seen++; }
    return { info: { pages: pdf.numPages, scan: chars / seen < 60 }, title: cleanTitle(name), author, cover };
  } finally { pdf.loadingTask?.destroy?.(); }
}

// ================= PDF → akan metin =================
export const TEXT_VER = 4;
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const mode = (m) => [...m].sort((a, b) => b[1] - a[1])[0]?.[0];
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
const END = /[.!?…:;”"»’')\]]\s*$/, DASH = /^[—–-]\s?\S/;

// Sayfadaki resim ve çizimlerin yeri: [x0, y0, x1, y1], sol üstten, sayfa birimiyle
const CAP = /^(şekil|resim|figür|tablo|çizelge|harita|fotoğraf|foto|grafik|görsel|çizim|şema|figure|fig\.|table|plate)\s*[\d(:.–-]/i;
const area = b => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
const union = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const near = (a, b, g) => a[0] - g < b[2] && b[0] - g < a[2] && a[1] - g < b[3] && b[1] - g < a[3];
function cluster(boxes, gap) { // birbirine değen kutuları birleştir
  let L = boxes.map(b => ({ b, n: b.n || 1 }));
  for (let again = true; again;) {
    again = false; const out = [];
    for (const x of L) { const y = out.find(o => near(o.b, x.b, gap)); if (y) { y.b = union(y.b, x.b); y.n += x.n; again = true; } else out.push(x); }
    L = out;
  }
  return L;
}
const meet = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
// Binlerce küçük çizgiden oluşan çizim: komşu parçalar tek kutuda toplanır
function thin(vec) {
  if (vec.length < 1500) return vec; const G = new Map(), out = [];
  for (const b of vec) { if (b[2] - b[0] > 40 || b[3] - b[1] > 40) { out.push(b); continue; } const k = (b[0] / 12 | 0) + ',' + (b[1] / 12 | 0), g = G.get(k), u = g ? union(g, b) : [...b]; u.n = (g?.n || 0) + (b.n || 1); G.set(k, u); }
  return [...out, ...G.values()];
}
// Dönen listenin `miss` alanı: sayfada şekle benzeyen ama buradan çıkarılamayan bir şey kaldı, sayfanın görüntüsüne bakılmalı
function findFigures(ops, O, v, items) {
  const W = v.width, H = v.height, A = W * H, img = [], vec = [], mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  let m = [...v.transform], clip = [0, 0, W, H], cut = false, miss = false; const st = [], forms = [], open = [], push = () => st.push([m, clip]), pop = () => { [m, clip] = st.pop() || [m, clip]; };
  const box = (q, x0 = 0, y0 = 0, x1 = 1, y1 = 1) => { const X = [], Y = []; for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { X.push(q[0] * x + q[2] * y + q[4]); Y.push(q[1] * x + q[3] * y + q[5]); } return meet([Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)], clip); }; // kırpılan kısım görünmez, sayılmaz
  ops.fnArray.forEach((f, k) => {
    const a = ops.argsArray[k];
    switch (f) {
      case O.save: push(); break;
      case O.restore: pop(); break;
      case O.clip: case O.eoClip: cut = true; break;
      case O.shadingFill: miss = true; break;
      case O.transform: m = mul(m, a); break;
      case O.paintFormXObjectBegin: push(); if (a?.[0]) m = mul(m, a[0]); if (a?.[1]) clip = box(m, ...a[1]); open.push([vec.length, img.length]); break;
      case O.paintFormXObjectEnd: { pop(); const [i, j] = open.pop() || [0, 0], L = [...vec.slice(i), ...img.slice(j)]; if (L.length > 3) { const b = L.reduce(union); if (area(b) < A * .5) forms.push(b); } break; }
      case O.paintImageXObject: case O.paintInlineImageXObject: case O.paintImageMaskXObject: { const b = box(m), n = typeof a[0] === 'string' ? a[1] : a[0]?.width; b.d = n / (Math.hypot(m[0], m[1]) || 1); img.push(b); break; }
      case O.paintImageXObjectRepeat: for (let i = 0; i < a[3].length; i += 2) img.push(box(mul(m, [a[1], 0, 0, a[2], a[3][i], a[3][i + 1]]))); break;
      case O.paintInlineImageXObjectGroup: for (const g of a[1] || []) img.push(box(mul(m, g.transform))); break;
      case O.paintImageMaskXObjectGroup: for (const g of a[0] || []) if (g.transform) img.push(box(mul(m, g.transform))); break;
      case O.constructPath: {
        const q = a[2], ok = q && isFinite(q[0]) && isFinite(q[3]), b = ok && box(m, q[0], q[1], q[2], q[3]);
        if (ok && a[0] !== O.endPath && b[2] >= b[0] && b[3] >= b[1]) { const rich = (a[1]?.[0]?.length || 0) > 60; if (rich) b.n = 4; if (rich || area(b) < A * .5) vec.push(b); } // tek parça büyük çizim de şekildir, düz kutu değil
        if (cut) { if (ok) clip = b; cut = false; } break;
      }
    }
  });
  const out = L => Object.assign(L, { miss }); if (!img.length && vec.length < 4 && !vec.some(b => b.n)) return out([]); const raw = [...img];
  const T = items.map(t => { const [x, y] = v.convertToViewportPoint(t.transform[4], t.transform[5]), s = Math.hypot(t.transform[2], t.transform[3]) || 10; return { x, y, s, w: t.width, t: t.str.trim(), cx: x + t.width / 2, cy: y - s * .35 }; }).filter(t => t.t);
  const inside = (t, b) => t.cx > b[0] - 1 && t.cx < b[2] + 1 && t.cy > b[1] - 1 && t.cy < b[3] + 1, chars = b => T.reduce((n, t) => n + (inside(t, b) ? t.t.length : 0), 0);
  const big = b => b[2] - b[0] >= 40 && b[3] - b[1] >= 30 && area(b) >= A * .008;
  // üstünde uzun yazı olan resim zemindir, şekil değil
  // (zemin önce ayrılır, yoksa üstündeki gerçek resmi de içine alıp götürür)
  const back = b => area(b) > A * .7 && chars(b) > 100, keep = b => { const ok = chars(b) <= (area(b) > A * .7 ? 100 : 260); if (!ok) miss = true; return ok; };
  if (img.some(back)) miss = true;
  const F = cluster(img.filter(b => area(b) > 4 && !back(b)), 3).map(x => x.b).filter(b => big(b) && keep(b));
  const grow = b => {
    let q = b; // eksen sayıları ve parça adları: kısa, yanında başka yazı olmayanlar
    const lone = t => !T.some(u => u !== t && Math.abs(u.y - t.y) < 2 && !inside(u, b) && u.x < t.x + t.w + 14 && t.x < u.x + u.w + 14 && u.t.length > 12);
    const prose = t => t.t.length > 5 && T.filter(u => u !== t && Math.abs(u.x - t.x) < 3 && Math.abs(u.s - t.s) < .6 && Math.abs(u.y - t.y) < t.s * 4.5 && u.t.length > 5).length > 2; // alt alta satırlar: yandaki açıklama
    for (const t of T) if (t.t.length < 25 && !CAP.test(t.t) && t.w < (b[2] - b[0]) * .5 && (near(b, [t.x, t.y - t.s, t.x + t.w, t.y], 7) || (t.cy > b[1] - 4 && t.cy < b[3] + 4 && near(b, [t.x, t.y - t.s, t.x + t.w, t.y], 30))) && lone(t) && !prose(t)) q = union(q, [t.x, t.y - t.s, t.x + t.w, t.y + t.s * .25]);
    return q;
  };
  for (const { b, n } of cluster(thin(vec).filter(b => !F.some(f => b[0] > f[0] - 2 && b[2] < f[2] + 2 && b[1] > f[1] - 2 && b[3] < f[3] + 2)), 9)) {
    if (n < 4 || !big(b) || b[3] - b[1] < 40) continue; if (area(b) > A * (chars(b) ? .7 : .92) || chars(b) > 220) { miss = true; continue; }
    const q = grow(b);
    const hit = F.findIndex(f => near(f, q, 0)); if (hit >= 0) F[hit] = union(F[hit], q); else F.push([q[0] - 4, q[1] - 4, q[2] + 4, q[3] + 4]);
  }
  // dışarıdan yerleştirilmiş çizim: parçaları birbirinden uzak olsa da tek şekildir
  for (const f of forms) { const q = grow(f); if (!F.some(x => near(x, q, 0)) && (big(q) || q[2] - q[0] > W * .4 && q[3] - q[1] > 18) && chars(q) <= 220) F.push(q); }
  return out(cluster(F, 0).map(x => x.b).filter(b => chars(b) <= 320 || !(miss = true)).map(b => [Math.max(0, b[0]), Math.max(0, b[1]), Math.min(W, b[2]), Math.min(H, b[3])]).map(b => { // yalnız resimden oluşan şeklin gerçek piksel genişliği (üstünde yazı ya da çizgi varsa bilinmez)
    const I = raw.filter(q => near(q, b, 0) && area(q) > area(b) * .05); b.px = I.length && I.every(q => q.d > 0) && !chars(b) && !vec.some(q => near(q, b, -2) && area(q) < area(b) * .8) ? Math.round(Math.max(...I.map(q => q.d)) * (b[2] - b[0])) : 0; return b;
  }).sort((a, b) => a[1] - b[1] || a[0] - b[0]));
}
// Komutlardan çıkarılamayan şekiller (taranmış sayfa, tek parça zemin): sayfa küçük çizilir, yazıların yeri düşülür, geriye kalan büyük lekeler resimdir
async function seeFigures(pg, v, items, have) {
  const W = v.width, H = v.height, q = Math.min(2, 420 / W), c = canvas(Math.round(W * q), Math.round(H * q)), w = c.width, h = c.height, x = c.getContext('2d', { willReadFrequently: true });
  await pg.render({ canvas: c, canvasContext: x, viewport: pg.getViewport({ scale: q }) }).promise;
  const d = x.getImageData(0, 0, w, h).data, hist = new Map(), id = k => (d[k] >> 4) << 8 | (d[k + 1] >> 4) << 4 | d[k + 2] >> 4; c.width = 0;
  for (let k = 0; k < d.length; k += 28) add(hist, id(k), 1); const z = mode(hist), bg = [z >> 8, z >> 4 & 15, z & 15].map(n => n * 16 + 8);
  const T = items.filter(t => t.str.trim()).map(t => { const [a, b] = v.convertToViewportPoint(t.transform[4], t.transform[5]), s = Math.hypot(t.transform[2], t.transform[3]) || 10; return Math.abs(t.transform[1]) > Math.abs(t.transform[0]) * .3 ? { b: [a - s * 1.2, b - t.width - 2, a + s * .5, b + 2], n: 0 } : { b: [a - 2, b - s * 1.1, a + t.width + 2, b + s * .4], n: t.str.trim().length }; });
  const S = 5, gw = Math.ceil(W / S), gh = Math.ceil(H / S), cell = new Float32Array(gw * gh), hide = new Uint8Array(w * h);
  for (const b of [...T.map(t => t.b), ...have]) for (let j = Math.max(0, Math.floor(b[1] * q)); j < Math.min(h, b[3] * q); j++) hide.fill(1, j * w + Math.max(0, Math.min(w, Math.floor(b[0] * q))), j * w + Math.max(0, Math.min(w, Math.ceil(b[2] * q))));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4; if (!hide[j * w + i] && Math.abs(d[k] - bg[0]) + Math.abs(d[k + 1] - bg[1]) + Math.abs(d[k + 2] - bg[2]) > 110) cell[Math.min(gh - 1, j / q / S | 0) * gw + Math.min(gw - 1, i / q / S | 0)]++; }
  const on = cell.map(n => n >= Math.max(2, S * S * q * q * .05) ? 1 : 0), out = [], A = W * H;
  for (let s = 0; s < on.length; s++) if (on[s] === 1) {
    let x0 = gw, y0 = gh, x1 = 0, y1 = 0, n = 0; const Q = [s]; on[s] = 2;
    while (Q.length) { const k = Q.pop(), i = k % gw, j = k / gw | 0; n++; x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); for (let b = Math.max(0, j - 2); b <= Math.min(gh - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(gw - 1, i + 2); a++) if (on[b * gw + a] === 1) { on[b * gw + a] = 2; Q.push(b * gw + a); } }
    if (n > 3) { const b = [x0 * S, y0 * S, Math.min(W, (x1 + 1) * S), Math.min(H, (y1 + 1) * S)]; b.n = n; out.push(b); }
  }
  const chars = b => T.reduce((n, t) => { const cx = (t.b[0] + t.b[2]) / 2, cy = (t.b[1] + t.b[3]) / 2; return n + (cx > b[0] && cx < b[2] && cy > b[1] && cy < b[3] ? t.n : 0); }, 0);
  return cluster(out, 4).filter(({ b, n }) => b[2] - b[0] > W * .14 && b[3] - b[1] > H * .07 && area(b) > A * .025 && area(b) < A * .95 && n * S * S > area(b) * .12 && chars(b) <= (area(b) > A * .7 ? 100 : 260)).map(({ b }) => Object.assign([...b], { px: 0, seen: true }));
}
// Az pikselli resmi yumuşakça büyütür. PDF.js büyütürken pikselleri kare kare bırakıyor; önce gerçek boyuna indirilir, sonra adım adım çıkarılır.
function smooth(c, px) {
  const W = c.width, H = c.height; if (!px || W / px < 1.5 || px < 24) return c;
  const step = (s, w, h) => { const o = canvas(w, h), x = o.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, w, h); s.width = 0; return o; };
  let w = px, h = Math.max(1, Math.round(px * H / W)), o = step(c, w, h); while (w * 2 < W) { w *= 2; h *= 2; o = step(o, w, h); } o = step(o, W, H); o.up = W / px; return o;
}

async function pageLines(pdf, i, fonts) {
  const pg = await pdf.getPage(i + 1), v = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent();
  const need = tc.items.some(t => t.fontName && !fonts.has(t.fontName));
  let figs = []; try { figs = findFigures(await pg.getOperatorList(), lib.OPS, v, tc.items.filter(t => t.str)); } catch (e) { console.warn('sayfa', i + 1, e); }
  if (figs.miss) try { figs = [...figs, ...await seeFigures(pg, v, tc.items.filter(t => t.str), figs)].sort((a, b) => a[1] - b[1] || a[0] - b[0]); } catch (e) { console.warn('sayfa', i + 1, e); }
  if (need) {
    for (const t of tc.items) if (t.fontName && !fonts.has(t.fontName)) {
      let f = null; try { f = pg.commonObjs.has(t.fontName) ? pg.commonObjs.get(t.fontName) : null; } catch { /* yok */ }
      const nm = f?.name || '';
      fonts.set(t.fontName, { b: !!f?.bold || /bold|black|heavy|semibold/i.test(nm), i: !!f?.italic || /italic|oblique/i.test(nm) });
    }
  }
  const lines = []; let L = null;
  for (const t of tc.items) {
    if (t.str == null) continue;
    if (!t.str) continue;
    const [x, y0] = v.convertToViewportPoint(t.transform[4], t.transform[5]), size = Math.hypot(t.transform[2], t.transform[3]) || t.height || 10;
    if (Math.abs(t.transform[1]) > Math.abs(t.transform[0]) * .3) continue; // dik yazı, filigran
    if (figs.some(b => { const cx = x + t.width / 2, cy = y0 - size * .35; return cx > b[0] && cx < b[2] && cy > b[1] && cy < b[3]; })) continue; // resmin üstündeki yazı resimde görünür
    const blank = !t.str.trim(), f0 = fonts.get(t.fontName) || {}, f = { b: f0.b, i: f0.i || Math.abs(t.transform[2]) > Math.abs(t.transform[3]) * .15 };
    const same = L && Math.abs(y0 - L.y) < Math.max(L.size, size) * .55 && x > L.r - size * 1.5;
    if (!same) { if (blank) continue; L = { x, r: x, y: y0, size, top: y0 - size, runs: [], w: new Map() }; lines.push(L); }
    const gap = x - L.r, lastRun = L.runs[L.runs.length - 1];
    let s = t.str;
    if (lastRun && gap > size * .18 && !/\s$/.test(lastRun.s) && !/^\s/.test(s)) s = ' ' + s;
    if (!blank) { add(L.w, Math.round(size * 2) / 2, s.length); L.r = Math.max(L.r, x + t.width); }
    const sup = L.runs.length && size < L.size * .8 && y0 < L.y - 1 && /^\s*[\d*†]{1,3}\s*$/.test(s);
    if (size > L.size * 1.05 && !sup && L.runs.length) { L.size = size; }
    if (lastRun && lastRun.b === f.b && lastRun.i === f.i && lastRun.sup === !!sup) lastRun.s += s; else L.runs.push({ s, b: f.b, i: f.i, sup: !!sup });
  }
  for (const l of lines) { l.size = mode(l.w) || l.size; l.t = l.runs.map(r => r.s).join('').trim(); l.w = null; }
  // süslü ilk harf: B + "ir zamanlar"
  for (let k = 0; k < lines.length - 1; k++) {
    const a = lines[k], b = lines[k + 1];
    if (a.t.length <= 2 && /^\p{Lu}/u.test(a.t) && a.size > b.size * 1.7 && b.x >= a.r - 3 && b.y > a.top - 2 && b.y - b.size < a.y) { b.runs.unshift({ s: a.t }); b.t = a.t + b.t; b.drop = true; b.x = a.x; lines.splice(k, 1); }
  }
  pg.cleanup();
  return { w: v.width, h: v.height, figs, lines: lines.filter(l => l.t) };
}

export async function extractText(pdf, onProgress) {
  const N = pdf.numPages, fonts = new Map(), pages = [];
  for (let i = 0; i < N; i++) { pages.push(await pageLines(pdf, i, fonts)); if (i % 4 === 0) { onProgress?.(i / N); await new Promise(r => setTimeout(r)); } }
  const outline = await new PdfPages(pdf).toc();

  // tekrar eden üst/alt bilgi ve sayfa numaraları
  const key = (l) => l.t.replace(/\d+/g, '#').toLowerCase() + '|' + Math.round(l.y / 6), seen = new Map();
  const edge = p => [...new Set([...p.lines.slice(0, 2), ...p.lines.slice(-2)])];
  for (const p of pages) for (const l of edge(p)) add(seen, key(l), 1);
  const NUM = /^[-–—\s]*(\d{1,4}|[ivxlc]{1,6})[-–—\s]*$/i;
  for (const p of pages) for (const l of edge(p)) if ((l.y < p.h * .14 || l.y > p.h * .86) && ((seen.get(key(l)) >= 3 && N > 4) || NUM.test(l.t))) l.skip = true;
  for (const p of pages) p.lines = p.lines.filter(l => !l.skip);

  // her sayfada aynı yerde duran süs ve logolar
  const orn = new Map(), ok = b => b.map(x => Math.round(x / 5)).join(); for (const p of pages) for (const b of p.figs) add(orn, ok(b), 1);
  for (const p of pages) p.figs = p.figs.filter(b => !(orn.get(ok(b)) >= 4 && (b.seen || area(b) < p.w * p.h * .06 || b[3] < p.h * .16 || b[1] > p.h * .84)));

  const sz = new Map(); for (const p of pages) for (const l of p.lines) add(sz, Math.round(l.size * 2) / 2, l.t.length);
  const body = mode(sz) || 12, lead = new Map(), rightM = new Map();
  for (const p of pages) for (let k = 1; k < p.lines.length; k++) { const d = p.lines[k].y - p.lines[k - 1].y; if (d > 0 && d < body * 3) add(lead, Math.round(d * 2) / 2, 1); }
  const LEAD = mode(lead) || body * 1.3;
  pages.forEach((p, i) => { for (const l of p.lines) if (l.t.length > 25) add(rightM.get(i % 2) || rightM.set(i % 2, new Map()).get(i % 2), Math.round(l.r / 4) * 4, 1); });

  const blocks = []; let cur = null; let pend = []; const flush = () => { if (cur) { blocks.push(cur); cur = null; } blocks.push(...pend); pend = []; };
  // cümlenin ortasına denk gelen resim, paragraf bitince konur
  const place = b => { if (cur && (cur.k !== 'p' || END.test(cur.last.t))) flush(); if (cur) pend.push(b); else blocks.push(b); };
  pages.forEach((p, pi) => {
    const chars = p.lines.reduce((a, l) => a + l.t.length, 0);
    if ((!p.figs.length && chars < 25 && !p.lines.some(l => l.size > body * 1.15)) || (pi === 0 && chars < 400)) { if (chars || pi === 0) place({ k: 'fig', pg: pi, runs: [] }); return; }
    const lm = new Map(); for (const l of p.lines) if (Math.abs(l.size - body) < body * .12) add(lm, Math.round(l.x / 3) * 3, 1);
    const left = mode(lm) ?? Math.min(...p.lines.map(l => l.x)), right = Math.max(mode(rightM.get(pi % 2) || new Map()) || 0, 0) || Math.max(...p.lines.map(l => l.r)), width = Math.max(50, right - left);
    let prev = null, cap = null; const wait = p.figs.map(b => ({ k: 'im', pg: pi, runs: [], b: [b[0] / p.w, b[1] / p.h, (b[2] - b[0]) / p.w, (b[3] - b[1]) / p.h], y0: b[1], y1: b[3], x0: b[0], x1: b[2], ar: (b[3] - b[1]) / (b[2] - b[0]), px: b.px || 0, r: Math.min(1, (b[2] - b[0]) / width) })), figs = [...wait];
    for (const l of p.lines) {
      for (let f; (f = wait.findIndex(f => l.y - l.size * .5 > f.y0 && l.x < f.x1 && l.r > f.x0)) >= 0;) place(wait.splice(f, 1)[0]);
      // resim altı/üstü/yanı yazısı
      const small = l.size < body * .94, side = small && /\p{L}{3}/u.test(l.t) && l.r - l.x < p.w * .4 && figs.find(f => (l.x > f.x1 - 3 || l.r < f.x0 + 3) && l.y > f.y0 && l.y - l.size < f.y1), by = side || figs.some(f => l.x < f.x1 + 20 && l.r > f.x0 - 20 && (l.y > f.y1 - 2 && l.y - l.size - f.y1 < (CAP.test(l.t) ? 40 : 14) || l.y < f.y0 + 2 && f.y0 - l.y < 30 && CAP.test(l.t)));
      if (cap && l.y > cap.y && l.y - cap.y < l.size * 1.75 && Math.abs(l.size - cap.size) < .6 && (cap.size < body * .94 || !/[.!?]\s*$/.test(cap.t))) { const z = cap.runs[cap.runs.length - 1]; if (/\p{L}[-‐\u00ad]\s*$/u.test(z.s) && /^\s*\p{Ll}/u.test(l.t)) z.s = z.s.replace(/[-‐\u00ad]\s*$/, ''); else cap.runs.push({ s: ' ' }); cap.runs.push(...l.runs); cap.y = l.y; cap.t = l.t; continue; }
      cap = null; if (side && wait.includes(side)) place(wait.splice(wait.indexOf(side), 1)[0]);
      if (by && (CAP.test(l.t) || small)) { cap = { k: 'cap', pg: pi, runs: [...l.runs], y: l.y, size: l.size, t: l.t }; place(cap); continue; }
      const bigger = l.size > body * 1.16, bold = l.runs.every(r => r.b || !r.s.trim()), li = l.x - left, ri = right - l.r;
      const centered = li > width * .08 && ri > width * .08 && Math.abs(li - ri) < width * .1;
      const caps = l.t.length > 3 && l.t === l.t.toLocaleUpperCase('tr') && /\p{L}{3}/u.test(l.t);
      const head = l.t.length < 110 && !DASH.test(l.t) && (bigger || (bold && (centered || ri > width * .25) && !/[,;]$/.test(l.t)) || (caps && centered) || /^(\d+\.?\s*)?(bölüm|kısım|chapter|part)\b.{0,40}$/i.test(l.t) && (centered || ri > width * .4));
      const k = head ? (l.size > body * 1.45 ? 'h2' : 'h3') : 'p';
      const indent = li > body * .7 && li < width * .3 && !centered;
      let nw = !cur || cur.k !== k;
      if (!nw && k === 'p') {
        const pr = prev || cur.last, term = END.test(cur.last.t), short = cur.last.ri > cur.width * .12;
        const over = !term && prev && figs.some(f => f.y0 > prev.y - 3 && f.y1 < l.y + 3); // araya resim girmiş, cümle sürüyor
        if (over) nw = false;
        else if (prev && l.y - prev.y > LEAD * 1.45) nw = true;
        else if (prev && l.y < prev.y - LEAD) nw = false; // yeni sütun
        else if (indent && !(pr.li > body * .7) && !l.drop) nw = true;
        else if (indent && pr.li > body * .7 && Math.abs(pr.li - li) < 3 && term) nw = true;
        else if (term && short && /^[\p{Lu}\d“"«‘—–\-•]/u.test(l.t)) nw = true;
        else if (DASH.test(l.t) && term) nw = true;
        else if (centered !== cur.c && (centered || term)) nw = true;
      } else if (!nw && (!prev || l.y - prev.y > l.size * 2.4 || Math.abs(l.size - cur.size) > 1)) nw = true;
      if (nw) { flush(); cur = { k, pg: pi, runs: [], c: centered && k === 'p', size: l.size, ind: indent }; }
      else {
        const lr = cur.runs[cur.runs.length - 1];
        if (/[\p{L}][-‐\u00ad]\s*$/u.test(lr.s) && /^\s*\p{Ll}/u.test(l.runs[0].s)) lr.s = lr.s.replace(/[-‐\u00ad]\s*$/, ''); else if (!/\s$/.test(lr.s)) lr.s += ' ';
      }
      l.runs.forEach((r, q) => { const a = cur.runs[cur.runs.length - 1], s = q ? r.s : r.s.replace(/^\s+/, ''); if (a && !!a.b === !!r.b && !!a.i === !!r.i && !!a.sup === !!r.sup) a.s += s; else cur.runs.push({ ...r, s }); });
      l.li = li; l.ri = ri; cur.last = l; cur.width = width; prev = l;
    }
    wait.forEach(place);
  });
  flush();

  // bölümlere ayır
  const starts = new Map(); for (const o of outline) if (!starts.has(o.pg)) starts.set(o.pg, o.t);
  const ch = []; let C = null, len = 0, lastPg = -1, pics = 0;
  const all = blocks.map(b => b.runs.map(r => r.s).join('')).join(' '), lang = isTurkish(all) ? 'tr' : '';
  const toc = [], used = new Set();
  for (const b of blocks) {
    const t = plain(b.runs.map(r => r.s).join('')).replace(/\s+/g, ' ').trim(), top = b.pg !== lastPg;
    const mark = top && starts.has(b.pg) && !used.has(b.pg), head = /^h/.test(b.k);
    if (!C || (len > 900 && (mark || (head && (top || b.k === 'h2')))) || (len > 45000 && b.k === 'p' && !b.c) || (pics >= 40 && top)) { C = { html: '', len: 0, pg: b.pg, title: '' }; ch.push(C); len = 0; pics = 0; }
    if (outline.length) { if (mark) for (const o of outline) if (o.pg === b.pg) toc.push({ t: o.t, l: o.l, c: ch.length - 1, o: C.len }); if (mark) used.add(b.pg); }
    else if (head && t.length > 1 && t.length < 90 && (b.k === 'h2' || top || /bölüm|chapter|önsöz|giriş|sonsöz/i.test(t))) toc.push({ t, l: b.k === 'h2' ? 0 : 1, c: ch.length - 1, o: C.len });
    if (b.k === 'im') { C.html += `<figure class="pdfim" data-p="${b.pg}" data-b="${b.b.map(x => +x.toFixed(4))}" data-ar="${b.ar.toFixed(4)}" data-r="${b.r.toFixed(3)}"${b.px ? ` data-px="${b.px}"` : ''}></figure>`; pics++; continue; }
    lastPg = b.pg;
    if (b.k === 'fig') { C.html += `<figure class="pdfpg" data-p="${b.pg}"></figure>`; len += 1; pics++; continue; }
    if (!t) continue;
    let html = '', n = 0;
    b.runs.forEach((r, q) => {
      let s = plain(r.s).replace(/\s+/g, ' '); if (!q) s = s.trimStart(); if (q === b.runs.length - 1) s = s.trimEnd(); if (!s) return;
      n += s.length; let e = esc(s); if (r.sup) e = `<sup>${e}</sup>`; if (r.i) e = `<em>${e}</em>`; if (r.b && !head) e = `<strong>${e}</strong>`; html += e;
    });
    const tag = b.k === 'cap' ? 'p' : b.k, cls = b.k === 'cap' ? 'cap' : b.c ? 'c' : '';
    C.html += `<${tag} data-p="${b.pg}"${cls && ` class="${cls}"`}>${html}</${tag}>`; C.len += n; len += n;
  }
  const min = toc.length > 400 ? 0 : 1;
  return { v: TEXT_VER, lang, ch: ch.filter(c => c.html), toc: toc.filter(x => x.l <= min + 1), total: ch.reduce((a, c) => a + c.len, 0) };
}

// Metin yeniden hazırlanınca kaldığın yeri ve notları yeni metindeki yerine taşır.
// olds: önceki hazırlanmış metin (varsa). items: { c, o, e?, text?, pct } → { c, o, e? } | null
const chText = c => { const t = document.createElement('template'); t.innerHTML = c.html; return t.content.textContent; };
export function remap(olds, t, items) {
  const N = t.ch.map(chText), at = []; let n = 0; for (const s of N) { at.push(n); n += s.length; } const all = N.join('');
  const O = olds?.ch.map(chText), oat = []; let m = 0; for (const s of O || []) { oat.push(m); m += s.length; } const oall = O?.join('') || '';
  // boşluklar paragraf bölünmesine göre değişebilir: boşluksuz ara, gerçek yere çevir
  const pos = []; let sq = ''; { const parts = []; for (let i = 0; i < all.length; i++) if (all[i] > ' ' && all[i] !== '\u00a0') { parts.push(all[i]); pos.push(i); } sq = parts.join(''); }
  const squash = s => plain(s).replace(/[\s\u00a0]+/g, ''), loc = g => { g = Math.max(0, Math.min(n - 1, g)); let c = 0; while (c + 1 < at.length && at[c + 1] <= g) c++; return { c, o: g - at[c] }; };
  const seek = (q, want) => { if (q.length < 3) return -1; let best = -1; for (let i = sq.indexOf(q); i >= 0; i = sq.indexOf(q, i + 1)) { if (best < 0 || Math.abs(i - want) < Math.abs(best - want)) best = i; else break; } return best; };
  return items.map(x => {
    const known = O && x.c < O.length, g = known ? oat[x.c] + x.o : 0, want = Math.round((known ? g / Math.max(1, m) : x.pct || 0) * sq.length);
    const src = x.e != null ? (known ? oall.slice(g, oat[x.c] + x.e) : x.text || '') : known ? oall.slice(g, g + 90) : x.text || '';
    const q = squash(src); let hit = -1, len = q.length; for (const k of x.e != null ? [q.length] : [q.length, 40, 20]) { hit = seek(q.slice(0, k), want); if (hit >= 0) break; }
    if (hit < 0) return x.e != null ? null : loc(Math.round((want / Math.max(1, sq.length)) * n));
    const a = loc(pos[hit]); if (x.e == null) return a; const z = pos[Math.min(pos.length - 1, hit + len - 1)] + 1; return { ...a, e: Math.min(N[a.c].length, z - at[a.c]) };
  });
}

const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
export class PdfTextDoc {
  kind = 'text';
  constructor(pages, t) {
    this.pages = pages; this.t = t; this.ch = t.ch; this.n = t.ch.length; this.toc = t.toc; this.lang = t.lang; this.cache = new Map(); this.hyph = false;
    this.cum = []; let s = 0; for (const c of t.ch) { this.cum.push(s); s += c.len; } this.total = s || 1; this.urls = []; this.figs = new Map(); this.line = Promise.resolve();
  }
  px(key) { if (!this.pxs) { this.pxs = new Map(); for (const c of this.ch) for (const m of c.html.matchAll(/<figure class="pdfim" data-p="(\d+)" data-b="([^"]+)"[^>]*data-px="(\d+)"/g)) this.pxs.set(m[1] + ',' + m[2], +m[3]); } return this.pxs.get(key) || 0; }
  // Resimler sırayla ve yalnız gereken bölüm açılınca çizilir; yerleri baştan ayrılır, sayfa kaymaz
  figure(key, big = 1) {
    const id = big === 1 ? key : key + '@' + big;
    if (!this.figs.has(id)) {
      const [pg, ...b] = key.split(',').map(Number), job = this.line.then(async () => {
        if (this.dead) return null; const cv = await this.pages.region(pg, b, big, this.px(key)), bl = await new Promise(k => cv.toBlob(k, 'image/jpeg', .9)); cv.width = 0;
        const u = URL.createObjectURL(bl); if (this.dead) { URL.revokeObjectURL(u); return null; } this.urls.push(u); return u;
      }).catch(e => { console.warn('resim çizilemedi', key, e); this.figs.delete(id); return null; });
      this.line = job; this.figs.set(id, job);
    }
    return this.figs.get(id);
  }
  // Sayfanın içindeki resim: temaya göre zemini karıştırılmış hali
  inline(key, th, big = 1) {
    if (!th) return this.figure(key, big).then(u => u && { u }); const id = key + '~' + th.paper + th.ink + (big === 1 ? '' : '@' + big);
    if (!this.figs.has(id)) {
      const [pg, ...b] = key.split(',').map(Number), job = this.line.then(async () => {
        if (this.dead) return null; let cv = await this.pages.region(pg, b, Math.max(1, big), this.px(key)), r = null; try { r = blendFigure(cv, th); } catch (e) { console.warn(e); }
        if (big < 1) { const s = canvas(Math.max(1, Math.round(cv.width * big)), Math.max(1, Math.round(cv.height * big))), x = s.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, s.width, s.height); cv.width = 0; cv = s; } // küçük resim: karar tam boyda verilir, sonra küçülür
        const bl = await new Promise(k => cv.toBlob(k, r?.line ? 'image/png' : 'image/jpeg', .93)); cv.width = 0;
        const u = URL.createObjectURL(bl); if (this.dead) { URL.revokeObjectURL(u); return null; } this.urls.push(u); return { u, bl: !!r };
      }).catch(e => { console.warn('resim çizilemedi', key, e); this.figs.delete(id); return null; }); this.line = job; this.figs.set(id, job);
    }
    return this.figs.get(id);
  }
  // Büyütücü, Resimler sekmesi ve sabit resim: sayfada nasıl görünüyorsa öyle (this.th: okuyucunun teması, karıştırma kapalıysa boş).
  // Karar sayfadaki boya göre verilir; büyüğü başka karar verirse sayfadaki hali kalır.
  async look(key, big = 1) {
    const th = this.th; if (!th) return this.figure(key, big); const a = await this.inline(key, th, Math.min(1, big)); if (big <= 1) return a?.u; if (!a?.bl) return this.figure(key, big);
    const r = await this.inline(key, th, big); return r?.bl ? r.u : a.u;
  }
  lazy(root, th) { for (const i of root.querySelectorAll('img[data-f]')) { const me = i.want = {}; this.inline(i.dataset.f, th).then(r => { if (r && i.want === me) { i.src = r.u; i.classList.add('ok'); i.classList.toggle('bl', !!r.bl); } }); } }
  chapter(c) {
    if (!this.cache.has(c)) {
      this.cache.set(c, (async () => {
        const r = document.createElement('div'); r.className = 'ch pdf'; r.innerHTML = this.ch[c].html; r.lang = this.lang;
        for (const f of r.querySelectorAll('.pdfpg')) {
          const cv = await this.pages.render(+f.dataset.p, { W: 340, H: 560, crop: false }), b = await new Promise(k => cv.toBlob(k, 'image/jpeg', .85)), i = document.createElement('img');
          i.src = URL.createObjectURL(b); this.urls.push(i.src); i.dataset.w = parseFloat(cv.style.width); i.dataset.h = parseFloat(cv.style.height); try { await i.decode(); } catch { /* yine de göster */ } f.append(i);
        }
        for (const f of r.querySelectorAll('.pdfim')) { const i = document.createElement('img'); i.src = EMPTY; i.alt = ''; i.dataset.f = f.dataset.p + ',' + f.dataset.b; i.dataset.w = 1000; i.dataset.h = Math.round(1000 * f.dataset.ar); i.dataset.r = f.dataset.r; if (f.dataset.px) i.dataset.px = f.dataset.px; f.append(i); }
        if (this.hyph && this.lang === 'tr') hyphenate(r); else if (this.hyph) r.classList.add('autohyph');
        return r;
      })());
      if (this.cache.size > 7) this.cache.delete(this.cache.keys().next().value);
    }
    return this.cache.get(c);
  }
  styles() { return ''; }
  // Kitaptaki bütün şekiller, sırayla
  async *pictures() {
    for (let c = 0; c < this.n; c++) {
      const r = document.createElement('template'); r.innerHTML = this.ch[c].html; let o = 0, img = 0;
      for (const e of r.content.children) {
        if (e.matches('.pdfim,.pdfpg')) {
          if (e.matches('.pdfim')) { const k = e.dataset.p + ',' + e.dataset.b, n = e.nextElementSibling, p = e.previousElementSibling, cap = n?.matches('.cap') ? n : p?.matches('.cap') ? p : null; yield { id: k, c, o, img, pg: +e.dataset.p, w: 1000, h: 1000 * e.dataset.ar, cap: plain(cap?.textContent || ''), small: () => this.look(k, .4), full: () => this.look(k), better: () => this.look(k, 2) }; }
          img++;
        }
        o += e.textContent.length;
      }
    }
  }
  async rawText(c) { const r = document.createElement('div'); r.innerHTML = this.ch[c].html; return r.textContent; }
  async pageToLoc(pg) {
    let c = 0; for (let i = 0; i < this.n; i++) if (this.ch[i].pg <= pg) c = i;
    const r = document.createElement('div'); r.innerHTML = this.ch[c].html; let o = 0;
    for (const e of r.children) { if (+e.dataset.p >= pg) return { c, o }; o += e.textContent.length; }
    return c + 1 < this.n ? { c: c + 1, o: 0 } : { c, o: 0 };
  }
  destroy() { this.dead = true; this.urls.forEach(u => URL.revokeObjectURL(u)); this.pages.destroy(); }
}
