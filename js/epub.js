// EPUB: zip → temiz, temaya uyan HTML bölümler.
import { Zip } from './zip.js';
import { indexText, plain, isTurkish, hyphenate } from './text.js';
import { cleanTitle } from './util.js';

const dir = p => p.slice(0, p.lastIndexOf('/') + 1);
export function resolvePath(base, href) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return null;
  const out = []; for (const s of (href.startsWith('/') ? href.slice(1) : base + href).split('/')) s === '..' ? out.pop() : s && s !== '.' && out.push(s);
  return out.join('/');
}
const split = href => { const i = href.indexOf('#'); return i < 0 ? [href, ''] : [href.slice(0, i), href.slice(i + 1)]; };
const xml = t => new DOMParser().parseFromString(t, 'application/xml');
const tags = (n, name) => [...n.getElementsByTagNameNS('*', name)];
const attr = (e, name) => e.getAttribute(name) || '';

// ---- yayıncı stilinden yalnızca okumayı bozmayan özellikler alınır (renk, font, satır aralığı kullanıcının)
const KEEP = ['font-style', 'font-weight', 'font-variant-caps', 'text-transform', 'text-decoration-line', 'vertical-align', 'list-style-type', 'break-before', 'break-after'];
function em(v, pctOK) {
  const m = /^(-?[\d.]+)(em|rem|px|pt|%|)$/.exec(v.trim()); if (!m) return null;
  const x = +m[1];
  switch (m[2]) { case 'em': case 'rem': return x; case 'px': return x / 16; case 'pt': return x / 12; case '%': return pctOK ? { p: x } : null; default: return x === 0 ? 0 : null; }
}
const SIZES = { 'xx-small': .7, 'x-small': .75, small: .85, medium: 1, large: 1.15, 'x-large': 1.4, 'xx-large': 1.7, smaller: .85, larger: 1.2 };
export function filterDecl(st) {
  const o = [], g = k => st.getPropertyValue(k).trim();
  for (const k of KEEP) { const v = g(k); if (v && !v.includes('var(')) o.push(`${k}:${v}`); }
  const d = g('display'); if (d === 'none') o.push('display:none');
  const ta = g('text-align'); if (/^(center|right|end|-webkit-center|-webkit-right)$/.test(ta)) o.push('text-align:' + ta);
  const ws = g('white-space'); if (/^pre/.test(ws)) o.push('white-space:pre-wrap');
  for (const s of ['top', 'bottom']) { const v = g('margin-' + s) && em(g('margin-' + s)); if (typeof v === 'number') o.push(`margin-${s}:${Math.min(4, Math.max(0, v))}em`); }
  for (const s of ['left', 'right']) for (const k of ['margin-', 'padding-']) {
    const v = g(k + s) && em(g(k + s), true);
    if (typeof v === 'number') o.push(`${k + s}:${Math.min(3, Math.max(0, v))}em`); else if (v?.p) o.push(`${k + s}:${Math.min(20, Math.max(0, v.p))}%`);
  }
  const ti = g('text-indent') && em(g('text-indent'), true);
  if (typeof ti === 'number') o.push(`text-indent:${Math.min(3, Math.max(0, ti))}em`); else if (ti?.p != null) o.push(`text-indent:${Math.min(10, Math.max(0, ti.p))}%`);
  const f = g('font-size'); if (f) { let v = SIZES[f] ?? em(f, true); if (v?.p) v = v.p / 100; if (typeof v === 'number' && v > 0) o.push(`font-size:${Math.min(2, Math.max(.65, v)).toFixed(3)}em`); }
  return o.join(';');
}
export function scopeCSS(css) {
  let sh; try { sh = new CSSStyleSheet(); sh.replaceSync(css.replace(/@import[^;]+;/g, '').replace(/@charset[^;]+;/g, '')); } catch { return ''; }
  const out = [];
  const walk = rules => { for (const r of rules) {
    if (r.selectorText) {
      const d = filterDecl(r.style); if (!d) continue;
      const sel = r.selectorText.split(/,(?![^(]*\))/).map(s => {
        s = s.trim().replace(/#([\w-]+)/g, '[data-id="$1"]');
        const m = /^(?:html\b\s*>?\s*)?(body\b)?(.*)$/s.exec(s);
        const root = m[1] || /^html\b/.test(s);
        return root ? '.pub .ch' + m[2] : '.pub .ch ' + s;
      }).join(',');
      out.push(`${sel}{${d}}`);
    } else if (r.media && /screen|all|^$/.test(r.media.mediaText) && !/amzn|min-|max-|prefers/.test(r.media.mediaText)) walk(r.cssRules);
  } };
  try { walk(sh.cssRules); } catch { /* bozuk stil */ }
  return out.join('\n');
}

const OK = new Set('p,div,span,h1,h2,h3,h4,h5,h6,em,i,b,strong,u,s,small,sub,sup,br,hr,blockquote,q,cite,ul,ol,li,dl,dt,dd,table,thead,tbody,tfoot,tr,td,th,caption,pre,code,figure,figcaption,section,article,aside,header,footer,nav,a,abbr,mark,ruby,rt,rp,del,ins,kbd,samp,var,dfn,address,center,big,tt'.split(','));
const DROP = new Set('script,style,link,meta,title,head,iframe,object,embed,form,input,button,select,textarea,audio,video,source,noscript,template,base'.split(','));
const BLOCK = /^(p|div|h[1-6]|blockquote|ul|ol|li|dl|dt|dd|table|tr|td|th|figure|section|article|aside|header|footer|nav|pre|hr|center)$/;

export class EpubDoc {
  kind = 'text';
  constructor(buf, info) { this.zip = new Zip(buf); this.info = info; this.cache = new Map(); this.urls = new Map(); this.css = new Map(); this.hyph = false; if (info) this.setup(); }
  setup() {
    this.ch = this.info.ch; this.n = this.ch.length; this.toc = this.info.toc; this.lang = this.info.lang;
    this.cum = []; let t = 0; for (const c of this.ch) { this.cum.push(t); t += c.len; } this.total = t || 1;
  }
  destroy() { for (const u of this.urls.values()) u.then(x => x && URL.revokeObjectURL(x.url)); this.urls.clear(); this.cache.clear(); }

  // ---- içe aktarma
  static async import(buf, name) {
    const d = new EpubDoc(buf);
    const enc = await d.zip.text('META-INF/encryption.xml');
    if (await d.zip.bytes('META-INF/rights.xml') || (enc && tags(xml(enc), 'EncryptionMethod').some(e => !/font|obfuscation|ns\.adobe\.com\/pdf\/enc/i.test(attr(e, 'Algorithm'))))) throw new Error('Bu kitap kopya korumalı (DRM), açılamaz');
    const cont = await d.zip.text('META-INF/container.xml');
    const opfPath = cont && attr(tags(xml(cont), 'rootfile')[0] || document.body, 'full-path') || [...d.zip.files.keys()].find(k => /\.opf$/i.test(k));
    if (!opfPath) throw new Error('Geçerli bir EPUB değil');
    const opf = xml(await d.zip.text(opfPath)), base = dir(opfPath);
    const man = new Map(tags(opf, 'item').map(i => [attr(i, 'id'), { href: resolvePath(base, attr(i, 'href')), type: attr(i, 'media-type'), props: attr(i, 'properties') }]));
    const spine = tags(opf, 'itemref').map(r => man.get(attr(r, 'idref'))).filter(m => m && /html|xml/.test(m.type) && d.zip.find(m.href)).map(m => m.href);
    if (!spine.length) throw new Error('Kitabın içinde bölüm bulunamadı');
    const mt = n => tags(opf, n).map(e => e.textContent.trim()).filter(Boolean);
    d.info = { spine, ch: [], toc: [], lang: (mt('language')[0] || '').slice(0, 2).toLowerCase() };

    // içindekiler
    const raw = [];
    const nav = [...man.values()].find(m => /\bnav\b/.test(m.props)), ncx = man.get(attr(tags(opf, 'spine')[0] || document.body, 'toc')) || [...man.values()].find(m => /ncx/.test(m.type));
    if (nav && d.zip.find(nav.href)) {
      const doc = d.parse(await d.zip.text(nav.href)), b = dir(nav.href);
      const el = tags(doc, 'nav').find(n => /toc/.test(n.getAttributeNS('http://www.idpf.org/2007/ops', 'type') || attr(n, 'epub:type'))) || tags(doc, 'nav')[0];
      const walk = (ol, l) => { for (const li of ol?.children || []) {
        const a = [...li.children].find(c => /^(a|span)$/i.test(c.localName)), sub = [...li.children].find(c => /^ol$/i.test(c.localName));
        if (a && attr(a, 'href')) raw.push({ t: a.textContent.trim(), l, h: resolvePath(b, attr(a, 'href')) });
        if (sub) walk(sub, l + 1);
      } };
      if (el) walk(tags(el, 'ol')[0], 0);
    }
    if (!raw.length && ncx && d.zip.find(ncx.href)) {
      const doc = xml(await d.zip.text(ncx.href)), b = dir(ncx.href);
      const walk = (n, l) => { for (const p of n.children) if (p.localName === 'navPoint') {
        const lab = [...p.children].find(c => c.localName === 'navLabel'), c = [...p.children].find(x => x.localName === 'content');
        if (lab && c) raw.push({ t: lab.textContent.trim(), l, h: resolvePath(b, attr(c, 'src')) });
        walk(p, l + 1);
      } };
      const m = tags(doc, 'navMap')[0]; if (m) walk(m, 0);
    }
    const at = new Map(); // spine sırası → [{raw, frag}]
    for (const r of raw) { const [f, id] = split(r.h || ''); const s = spine.findIndex(x => x === f || d.zip.find(x) === d.zip.find(f)); if (s >= 0) (at.get(s) || at.set(s, []).get(s)).push({ r, id }); }

    // bölümleri tara: uzunluk, parça, başlık konumları
    let sample = '', firstImg = null;
    for (let s = 0; s < spine.length; s++) {
      const parts = await d.parts(s), c0 = d.info.ch.length;
      const ix = parts.map(indexText);
      parts.forEach((p, i) => d.info.ch.push({ s, p: i, len: ix[i].total }));
      if (sample.length < 60000) sample += parts.map(p => p.textContent).join(' ');
      if (!firstImg && s < 3) firstImg = parts[0].querySelector('img')?.dataset.src;
      for (const { r, id } of at.get(s) || []) {
        const hit = id && d.findId(parts, ix, id);
        Object.assign(r, hit ? { c: c0 + hit.p, o: hit.o } : { c: c0, o: 0 });
      }
    }
    d.info.toc = raw.filter(r => r.c != null).map(({ t, l, c, o }) => ({ t: t.replace(/\s+/g, ' ') || '—', l, c, o }));
    if (isTurkish(sample)) d.info.lang = 'tr';
    d.setup();
    const cov = [...man.values()].find(m => /cover-image/.test(m.props)) || man.get(attr(tags(opf, 'meta').find(m => attr(m, 'name') === 'cover') || document.body, 'content')) || [...man.values()].find(m => /^image/.test(m.type) && /cover|kapak/i.test(m.href));
    let cover = null;
    for (const p of [cov && /^image/.test(cov.type) && cov.href, firstImg]) if (p && !cover) { const b = await d.zip.bytes(p); if (b) cover = new Blob([b], { type: mime(p) }); }
    const total = d.total; d.destroy();
    if (total < 2 && !firstImg) throw new Error('Kitabın içinde okunacak metin yok');
    return { info: d.info, total, title: cleanTitle(mt('title')[0] || name), author: mt('creator').join(', '), cover };
  }

  parse(t) {
    let d = new DOMParser().parseFromString(t || '', 'application/xhtml+xml');
    if (tags(d, 'parsererror').length) d = new DOMParser().parseFromString(t, 'text/html');
    return d;
  }
  async parts(s) { // bir dosyayı temizle, çok uzunsa böl
    const path = this.info.spine[s], doc = this.parse(await this.zip.text(path)), base = dir(path);
    const body = tags(doc, 'body')[0] || doc.documentElement;
    for (const l of tags(doc, 'link')) if (/stylesheet/i.test(attr(l, 'rel'))) { const p = resolvePath(base, attr(l, 'href')); if (p && !this.css.has(p)) { this.css.set(p, ''); this.css.set(p, scopeCSS(await this.zip.text(p) || '')); } }
    tags(doc, 'style').forEach((st, i) => { const k = path + '#' + i; if (!this.css.has(k)) this.css.set(k, scopeCSS(st.textContent)); });
    const root = document.createElement('div');
    root.className = 'ch ' + attr(body, 'class').replace(/[^\w\s-]/g, ''); if (body.id) root.dataset.id = body.id;
    this.clean(body, root, base, false);
    return splitLong(root);
  }
  clean(from, to, base, pre) {
    for (const n of from.childNodes) {
      if (n.nodeType === 3 || n.nodeType === 4) { const t = plain(pre ? n.data : n.data.replace(/[ \t\r\n]+/g, ' ')); if (t && !(t === ' ' && !to.lastChild)) to.append(t); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.localName.toLowerCase();
      if (DROP.has(tag)) continue;
      if (tag === 'img' || tag === 'image') { this.img(to, base, attr(n, 'src') || attr(n, 'href') || n.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '', attr(n, 'alt'), n); continue; }
      if (tag === 'svg') { const im = tags(n, 'image'); if (im.length) im.forEach(i => this.img(to, base, i.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || attr(i, 'href'), '', i)); continue; }
      const el = document.createElement(OK.has(tag) ? tag : [...n.children].some(c => BLOCK.test(c.localName)) ? 'div' : 'span');
      if (n.id) el.dataset.id = n.id;
      const c = attr(n, 'class'); if (c) el.className = c.replace(/[^\w\s-]/g, '');
      for (const k of ['colspan', 'rowspan', 'start', 'lang', 'dir']) if (n.hasAttribute(k)) el.setAttribute(k, attr(n, k));
      if (n.hasAttribute('style')) { const t = document.createElement('i'); t.style.cssText = attr(n, 'style'); const f = filterDecl(t.style); if (f) el.style.cssText = f; }
      if (tag === 'a') {
        const href = attr(n, 'href'), name = attr(n, 'name'); if (name && !n.id) el.dataset.id = name;
        if (/^https?:|^mailto:/i.test(href)) el.dataset.ext = href;
        else if (href) { el.dataset.to = href.startsWith('#') ? href : resolvePath(base, href) || ''; if (/noteref/.test(attr(n, 'epub:type') + n.getAttributeNS('http://www.idpf.org/2007/ops', 'type') + attr(n, 'role'))) el.dataset.fn = '1'; }
      }
      to.append(el); this.clean(n, el, base, pre || tag === 'pre');
    }
  }
  img(to, base, href, alt, n) {
    const p = resolvePath(base, href); if (!p || !this.zip.find(p)) return;
    const i = document.createElement('img'); i.dataset.src = p; i.alt = alt || ''; if (n.id) i.dataset.id = n.id;
    to.append(i);
  }
  findId(parts, ix, id) {
    for (let p = 0; p < parts.length; p++) {
      const el = parts[p].dataset.id === id ? parts[p] : parts[p].querySelector(`[data-id="${CSS.escape(id)}"]`);
      if (el) { const w = ix[p].nodes.findIndex(n => el.contains(n) || el.compareDocumentPosition(n) & 4); return { p, o: w < 0 ? ix[p].total : ix[p].at[w], el }; }
    }
    return null;
  }
  // ---- okuma
  chapter(c) {
    if (!this.cache.has(c)) {
      const job = this.load(c); job.catch(() => this.cache.delete(c));
      this.cache.set(c, job);
      if (this.cache.size > 7) this.cache.delete(this.cache.keys().next().value);
    } else { const j = this.cache.get(c); this.cache.delete(c); this.cache.set(c, j); }
    return this.cache.get(c);
  }
  async load(c) {
    const { s, p } = this.ch[c], root = (await this.parts(s))[p];
    await Promise.all([...root.querySelectorAll('img[data-src]')].map(async i => {
      const u = await this.url(i.dataset.src); if (!u) return i.remove();
      i.src = u.url; i.dataset.w = u.w; i.dataset.h = u.h;
    }));
    root.lang = this.lang || '';
    if (this.hyph && this.lang === 'tr') hyphenate(root); else if (this.hyph && this.lang) root.classList.add('autohyph');
    return root;
  }
  url(p) {
    if (!this.urls.has(p)) this.urls.set(p, (async () => {
      const b = await this.zip.bytes(p); if (!b) return null;
      const url = URL.createObjectURL(new Blob([b], { type: mime(p) })), im = new Image(); im.src = url;
      try { await im.decode(); } catch { if (!im.naturalWidth) return null; }
      return { url, w: im.naturalWidth || 300, h: im.naturalHeight || 300 };
    })());
    return this.urls.get(p);
  }
  styles() { return [...this.css.values()].join('\n'); }
  async *pictures() {
    for (let c = 0; c < this.n; c++) {
      const { s, p } = this.ch[c], root = (await this.parts(s))[p], L = [...root.querySelectorAll('img[data-src]')]; if (!L.length) continue; const ix = indexText(root); let k = 0;
      for (const i of L) {
        const u = await this.url(i.dataset.src); if (!u) continue; const img = k++; if (u.w < 90 || u.h < 90) continue;
        const w = ix.nodes.findIndex(n => i.compareDocumentPosition(n) & 4), cap = i.closest('figure')?.querySelector('figcaption')?.textContent || i.alt || '', full = async () => u.url;
        yield { id: c + ':' + img, c, o: w < 0 ? ix.total : ix.at[w], img, w: u.w, h: u.h, cap: cap.replace(/\s+/g, ' ').trim(), small: full, full };
      }
    }
  }
  async rawText(c) { const { s, p } = this.ch[c]; return (await this.parts(s))[p].textContent; }
  async target(to, c) { // iç bağlantı → {c, o, el}
    const [f, id] = split(to); let s = f ? this.info.spine.findIndex(x => x === f || this.zip.find(x) === this.zip.find(f)) : this.ch[c].s;
    if (s < 0) return null;
    const c0 = this.ch.findIndex(x => x.s === s), parts = await this.parts(s);
    const hit = id && this.findId(parts, parts.map(indexText), id);
    return hit ? { c: c0 + hit.p, o: hit.o, el: hit.el } : { c: c0, o: 0 };
  }
}
export const mime = p => ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', avif: 'image/avif' }[p.split('.').pop().toLowerCase()] || 'image/jpeg');

const MAX = 45000;
function splitLong(root) {
  if (root.textContent.length < MAX * 1.4) return [root];
  let host = root; const chain = [];
  while (host.children.length === 1 && host.textContent.trim() === host.children[0].textContent.trim()) { host = host.children[0]; chain.push(host); }
  const kids = [...host.childNodes]; if (kids.length < 4) return [root];
  const groups = [[]]; let len = 0;
  for (const k of kids) {
    const l = k.textContent.length, head = /^H[1-3]$/.test(k.nodeName);
    if (len > 0 && (len + l > MAX || (head && len > MAX / 3))) { groups.push([]); len = 0; }
    groups[groups.length - 1].push(k); len += l;
  }
  return groups.map((g, i) => {
    const r = root.cloneNode(false); let t = r;
    for (const e of chain) { const x = e.cloneNode(false); if (i) delete x.dataset.id; t.append(x); t = x; }
    if (i) delete r.dataset.id;
    t.append(...g); return r;
  });
}
