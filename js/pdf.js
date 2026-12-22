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
export const TEXT_VER = 1;
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const mode = (m) => [...m].sort((a, b) => b[1] - a[1])[0]?.[0];
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
const END = /[.!?…:;”"»’')\]]\s*$/, DASH = /^[—–-]\s?\S/;

async function pageLines(pdf, i, fonts) {
  const pg = await pdf.getPage(i + 1), v = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent();
  const need = tc.items.some(t => t.fontName && !fonts.has(t.fontName));
  if (need) {
    try { await pg.getOperatorList(); } catch { /* yalnız biçim kaybolur */ }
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
  return { w: v.width, h: v.height, lines: lines.filter(l => l.t) };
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

  const sz = new Map(); for (const p of pages) for (const l of p.lines) add(sz, Math.round(l.size * 2) / 2, l.t.length);
  const body = mode(sz) || 12, lead = new Map(), rightM = new Map();
  for (const p of pages) for (let k = 1; k < p.lines.length; k++) { const d = p.lines[k].y - p.lines[k - 1].y; if (d > 0 && d < body * 3) add(lead, Math.round(d * 2) / 2, 1); }
  const LEAD = mode(lead) || body * 1.3;
  pages.forEach((p, i) => { for (const l of p.lines) if (l.t.length > 25) add(rightM.get(i % 2) || rightM.set(i % 2, new Map()).get(i % 2), Math.round(l.r / 4) * 4, 1); });

  const blocks = []; let cur = null; const flush = () => { if (cur) { blocks.push(cur); cur = null; } };
  pages.forEach((p, pi) => {
    const chars = p.lines.reduce((a, l) => a + l.t.length, 0);
    if (chars < 25 && !p.lines.some(l => l.size > body * 1.15) || (pi === 0 && chars < 400)) { flush(); if (chars || pi === 0) blocks.push({ k: 'fig', pg: pi, runs: [] }); return; }
    const lm = new Map(); for (const l of p.lines) if (Math.abs(l.size - body) < body * .12) add(lm, Math.round(l.x / 3) * 3, 1);
    const left = mode(lm) ?? Math.min(...p.lines.map(l => l.x)), right = Math.max(mode(rightM.get(pi % 2) || new Map()) || 0, 0) || Math.max(...p.lines.map(l => l.r)), width = Math.max(50, right - left);
    let prev = null;
    for (const l of p.lines) {
      const bigger = l.size > body * 1.16, bold = l.runs.every(r => r.b || !r.s.trim()), li = l.x - left, ri = right - l.r;
      const centered = li > width * .08 && ri > width * .08 && Math.abs(li - ri) < width * .1;
      const caps = l.t.length > 3 && l.t === l.t.toLocaleUpperCase('tr') && /\p{L}{3}/u.test(l.t);
      const head = l.t.length < 110 && !DASH.test(l.t) && (bigger || (bold && (centered || ri > width * .25) && !/[,;]$/.test(l.t)) || (caps && centered) || /^(\d+\.?\s*)?(bölüm|kısım|chapter|part)\b.{0,40}$/i.test(l.t) && (centered || ri > width * .4));
      const k = head ? (l.size > body * 1.45 ? 'h2' : 'h3') : 'p';
      const indent = li > body * .7 && li < width * .3 && !centered;
      let nw = !cur || cur.k !== k;
      if (!nw && k === 'p') {
        const pr = prev || cur.last, term = END.test(cur.last.t), short = cur.last.ri > cur.width * .12;
        if (prev && l.y - prev.y > LEAD * 1.45) nw = true;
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
  });
  flush();

  // bölümlere ayır
  const starts = new Map(); for (const o of outline) if (!starts.has(o.pg)) starts.set(o.pg, o.t);
  const ch = []; let C = null, len = 0, lastPg = -1;
  const all = blocks.map(b => b.runs.map(r => r.s).join('')).join(' '), lang = isTurkish(all) ? 'tr' : '';
  const toc = [], used = new Set();
  for (const b of blocks) {
    const t = plain(b.runs.map(r => r.s).join('')).replace(/\s+/g, ' ').trim(), top = b.pg !== lastPg;
    const mark = top && starts.has(b.pg) && !used.has(b.pg), head = /^h/.test(b.k);
    if (!C || (len > 900 && (mark || (head && (top || b.k === 'h2')))) || (len > 45000 && b.k === 'p' && !b.c)) { C = { html: '', len: 0, pg: b.pg, title: '' }; ch.push(C); len = 0; }
    if (outline.length) { if (mark) for (const o of outline) if (o.pg === b.pg) toc.push({ t: o.t, l: o.l, c: ch.length - 1, o: C.len }); if (mark) used.add(b.pg); }
    else if (head && t.length > 1 && t.length < 90 && (b.k === 'h2' || top || /bölüm|chapter|önsöz|giriş|sonsöz/i.test(t))) toc.push({ t, l: b.k === 'h2' ? 0 : 1, c: ch.length - 1, o: C.len });
    lastPg = b.pg;
    if (b.k === 'fig') { C.html += `<figure class="pdfpg" data-p="${b.pg}"></figure>`; len += 1; continue; }
    if (!t) continue;
    let html = '', n = 0;
    b.runs.forEach((r, q) => {
      let s = plain(r.s).replace(/\s+/g, ' '); if (!q) s = s.trimStart(); if (q === b.runs.length - 1) s = s.trimEnd(); if (!s) return;
      n += s.length; let e = esc(s); if (r.sup) e = `<sup>${e}</sup>`; if (r.i) e = `<em>${e}</em>`; if (r.b && !head) e = `<strong>${e}</strong>`; html += e;
    });
    C.html += `<${b.k} data-p="${b.pg}"${b.c ? ' class="c"' : ''}>${html}</${b.k}>`; C.len += n; len += n;
  }
  const min = toc.length > 400 ? 0 : 1;
  return { v: TEXT_VER, lang, ch: ch.filter(c => c.html), toc: toc.filter(x => x.l <= min + 1), total: ch.reduce((a, c) => a + c.len, 0) };
}

export class PdfTextDoc {
  kind = 'text';
  constructor(pages, t) {
    this.pages = pages; this.t = t; this.ch = t.ch; this.n = t.ch.length; this.toc = t.toc; this.lang = t.lang; this.cache = new Map(); this.hyph = false;
    this.cum = []; let s = 0; for (const c of t.ch) { this.cum.push(s); s += c.len; } this.total = s || 1; this.urls = [];
  }
  chapter(c) {
    if (!this.cache.has(c)) {
      this.cache.set(c, (async () => {
        const r = document.createElement('div'); r.className = 'ch pdf'; r.innerHTML = this.ch[c].html; r.lang = this.lang;
        for (const f of r.querySelectorAll('.pdfpg')) {
          const cv = await this.pages.render(+f.dataset.p, { W: 340, H: 560, crop: false }), b = await new Promise(k => cv.toBlob(k, 'image/jpeg', .85)), i = document.createElement('img');
          i.src = URL.createObjectURL(b); this.urls.push(i.src); i.dataset.w = parseFloat(cv.style.width); i.dataset.h = parseFloat(cv.style.height); try { await i.decode(); } catch { /* yine de göster */ } f.append(i);
        }
        if (this.hyph && this.lang === 'tr') hyphenate(r); else if (this.hyph) r.classList.add('autohyph');
        return r;
      })());
      if (this.cache.size > 7) this.cache.delete(this.cache.keys().next().value);
    }
    return this.cache.get(c);
  }
  styles() { return ''; }
  async rawText(c) { const r = document.createElement('div'); r.innerHTML = this.ch[c].html; return r.textContent; }
  async pageToLoc(pg) {
    let c = 0; for (let i = 0; i < this.n; i++) if (this.ch[i].pg <= pg) c = i;
    const r = document.createElement('div'); r.innerHTML = this.ch[c].html; let o = 0;
    for (const e of r.children) { if (+e.dataset.p >= pg) return { c, o }; o += e.textContent.length; }
    return c + 1 < this.n ? { c: c + 1, o: 0 } : { c, o: 0 };
  }
  destroy() { this.urls.forEach(u => URL.revokeObjectURL(u)); this.pages.destroy(); }
}
