// Bölüm/sayfa içeriğini yapraklara dizen kaynaklar ve dikey akış görünümleri.
import { h, clamp } from './util.js';
import { S, theme } from './settings.js';
import { indexText, firstWhere, rectAt, lastRect } from './text.js';

export function geometry(W, H, el) {
  const cs = getComputedStyle(el), n = k => parseFloat(cs.getPropertyValue(k)) || 0;
  const top = el.parentElement?.classList.contains('pinned') ? 16 : n('--st') > 0 ? n('--st') + 32 : 38, bottom = Math.max(n('--sb') * .7, 8) + 30, wide = Math.max(0, (W - 640) / 2);
  const mx = Math.round(Math.max(S.mx, wide)); return { mx, top, w: W - 2 * mx, hh: Math.floor(H - top - bottom) };
}
function sizeImages(root, w, hh) {
  for (const i of root.querySelectorAll('img[data-w]')) {
    if (i.dataset.f) { // PDF'ten kesilen resim: sayfadaki payına göre, küçükler biraz büyütülerek
      const r = +i.dataset.r, t0 = w * (r > .5 ? 1 : Math.max(.36, r * 1.7)), tw = i.dataset.px ? Math.max(Math.min(t0, i.dataset.px * 1.3), Math.min(t0, w * .42)) : t0, k = Math.min(tw / i.dataset.w, hh * .78 / i.dataset.h);
      i.style.width = Math.round(i.dataset.w * k) + 'px'; i.style.height = Math.round(i.dataset.h * k) + 'px'; i.classList.add('big'); continue;
    }
    const W = +i.dataset.w, H = +i.dataset.h, alone = W > 120 || H > 120, k = Math.min(w / W, hh * .94 / H, alone && i.closest('.pdfpg') ? 9 : 1);
    i.style.width = Math.round(W * k) + 'px'; i.style.height = Math.round(H * k) + 'px'; if (W * k > w * .5) i.classList.add('big');
  }
}
// Yayıncı küçük/büyük punto verse de ana metin hep seçtiğin boyda olsun
function fontRatio(flow, ix, doc) {
  const m = new Map(); let t = 0;
  for (const n of ix.nodes) { const l = n.data.trim().length; if (l < 20) continue; const f = parseFloat(getComputedStyle(n.parentElement).fontSize); m.set(f, (m.get(f) || 0) + l); if ((t += l) > 6000) break; }
  if (t > 400) { const r = [...m].sort((a, b) => b[1] - a[1])[0][0] / S.size; doc.ratio = r; return r; }
  return doc.ratio || 1;
}
function mount(host, master, doc, w, hh) {
  const flow = h('div.flow.pub', master.cloneNode(true));
  const mk = h('div.mks'), sk = h('div.mks.sks'); host.replaceChildren(mk, sk, flow); flow.style.fontSize = S.size + 'px';
  sizeImages(flow, w, hh); doc.lazy?.(flow, S.blend ? theme() : null);
  const ix = indexText(flow), r = fontRatio(flow, ix, doc); if (Math.abs(r - 1) > .03) flow.style.fontSize = (S.size / r).toFixed(2) + 'px';
  return { flow, ix, mk, sk, refs: null };
}

export class TextSource {
  constructor(R, el) { this.R = R; this.el = el; this.v = 1; }
  reset() { this.v++; }
  async step({ c, p }, d) {
    const n = this.R.doc.n;
    if (d > 0) return p + 1 < (this.R.view.cur.pages || 1) ? { c, p: p + 1, fwd: true } : c + 1 < n ? { c: c + 1, p: 0 } : null;
    return p > 0 ? { c, p: p - 1 } : c > 0 ? { c: c - 1, p: 1e9 } : null;
  }
  async fill(leaf, loc, live) {
    const { doc } = this.R, c = clamp(loc.c, 0, doc.n - 1), master = await doc.chapter(c); if (!live()) return null;
    this.R.css();
    const W = this.el.clientWidth, g = geometry(W, this.el.clientHeight, this.el);
    if (leaf.c !== c || leaf.v !== this.v) {
      leaf.body.className = 'lbd txt';
      const st = leaf.body.style; st.setProperty('--w', g.w + 'px'); st.setProperty('--hh', g.hh + 'px'); st.setProperty('--gap', 2 * g.mx + 'px'); st.setProperty('--x', g.mx + 'px'); st.setProperty('--y', g.top + 'px');
      Object.assign(leaf, mount(leaf.body, master, doc, g.w, g.hh), { c, v: this.v });
      leaf.W = W; leaf.pages = this.measure(leaf); this.R.marksSoon();
    }
    let p = loc.p; const pic = loc.img != null && leaf.flow.querySelectorAll('img')[loc.img];
    if (pic) p = this.col(leaf, pic.getBoundingClientRect()); else if (loc.o != null) { const r = loc.o > 0 && rectAt(leaf.ix, loc.o); p = r ? this.col(leaf, r) : loc.o > 0 ? leaf.pages - 1 : 0; }
    if (loc.fwd && p >= leaf.pages && c + 1 < doc.n) return this.fill(leaf, { c: c + 1, p: 0 }, live); // ileri giderken asla aynı sayfaya düşme
    p = clamp(p || 0, 0, leaf.pages - 1);
    leaf.flow.style.transform = leaf.mk.style.transform = leaf.sk.style.transform = `translate(${-p * W}px,0)`;
    leaf.at = { c, p }; this.R.decorate(leaf);
    return { c, p, o: pic ? null : loc.o };
  }
  // Sayfa sayısı gerçek son yazıdan ve son resimden bulunur; sona konan boş bir işaret WebKit'te fazladan sütun açıyor.
  measure(leaf) {
    let m = 0; const im = leaf.flow.querySelectorAll('img');
    if (im.length) m = this.col(leaf, im[im.length - 1].getBoundingClientRect());
    const r = lastRect(leaf.ix); return Math.max(1, m + 1, r ? this.col(leaf, r) + 1 : 1);
  }
  // Ekran o an ölçekli bir animasyondaysa bile doğru sütunu verir
  col(leaf, r) { const f = leaf.flow.getBoundingClientRect(), k = f.width / leaf.flow.offsetWidth || 1; return Math.floor(((r.left - f.left) / k + 1) / leaf.W); }
  start(leaf, p) { return p <= 0 ? 0 : p >= leaf.pages ? leaf.ix.total : firstWhere(leaf.ix, r => this.col(leaf, r) >= p); }
}

export class PageSource {
  constructor(R, el) { this.R = R; this.el = el; }
  reset() {}
  async step({ pg }, d) { const n = pg + d; return n >= 0 && n < this.R.pages.n ? { pg: n } : null; }
  box() { const W = this.el.clientWidth, H = this.el.clientHeight, cs = getComputedStyle(document.documentElement), t = Math.max(parseFloat(cs.getPropertyValue('--st')) || 0, 8), b = 24 + (parseFloat(cs.getPropertyValue('--sb')) || 0) * .6; return { W: W - 8, H: H - t - b, t, b }; }
  async fill(leaf, { pg }, live, zoom = 1) {
    const b = this.box(), c = await this.R.pages.render(pg, { W: b.W, H: b.H, th: theme(), tintOn: S.tint, crop: S.crop, zoom }); if (!live()) return null;
    leaf.c = null; leaf.body.className = 'lbd pg'; leaf.body.style.padding = `${b.t}px 4px ${b.b}px`;
    leaf.body.replaceChildren(h('div.zoom', c)); leaf.at = { pg }; this.R.decorate(leaf);
    return { pg };
  }
}

// ---- dikey akış (metin)
export class ScrollText {
  constructor(root, R, onSettle) {
    Object.assign(this, { root, R, onSettle }); this.box = h('div.vs'); this.ft = h('div.lft', h('span'), h('span')); this.items = []; this.gen = 0;
    root.replaceChildren(this.box, h('div.vtop'), h('div.vbot', this.ft));
    this.box.addEventListener('scroll', () => { if (this.mute) return; this.more(); clearTimeout(this.t); this.t = setTimeout(() => this.settle(true), 170); }, { passive: true });
    this.box.addEventListener('touchstart', () => { this.touch = true; }, { passive: true });
    for (const k of ['touchend', 'touchcancel']) this.box.addEventListener(k, () => { this.touch = false; clearTimeout(this.t); this.t = setTimeout(() => this.settle(true), 220); }, { passive: true });
  }
  async make(c) {
    const m = await this.R.doc.chapter(c); this.R.css();
    const W = this.root.clientWidth, g = geometry(W, this.root.clientHeight, this.root), el = h('section.vch.txt'), it = { c, el };
    el.style.padding = `0 ${g.mx}px`; it.build = () => Object.assign(it, mount(el, m, this.R.doc, g.w, g.hh)); return it;
  }
  async go({ c, o, img }) {
    const g = ++this.gen; this.mute = true; const it = await this.make(c); if (g !== this.gen) return;
    this.box.replaceChildren(it.el); it.build(); this.items = [it]; this.R.marks();
    await this.fillDown(g); if (g !== this.gen) return;
    const r = img != null && it.flow.querySelectorAll('img')[img]?.getBoundingClientRect() || o > 0 && rectAt(it.ix, o), top = this.box.getBoundingClientRect().top + this.pad();
    this.box.scrollTop += r ? r.top - top - 4 : it.el.getBoundingClientRect().top - top;
    this.anchor = img != null ? 0 : o; setTimeout(() => { this.mute = false; }, 60); this.settle(false);
  }
  pad() { return parseFloat(getComputedStyle(this.box).paddingTop) || 0; }
  async fillDown(g) {
    while (this.box.scrollHeight - this.box.scrollTop < this.box.clientHeight * 3) {
      const l = this.items[this.items.length - 1]; if (!l || l.c + 1 >= this.R.doc.n) return;
      const n = await this.make(l.c + 1); if (g !== this.gen) return; this.box.append(n.el); n.build(); this.items.push(n); this.R.marks();
    }
  }
  more() { if (this.job) return; const g = this.gen; this.job = this.fillDown(g).finally(() => { this.job = null; }); }
  async settle(user) {
    const y = this.box.getBoundingClientRect().top + this.pad(), it = this.items.find(i => i.el.getBoundingClientRect().bottom > y + 4) || this.items[this.items.length - 1]; if (!it) return;
    let o = firstWhere(it.ix, r => r.bottom > y + 4); if (!user && this.anchor) o = this.anchor;
    const e = firstWhere(it.ix, r => r.top > y + this.box.clientHeight - this.pad() - 40);
    this.at = { c: it.c, o, e }; this.R.foot(this.ft, it.c, o / Math.max(1, it.ix.total)); this.onSettle(this.at, user);
    const g = this.gen; if (this.touch || this.up) return;
    if (this.box.scrollTop < 900 && this.items[0].c > 0) {
      this.up = true;
      try { const n = await this.make(this.items[0].c - 1); if (g !== this.gen || this.touch) return; const h0 = this.box.scrollHeight, s0 = this.box.scrollTop; this.mute = true; this.box.prepend(n.el); n.build(); this.items.unshift(n); this.box.scrollTop = s0 + this.box.scrollHeight - h0; this.R.marks(); setTimeout(() => { this.mute = false; }, 60); } finally { this.up = false; }
    } else if (this.items.length > 6 && this.items[0] !== it && this.items[1] !== it) { const x = this.items.shift(), k = x.el.offsetHeight, s = this.box.scrollTop; this.mute = true; x.el.remove(); this.box.scrollTop = s - k; setTimeout(() => { this.mute = false; }, 60); }
  }
  leaves() { return this.items; }
  destroy() { this.gen++; clearTimeout(this.t); }
}

// ---- dikey akış (PDF sayfaları)
export class ScrollPages {
  constructor(root, R, onSettle) {
    Object.assign(this, { root, R, onSettle, gen: 0 }); this.box = h('div.vs.pgs'); this.ft = h('div.lft', h('span'), h('span')); root.replaceChildren(this.box, h('div.vtop'), h('div.vbot', this.ft));
    this.box.addEventListener('scroll', () => { clearTimeout(this.t); this.t = setTimeout(() => this.settle(true), 150); }, { passive: true });
  }
  async go({ pg }) {
    const g = ++this.gen, P = this.R.pages, W = this.root.clientWidth - 8; this.io?.disconnect();
    const f0 = await P.fit(0, W, 1e6, S.crop), els = [];
    for (let i = 0; i < P.n; i++) { const f = P.n < 700 ? await P.fit(i, W, 1e6, S.crop) : f0; els.push(h('div.vpg', { 'data-i': i, style: { height: Math.round(f.h) + 'px' } })); }
    if (g !== this.gen) return; this.box.replaceChildren(...els); this.els = els;
    this.io = new IntersectionObserver(es => es.forEach(async e => {
      const el = e.target; el.on = e.isIntersecting; if (!el.on) { el.replaceChildren(); return; }
      const c = await P.render(+el.dataset.i, { W, H: 1e6, th: theme(), tintOn: S.tint, crop: S.crop }).catch(() => null); if (c && el.on && g === this.gen) el.replaceChildren(c);
    }), { root: this.box, rootMargin: '70% 0px' });
    els.forEach(e => this.io.observe(e)); this.box.scrollTop = els[pg].offsetTop - this.box.firstChild.offsetTop; this.settle(false);
  }
  settle(user) {
    if (!this.els) return; const y = this.box.scrollTop + this.box.clientHeight * .35; let lo = 0, hi = this.els.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.els[m].offsetTop <= y) lo = m; else hi = m - 1; }
    this.at = { pg: lo }; this.R.footPage(this.ft, lo); this.onSettle(this.at, user);
  }
  leaves() { return []; }
  destroy() { this.gen++; clearTimeout(this.t); this.io?.disconnect(); }
}
