// Okuma ekranı: görünüm seçimi, dokunma, işaretler, arama, ayarlar.
import { $, h, icon, ibtn, sheet, menu, toast, busy, clamp, pct, dur, uid, today, closeSheets, topSheet } from './util.js';
import * as db from './db.js';
import { S, save, theme, FONTS, applyLight, setBack } from './settings.js';
import { settingsPanel } from './panel.js';
import { EpubDoc } from './epub.js';
import { openPdf, PdfPages, PdfTextDoc, extractText, remap, TEXT_VER } from './pdf.js';
import { Pager } from './pager.js';
import { TextSource, PageSource, ScrollText, ScrollPages } from './views.js';
import { liquidRange, liquidSeg } from './liquid.js';
import { takeOff, landing, shelfCover } from './motion.js';
import { openImage, pinPanel } from './viewer.js';
import { openWiki } from './wiki.js';
import { openAssistant, shrink, rich } from './assistant.js';
import { figRefs, refKey } from './figrefs.js';
import { Picker, snap, textBetween } from './select.js';
import { pictureGrid } from './gallery.js';
import { finishCard } from './covers.js';
import { shareFile } from './backup.js';
import { applyPaper, Tilt } from './paper.js';
import { addRead, minutes, span } from './pil.js';
import { termRegex, passage, defScore } from './terms.js';
import { makeRange, offsetOf, indexText, lineRects, plain, tidy, lower } from './text.js';
import { recordTime, openMap } from './harita.js';
import { startSession, end as endSession } from './seans.js';

export const COLORS = { sari: '#ffd23f', yesil: '#6fd08c', mavi: '#6db3ff', pembe: '#ff8fb1' };

export class Reader {
  constructor(onClose) {
    this.onClose = onClose; this.root = $('#reader');
    this.stage = h('div.stage'); this.hud = h('div.hud.glass'); this.backs = [];
    this.title = h('b'); this.btnBm = ibtn('mark', 'Yer imi', () => this.toggleBookmark());
    this.top = h('div.rtop',
      h('div.pill.glass', ibtn('back', 'Kitaplığa dön', () => this.close()), ibtn('list', 'İçindekiler', () => this.openToc())),
      h('div.pill.glass', ibtn('sun', 'Işık', () => settingsPanel(this, 'isik')), ibtn('aa', 'Görünüm', () => settingsPanel(this)), ibtn('search', 'Ara', () => this.openSearch()), this.btnBm, ibtn('clock', 'Okuma seansı', () => startSession(this))));
    this.range = h('input', { type: 'range', min: '0', max: '1000', step: '1', 'aria-label': 'Kitapta ilerle' }); this.tip = h('div.tip.glass');
    this.bot = h('div.rbot', this.tip, h('div.scrub.glass', this.where = h('div.yer', h('b'), h('span')), liquidRange(this.range)), h('button.orb.glass', { type: 'button', 'aria-label': 'Asistan', onclick: () => { this.chrome(false); openAssistant(this); } }, h('div.orbin'), icon('ai')));
    this.backBtn = h('button.backpill.glass', { type: 'button', onclick: () => { const b = this.backs.pop(); if (b) this.goto(b, false); this.showBack(); } }, icon('undo'), h('span', 'Geri dön'));
    this.peekEl = h('div.gozat.glass', h('button', { type: 'button', onclick: () => this.peekBack() }, icon('undo'), this.peekTx = h('span')), h('i.sep'), h('button', { type: 'button', onclick: () => this.peekStay() }, 'Buradan oku'));
    this.selbar = h('div.selbar.glass', Object.entries(COLORS).map(([k, c]) => h('button.dot', { type: 'button', 'aria-label': 'Altını çiz: ' + k, style: { '--c': c }, onclick: () => this.addHl(k) })),
      h('i.sep'), ibtn('ai', 'Asistana sor', () => { const s = this.sel; this.unpick(); if (s) openAssistant(this, { sel: { ...s } }); }), ibtn('what', 'Bu neydi?', () => this.lookup()), ibtn('wiki', 'Vikipedi', () => { const t = this.sel?.text; this.unpick(); if (t) openWiki(t); }), ibtn('note', 'Not ekle', () => this.addHl('sari', true)), ibtn('copy', 'Kopyala', () => this.copySel()));
    this.tiltEl = h('div.tilt', { 'aria-hidden': 'true' }, h('div', h('i'), h('i'), h('i'), h('i')), h('i.sh')); this.brow = h('div.brow', { 'aria-hidden': 'true' }); this.tilt = new Tilt(this.tiltEl);
    this.root.replaceChildren(this.stage, this.brow, this.tiltEl, this.backBtn, this.peekEl, this.top, this.bot, this.selbar, this.hud);
    this.range.addEventListener('input', () => { const t = this.fromPct(this.range.value / 1000); this.place(t, this.range.value / 1000); this.tip.replaceChildren(h('b', this.chapTitle(t) || this.book.title), h('span', this.isPage() ? `Sayfa ${t.pg + 1}` : pct(this.range.value / 1000))); this.tip.classList.add('on'); });
    this.range.addEventListener('change', () => { this.tip.classList.remove('on'); this.goto(this.fromPct(this.range.value / 1000)); });
    this.pick = new Picker(this); this.gestures();
    document.addEventListener('selectionchange', () => { if (!this.book || this.isPage()) return; clearTimeout(this.selT); this.selT = setTimeout(() => this.onSelect(), 220); });
    document.addEventListener('visibilitychange', () => { if (!this.book) return; if (document.hidden) { this.track(null, {}); this.persist(); this.last = 0; } else { this.last = Date.now(); this.wake(); } });
    addEventListener('pagehide', () => this.book && this.persist());
    document.addEventListener('keydown', e => { if (!this.book || topSheet() || e.target.closest('input,textarea')) return; if (['ArrowRight', 'PageDown', ' '].includes(e.key)) this.turn(1); else if (['ArrowLeft', 'PageUp'].includes(e.key)) this.turn(-1); else if (e.key === 'Escape') this.close(); });
    new ResizeObserver(() => { if (!this.book || !this.view) return; const k = this.stage.clientWidth + 'x' + this.stage.clientHeight; if (k !== this.dim) { this.dim = k; clearTimeout(this.rz); this.rz = setTimeout(() => this.relayout(), 120); } }).observe(this.stage);
  }
  isPage() { return this.book?.type === 'pdf' && this.book.mode !== 'text'; }
  showMap() { if (this.book) openMap(window.kitaplik?.lib, this.book, loc => this.goto(loc)); }

  // ================= aç / kapat
  // loc: nottan ya da alıntıdan gelindi. Orası yalnız göz atmadır, kaldığın yer değişmez (peek)
  async open(book, loc) {
    if (this.opening) return; if (this.closing) this.teardown(); this.opening = true; let fl = null, bt = 0; const keep = loc && { opened: book.opened, read: book.read, mode: book.mode }; this.peek = null; if (loc && book.type === 'pdf') book.mode = 'text';
    try {
      if (book.type === 'pdf' && !book.mode) { if (book.info.scan) book.mode = 'page'; else { const m = await this.askMode(); if (!m) return; book.mode = m; } }
      const from = shelfCover(book.id); fl = takeOff(from ? from.cloneNode(true) : this.makeCover(book), from); bt = setTimeout(() => busy('Açılıyor…'), 900);
      const buf = await db.get('files', book.id); if (!buf) throw new Error('Kitap dosyası bulunamadı');
      this.book = book; this.notes = await db.notesOf(book.id); this.backs = []; this.lastPct = null;
      if (book.type === 'epub') this.doc = new EpubDoc(buf, book.info);
      else { this.pages = new PdfPages(await openPdf(buf)); this.pdfToc = await this.pages.toc(); await this.pages.analyze(); if (book.mode === 'text') await this.prepText(); }
      if (loc && !this.isPage()) { const n = this.notes.find(x => x.id === loc.id); if (n) loc = { c: n.c, o: n.s }; this.peek = { ...this.spot(), ...keep }; book.pos = { c: loc.c, o: loc.o }; }
      const last = book.read || book.opened; book.first ||= Date.now(); book.opened = Date.now(); this.paint(); await this.fonts();
      this.root.classList.add('on'); this.chrome(false); this.dim = this.stage.clientWidth + 'x' + this.stage.clientHeight;
      await this.build(); this.last = Date.now(); this.wake(); clearTimeout(bt); busy(); await fl.open(); fl = null; if (!this.book) return; if (this.peek) this.showPeek(); else this.recap(last).catch(e => console.error(e));
      if (!S.tipped) { S.tipped = 1; save(); this.chrome(true); toast('Ortaya dokun: menü. Kenarlara dokun: sayfa çevir.'); }
    } catch (e) { console.error(e); fl?.cancel(); if (keep) Object.assign(book, this.peek || keep); this.teardown(); toast(e.message || 'Kitap açılamadı'); } finally { clearTimeout(bt); busy(); this.opening = false; }
  }
  askMode() {
    return new Promise(res => {
      let v = null; const pick = m => () => { v = m; s.close(); };
      const s = sheet([h('h3.mt', 'Bu PDF’i nasıl okumak istersin?'), h('div.choice',
        h('button', { type: 'button', onclick: pick('text') }, icon('text'), h('b', 'Metin modu'), h('small', 'Yazı ekrana sığar, font ve boyut değişir. Roman gibi düz yazılar için.')),
        h('button', { type: 'button', onclick: pick('page') }, icon('page'), h('b', 'Sayfa modu'), h('small', 'Sayfanın aslı görünür. Resimli, tablolu kitaplar için.'))),
      h('p.mp', 'Okurken Aa menüsünden istediğin an değiştirebilirsin.')], { onclose: () => res(v) });
    });
  }
  async prepText() {
    let t = await db.get('texts', this.book.id);
    if (t?.v !== TEXT_VER) { busy('Metin hazırlanıyor…'); const old = t; t = await extractText(this.pages.pdf, p => busy(`Metin hazırlanıyor ${pct(p)}`)); await this.moveMarks(old, t); await db.put('texts', t, this.book.id); }
    else if ((this.book.tv || 1) !== TEXT_VER) await this.moveMarks(null, t); // eski yedekten dönen kitap
    if (t.total < 200) { this.book.mode = 'page'; toast('Bu PDF’te metin yok, sayfa moduyla açıldı'); return; }
    this.doc = new PdfTextDoc(this.pages, t);
  }
  async moveMarks(old, t) {
    const b = this.book, N = this.notes.filter(n => n.pg == null && n.c != null && (n.tv || 1) !== TEXT_VER), P = b.pos && (b.tv || 1) !== TEXT_VER ? [{ ...b.pos, pct: b.pct }] : [];
    const r = remap(old, t, [...P, ...N.map(n => n.type === 'hl' ? { c: n.c, o: n.s, e: n.e, text: n.text, pct: n.pct } : { c: n.c, o: n.o, text: n.text, pct: n.pct })]);
    if (P.length) b.pos = r.shift();
    for (const n of N) { const x = r.shift(); n.tv = TEXT_VER; if (x) { n.c = x.c; if (n.type === 'hl') { n.s = x.o; n.e = x.e; } else n.o = x.o; } await db.putNote(n); }
    b.tv = TEXT_VER; await db.putBook(b);
  }
  async setMode(m) {
    const b = this.book; if (b.mode === m) return; if (this.peek) { await this.peekBack(); if (b.mode === m) return closeSheets(); }
    closeSheets(); busy('Hazırlanıyor…');
    try {
      if (m === 'text') { const pg = b.pg || 0; b.mode = 'text'; if (!this.doc) await this.prepText(); if (b.mode === 'text') b.pos = await this.doc.pageToLoc(pg); }
      else { b.pg = this.pdfPage(); this.unpin(true); b.mode = 'page'; }
      this.backs = []; await this.build();
    } catch (e) { console.error(e); b.mode = m === 'text' ? 'page' : 'text'; toast('Mod değiştirilemedi'); } finally { busy(); }
  }
  pdfPage() { // metin modundaki yerin PDF sayfası
    const l = this.leaves().find(x => x.ix && x.c === this.book.pos.c); if (!l) return this.doc.ch[this.book.pos.c]?.pg || 0;
    const r = makeRange(l.ix, this.book.pos.o, this.book.pos.o + 1); return +(r?.startContainer.parentElement?.closest('[data-p]')?.dataset.p ?? this.doc.ch[l.c].pg);
  }
  async build() {
    this.view?.destroy?.(); this.zoomK = 1; const pg = this.isPage(), sc = S.turn === 'scroll';
    if (!pg) this.doc.hyph = S.hyph;
    const settle = (at, u) => this.settled(at, u);
    if (sc) this.view = pg ? new ScrollPages(this.stage, this, settle) : new ScrollText(this.stage, this, settle);
    else {
      this.src = pg ? new PageSource(this, this.stage) : new TextSource(this, this.stage);
      this.view = new Pager(this.stage, this.src, { mode: S.turn, onSettle: (l, u) => this.leafSettled(l, u), onEdge: d => d > 0 ? this.finish() : toast('Kitabın başındasın') });
    }
    this.root.classList.toggle('lines', !pg && !sc); this.cssN = -1;
    await this.view.go(pg ? { pg: clamp(this.book.pg || 0, 0, this.pages.n - 1) } : { ...this.pos() });
  }
  pos() { const p = this.book.pos || { c: 0, o: 0 }; return { c: clamp(p.c, 0, this.doc.n - 1), o: p.o || 0 }; }
  async relayout(rebuild) {
    if (!this.book || !this.view) return; this.paint(); await this.fonts();
    if (rebuild) { if (this.doc && this.doc.hyph !== S.hyph) this.doc.cache.clear(); return this.build(); }
    this.src?.reset(); this.zoomK = 1; return this.view.go(this.isPage() ? { pg: this.book.pg || 0 } : { ...this.pos() });
  }
  idle() { setBack(); this.chrome(false); this.backs = []; this.showBack(); this.unpick(); this.hud.classList.remove('on'); this.tip.classList.remove('on'); }
  close() { if (!this.book || this.closing) return; this.track(null, {}); /* son sayfada geçen süre */ endSession(true); this.persist(); closeSheets(); this.idle(); const b = this.book, p = this.peek, now = this.spot(), l = landing(this.makeCover(b)); this.view?.stop?.(); this.closing = setTimeout(() => { this.root.classList.remove('on'); this.closing = setTimeout(() => this.teardown(), 260); }, 150); if (p) { Object.assign(b, p); this.peek = null; this.showPeek(); } this.onClose(b, l, p && !b.done && Math.abs(now.pct - p.pct) > .002 && now); }
  teardown() {
    clearTimeout(this.closing); this.closing = 0; this.tilt.stop(); this.tiltAsked = false; this.idle(); this.unpin(true); this.figMap = null; this.ctx = null; clearTimeout(this.sv);
    this.view?.destroy?.(); this.view = null; this.root.classList.remove('on'); this.stage.replaceChildren();
    if (this.doc) this.doc.destroy(); else this.pages?.destroy(); this.doc = this.pages = this.book = this.src = null; this.lock?.release?.().catch(() => {}); this.lock = null; $('#pubcss').textContent = '';
  }
  fonts() { const f = S.font === 'literata' ? ['', 'italic '].map(x => document.fonts.load(`${x}${S.weight} 18px Literata`, 'aşğıİ')) : []; return Promise.race([Promise.allSettled(f), new Promise(r => setTimeout(r, 2500))]); }
  paint() {
    const t = theme(), s = this.root.style; this.root.classList.toggle('dk', !!t.dark);
    for (const [k, v] of Object.entries({ '--paper': t.paper, '--ink': t.ink, '--ff': (FONTS[S.font] || FONTS.literata).f, '--lh': S.lh, '--fw': S.weight, '--al': S.align })) s.setProperty(k, v);
    applyPaper(this, !!t.dark).catch(e => console.warn(e));
    if (this.book) setBack(t.paper);
    if (this.doc) this.doc.th = S.blend ? t : null; const k = S.blend ? S.theme : ''; if (this.doc?.lazy && this.view && this.inkFor !== k) for (const l of this.leaves()) if (l.flow) this.doc.lazy(l.flow, S.blend ? t : null); this.inkFor = k;
  }
  css() { const n = this.doc.css?.size || 0; if (n !== this.cssN) { this.cssN = n; const t = this.doc.styles(); if ($('#pubcss').textContent !== t) $('#pubcss').textContent = t; } }

  // ================= konum
  leaves() { return this.view?.L || this.view?.leaves?.() || []; }
  leafSettled(l, user) {
    this.zoomReset(); this.stage.querySelectorAll('.zoom').forEach(z => { z.style.transform = ''; });
    if (this.isPage()) return this.settled({ pg: l.loc.pg }, user);
    const { c, p } = l.loc, s = this.src.start(l, p), e = this.src.start(l, p + 1), o = l.loc.o != null && l.loc.o >= s && l.loc.o < e ? l.loc.o : s;
    this.settled({ c, o, s, e }, user);
  }
  settled(at, user) {
    const b = this.book; if (!b || this.closing) return; const was = this.at; this.at = at; this.marks();
    if (this.isPage()) { b.pg = at.pg; b.pct = (at.pg + 1) / this.pages.n; } else { b.pos = { c: at.c, o: at.o }; b.pct = this.pctOf(at.c, at.e >= this.doc.ch[at.c].len && at.c === this.doc.n - 1 ? at.e : at.o); }
    this.range.value = Math.round(b.pct * 1000); this.range.sync(); this.place(at, b.pct);
    const bm = this.bookmark(); this.btnBm.classList.toggle('fill', !!bm); this.view.L?.forEach((l, i) => l.bm.classList.toggle('on', i === 1 && !!bm));
    if (user && this.sel?.own && this.view.L) this.unpick();
    if (user) this.track(was, at);
    if (user && this.peek?.pos && this.peek.mode !== 'page' && was?.c != null && at.c != null) { const C = this.doc.cum, k = C[this.peek.pos.c] + this.peek.pos.o; if (C[was.c] + was.o < k && C[at.c] + (at.e ?? at.o) > k) { this.peek = null; this.showPeek(); } } // okuya okuya kaldığı yere vardı
    if (user && this.view.box && !b.done && !this.isPage() && at.c === this.doc.n - 1 && this.view.box.scrollTop + this.view.box.clientHeight > this.view.box.scrollHeight - 6) this.finish();
    if (user && this.backs.length && ++this.backAge > 6) { this.backs = []; this.showBack(); }
    clearTimeout(this.sv); this.sv = setTimeout(() => this.persist(), 500); this.wake();
  }
  persist() { const b = this.book; if (b) return db.putBook({ ...b, ...this.peek }).catch(e => { console.error(e); toast(e?.name === 'QuotaExceededError' ? 'Kaldığın yer kaydedilemedi: uygulamaya ayrılan yer doldu' : `Kaldığın yer kaydedilemedi (${e?.name || 'hata'})`); }); }
  place(t, p) { this.where.firstChild.textContent = this.chapTitle(t) || this.book.title; this.where.lastChild.textContent = this.isPage() ? `${t.pg + 1} / ${this.pages.n}` : pct(p); }
  pctOf(c, o) { return clamp((this.doc.cum[c] + o) / this.doc.total, 0, 1); }
  fromPct(p) {
    if (this.isPage()) return { pg: clamp(Math.round(p * this.pages.n) - 1, 0, this.pages.n - 1) };
    const x = p * this.doc.total; let c = 0; while (c + 1 < this.doc.n && this.doc.cum[c + 1] <= x) c++;
    return { c, o: Math.floor(Math.min(x - this.doc.cum[c], Math.max(0, this.doc.ch[c].len - 1))) };
  }
  toc() { return this.isPage() ? this.pdfToc : this.doc.toc; }
  chapAt(t) { let r = -1; this.toc().forEach((x, i) => { if (t.pg != null ? x.pg <= t.pg : x.c < t.c || (x.c === t.c && x.o <= (t.o || 0))) r = i; }); return r; }
  chapTitle(t) { return this.toc()[this.chapAt(t)]?.t; }
  here() { return this.isPage() ? { pg: this.book.pg } : { ...this.book.pos }; }
  async goto(loc, remember = true) {
    if (remember) { this.backs.push(this.here()); if (this.backs.length > 10) this.backs.shift(); this.backAge = 0; }
    this.last = Date.now(); await this.view.go(loc); this.showBack();
  }
  // ---- göz atma: peek, dönülecek asıl yeri tutar; veritabanına hep o yazılır
  spot() { const b = this.book; return { pos: b.pos && { ...b.pos }, pg: b.pg, pct: b.pct, mode: b.mode }; }
  async peekAt(loc) {
    const a = this.at; if (!this.peek && !(a?.c === loc.c && loc.o >= a.s && loc.o < a.e)) this.peek = this.spot();
    this.last = Date.now(); await this.view.go(loc); this.showPeek();
  }
  showPeek() { // birkaç saniye görünür, sonra menüyle birlikte gelir
    clearTimeout(this.pk); const p = this.peek; this.peekEl.classList.toggle('var', !!p); this.peekEl.classList.toggle('on', !!p); if (!p) return;
    this.backs = []; this.showBack(); this.peekTx.textContent = `Kaldığın yer ${pct(p.pct)}`; this.pk = setTimeout(() => this.peekEl.classList.remove('on'), 7000);
  }
  async peekBack() {
    const b = this.book, p = this.peek; if (!p) return; const m = b.mode; this.peek = null; this.showPeek(); this.chrome(false);
    Object.assign(b, p, { opened: Date.now(), read: b.read, mode: p.mode || m }); this.last = Date.now();
    if (b.mode !== m) await this.build(); else await this.view.go(this.isPage() ? { pg: b.pg || 0 } : { ...this.pos() });
  }
  peekStay() { this.peek = null; this.showPeek(); this.chrome(false); this.book.opened = Date.now(); this.persist(); toast('Artık kaldığın yer burası'); }
  showBack() { // birkaç saniye görünür, sonra kendiliğinden gider
    clearTimeout(this.bk); const on = this.backs.length > 0; this.backBtn.classList.toggle('on', on);
    if (on) this.bk = setTimeout(() => { this.backs = []; this.backBtn.classList.remove('on'); }, 6000);
  }
  turn(d) {
    if (this.view instanceof Pager) return this.view.turn(d);
    const b = this.view.box; b.scrollBy({ top: d * (b.clientHeight - 90), behavior: 'smooth' });
  }
  finish() {
    if (this.peek) return toast('Kitabın sonundasın'); const b = this.book, first = !b.done; b.pct = 1; if (first) b.done = Date.now(); this.persist(); if (first) this.finishCard(b); else toast('Kitabın sonundasın', { label: 'Kartı göster', run: () => this.finishCard(b) });
  }
  async finishCard(b) {
    const N = (await db.notesOf(b.id)).filter(n => n.type === 'hl'), Q = N.filter(n => n.text.length > 24).sort((x, y) => (y.note ? 1 : 0) - (x.note ? 1 : 0) || Math.abs(x.text.length - 130) - Math.abs(y.text.length - 130)).map(n => n.text), t0 = b.first || b.added || b.done, days = Math.max(1, Math.round((new Date(b.done).setHours(0, 0, 0, 0) - new Date(t0).setHours(0, 0, 0, 0)) / 864e5) + 1), D = t => new Date(t).toLocaleDateString('tr', { day: 'numeric', month: 'long' });
    const st = [b.time > 6e4 && [dur(b.time / 6e4), 'okuma'], [String(days), 'günde'], N.length > 0 && [String(N.length), 'altı çizili']], when = days > 1 ? `${D(t0)} – ${D(b.done)}` : D(b.done); let k = 0, blob = null, url = '';
    const im = h('img.fcard', { alt: 'Bitirme kartı' }), draw = async () => { blob = await finishCard({ title: b.title, author: b.author, cover: b.cover, stats: st, quote: Q[k], when }); if (url) URL.revokeObjectURL(url); url = im.src = URL.createObjectURL(blob); }; busy('Kart hazırlanıyor…');
    try { await draw(); } catch (e) { console.error(e); busy(); toast(`“${b.title}” bitti. Eline sağlık!`); return; } busy();
    sheet([h('h3.mt', 'Eline sağlık, kitap bitti'), im, h('div.acts', Q.length > 1 && h('button.btn', { type: 'button', onclick: () => { k = (k + 1) % Q.length; draw(); } }, 'Başka alıntı'), h('button.btn.pri', { type: 'button', onclick: () => shareFile(new File([blob], 'bitirdim.png', { type: 'image/png' })) }, 'Paylaş'))], { cls: 'fin', onclose: () => URL.revokeObjectURL(url) });
  }
  // Birkaç gün ara verince nerede kalındığını hatırlat
  async recap(last) {
    const b = this.book, gap = Math.floor((Date.now() - last) / 864e5); if (!last || gap < 2 || b.done || !(b.pct > .01)) return; let txt = '';
    if (this.isPage()) { if (!b.info.scan && b.pg > 0) txt = tidy(await this.textOf(b.pg - 1)).slice(-340); }
    else { const { c, o } = this.pos(), T = async i => { const r = document.createElement('div'), m = await this.doc.chapter(i); r.append(m.cloneNode(true)); const x = indexText(r); return [x, x.total]; }; const [x] = await T(c); let s = Math.max(0, o - 340); txt = o > 60 ? textBetween(x, s, snap(x, s, o).e) : ''; if (!txt && c > 0) { const [y, n] = await T(c - 1); txt = textBetween(y, Math.max(0, n - 340), n); } }
    const m = /[.!?…]["”»]?\s+(?=[\p{Lu}“—"])/u.exec(txt); if (txt.length > 320 && m && m.index < 190) txt = txt.slice(m.index + m[0].length); if (txt.length < 30 || this.book !== b) return;
    const hl = this.notes.filter(n => n.type === 'hl').sort((x, y) => y.at - x.at).slice(0, 2), ch = this.chapTitle(this.at), s = sheet([h('h3.mt', 'Geçen sefer'), h('p.mp', `${gap < 14 ? gap + ' gün' : gap < 60 ? Math.round(gap / 7) + ' hafta' : Math.round(gap / 30) + ' ay'} önce ${ch ? `“${ch}” bölümünde` : pct(b.pct) + ' civarında'} kalmıştın. En son şunu okudun:`), h('p.fn.recap', txt), hl.length > 0 && [h('h4', 'Son altını çizdiklerin'), hl.map(n => h('blockquote.q', { style: { '--c': COLORS[n.color] } }, n.text))], h('div.acts', h('button.btn.pri', { type: 'button', onclick: () => s.close() }, 'Devam et'))]);
  }

  // ================= yaprak üstü/altı bilgi
  decorate(l) {
    const g = ((l.at.pg ?? l.at.c * 131 + l.at.p) + 1) * 7919; l.el?.style.setProperty('--gx', -(g % 251) + 'px'); l.el?.style.setProperty('--gy', -((g >> 3) % 239) + 'px'); // her sayfa dokunun başka yerinden
    if (l.at.pg != null) { l.hd.textContent = ''; this.footPage(l.ft, l.at.pg); return; }
    const { c, p } = l.at, k = p / l.pages; l.hd.textContent = p === 0 && c === 0 ? '' : this.chapTitle({ c, o: k * this.doc.ch[c].len + 1 }) || this.book.title; this.foot(l.ft, c, k, l.pages - p - 1);
  }
  foot(ft, c, k, left) {
    const d = this.doc, len = d.ch[c].len, o = k * len, cpm = S.cpm || 1150, m = n => dur(n / cpm); let t = '';
    const pages = this.book.type === 'pdf' ? null : Math.max(1, Math.ceil(d.total / 1300));
    switch (S.foot % 7) {
      case 0: t = left == null ? `Bölümün bitmesine ${m(len - o)}` : left ? `Bölümde ${left} sayfa kaldı` : 'Bölümün son sayfası'; break;
      case 1: t = `Bölümün bitmesine ${m(len - o)}`; break;
      case 2: t = `Kitabın bitmesine ${m(d.total - d.cum[c] - o)}`; break;
      case 3: t = pages ? `Sayfa ${Math.min(pages, Math.floor((d.cum[c] + o) / 1300) + 1)} / ${pages}` : `PDF sayfası ${Math.min(this.pages.n, Math.round(d.ch[c].pg + k * ((d.ch[c + 1]?.pg ?? this.pages.n) - d.ch[c].pg)) + 1)} / ${this.pages.n}`; break;
      case 4: t = this.chapTitle({ c, o: o + 1 }) || this.book.title; break;
      case 6: { const x = minutes(); t = x == null ? '' : `Pil ${span(x)} yeter`; break; }
    }
    ft.firstChild.textContent = t; ft.lastChild.textContent = S.foot % 7 === 5 ? '' : pct(this.pctOf(c, o));
  }
  footPage(ft, pg) { ft.firstChild.textContent = S.foot % 7 === 5 ? '' : S.foot % 7 === 4 ? this.chapTitle({ pg }) || this.book.title : `${pg + 1} / ${this.pages.n}`; ft.lastChild.textContent = S.foot % 7 === 5 ? '' : pct((pg + 1) / this.pages.n); }
  cycleFoot() { S.foot = (S.foot + 1) % 7; if (S.foot === 6 && minutes() == null) S.foot = 0; save(); if (this.view.L) this.view.L.forEach(l => l.at && this.decorate(l)); else this.view.settle(false); }

  // ================= süre ve hız
  track(was, at) {
    const now = Date.now(), dt = this.last ? now - this.last : 0; this.last = now; if (dt < 1200) return;
    const t = Math.min(dt, 180000), b = this.book; b.time = (b.time || 0) + t; b.read = now; addRead(t);
    db.get('kv', 'stats').then(s => { s ||= {}; s[today()] = (s[today()] || 0) + t; return db.put('kv', s, 'stats'); }).catch(() => {});
    if (at.c != null && was?.c != null && dt > 4000 && dt < 180000) { const n = this.doc.cum[at.c] + at.o - this.doc.cum[was.c] - was.o; if (n > 150 && n < 4000) { const v = clamp(n / (dt / 60000), 300, 3500); S.cpm = Math.round((S.cpm || 1150) * .92 + v * .08); save(); } }
    const p1 = was && (was.pg != null ? (was.pg + 1) / this.pages.n : was.c != null ? this.pctOf(was.c, was.o) : null);
    if (p1 != null) recordTime(b, t, this.lastPct ?? p1, p1);
    this.lastPct = p1;
  }
  async wake() {
    clearTimeout(this.wt); if (!S.awake || document.hidden) return;
    if (!this.lock || this.lock.released) try { this.lock = await navigator.wakeLock?.request('screen'); } catch { this.lock = null; }
    this.wt = setTimeout(() => { this.lock?.release().catch(() => {}); this.lock = null; }, 8 * 60000);
  }

  // ================= menü ve dokunma
  chrome(on) { this.shown = on; this.root.classList.toggle('chrome', on); }
  gestures() {
    const st = this.stage; let t = null;
    const hasSel = () => { const s = getSelection(); return s && !s.isCollapsed; };
    st.addEventListener('touchstart', e => {
      clearTimeout(this.hold); if (!this.view) return; const a = e.touches[0];
      if (e.touches.length === 2 && this.isPage() && this.view.L) { const b = e.touches[1]; if (t?.m === 'swipe') this.view.rest(); t = { m: 'pinch', d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), k: this.zoomK, x: this.zx || 0, y: this.zy || 0, cx: (a.clientX + b.clientX) / 2, cy: (a.clientY + b.clientY) / 2 }; return; }
      if (e.touches.length > 1) { if (t) t.m ||= 'none'; return; }
      const W = st.clientWidth; t = { x: a.clientX, y: a.clientY, at: Date.now(), el: e.target, sel: hasSel() || !!this.sel, edge: S.edge && this.zoomK <= 1 ? (a.clientX < 26 ? 'dim' : a.clientX > W - 26 ? 'warm' : '') : '', m: '', zx: this.zx || 0, zy: this.zy || 0, lx: a.clientX, lt: Date.now(), v: 0 };
      if (this.isPage() || this.shown) return; if (this.sel && this.pick.grip(a.clientX, a.clientY)) { t.m = 'pick'; return; }
      if (e.target.tagName !== 'IMG') { const t0 = t; this.hold = setTimeout(() => { if (t !== t0 || t.m || !this.view) return; this.view.stop?.(); this.unpick(); if (this.pick.begin(t.x, t.y)) t.m = 'pick'; }, 300); }
    }, { passive: true });
    st.addEventListener('touchmove', e => {
      if (!t || !this.view) return; const a = e.touches[0], dx = a.clientX - t.x, dy = a.clientY - t.y, W = st.clientWidth;
      if (t.m === 'pinch') { e.preventDefault(); if (e.touches.length < 2) return; const b = e.touches[1], k = clamp(t.k * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / t.d, .9, 5), mx = (a.clientX + b.clientX) / 2, my = (a.clientY + b.clientY) / 2, q = k / t.k; this.zoomTo(k, mx - (t.cx - t.x) * q, my - (t.cy - t.y) * q); return; }
      if (t.m === 'pick') { e.preventDefault(); this.pick.move(a.clientX, a.clientY); return; }
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) clearTimeout(this.hold);
      if (t.m === 'none') return;
      if (this.zoomK > 1.01) { e.preventDefault(); t.m = 'pan'; this.zoomTo(this.zoomK, t.zx + dx, t.zy + dy); return; }
      if (!t.m) {
        if (hasSel()) { t.m = 'none'; return; } if (t.sel && Math.hypot(dx, dy) > 9) { this.unpick(); t.sel = false; }
        if (t.edge && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { t.m = 'light'; t.v0 = S[t.edge]; }
        else if (this.view.L && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.15) { if (Date.now() - t.at > 480 && !this.isPage()) { t.m = 'none'; return; } t.m = 'swipe'; this.view.stop(); }
        else if (Math.abs(dy) > 14 || Math.abs(dx) > 14) t.m = 'none'; else return;
      }
      if (t.m === 'light') { e.preventDefault(); S[t.edge] = clamp(t.v0 + (t.edge === 'dim' ? 1 : -1) * dy / (st.clientHeight * .55), 0, 1); this.showHud(t.edge); applyLight(t.edge === 'warm'); return; }
      if (t.m === 'swipe') {
        e.preventDefault(); const n = Date.now(); if (n > t.lt) { t.v = (a.clientX - t.lx) / (n - t.lt) * .6 + t.v * .4; t.lx = a.clientX; t.lt = n; }
        const d = dx < 0 ? 1 : -1; if (t.d && t.d !== d) this.view.rest(); t.d = d; t.p = clamp(Math.abs(dx) / W, 0, 1);
        if (S.turn === 'none') return;
        if (this.view.isReady(d) && this.view.hasNext(d)) this.view.draw(d, t.p); else if (this.view.isReady(d)) { t.p = 0; if (S.turn !== 'curl') this.view.cur.el.style.transform = `translate3d(${dx * .22}px,0,0)`; } else t.p = 0;
      }
    }, { passive: false });
    const end = (e, cancel) => {
      clearTimeout(this.hold); if (t?.m === 'pick' && !e.touches.length) { t = null; e.preventDefault?.(); this.pick.done(); return; }
      if (!t || !this.view) { t = null; return; } const c = t; if (e.touches.length) { if (c.m === 'pinch') { this.zoomEnd(); t = { m: 'none' }; } return; } t = null;
      if (c.m === 'pinch' || c.m === 'pan') return this.zoomEnd();
      if (c.m === 'light') { save(); setTimeout(() => this.hud.classList.remove('on'), 700); return; }
      if (c.m === 'swipe') {
        const fling = Math.abs(c.v) > .3 && Math.sign(c.v) === -c.d, opp = Math.abs(c.v) > .3 && Math.sign(c.v) === c.d;
        if (!cancel && !opp && (fling || c.p > .3 || (S.turn === 'none' && Math.abs(c.lx - c.x) > 40) || (!c.p && fling))) this.view.turn(c.d, S.turn === 'none' ? 0 : c.p); else if (c.p && S.turn !== 'none') this.view.cancel(c.d, c.p); else this.view.rest();
        return;
      }
      if (cancel || c.m || Date.now() - c.at > 420) return;
      if (c.sel || hasSel()) { this.unpick(); e.preventDefault(); return; }
      e.preventDefault(); this.tap(c.x, c.y, c.el);
    };
    st.addEventListener('touchend', e => end(e), { passive: false }); st.addEventListener('touchcancel', e => end(e, true));
    st.addEventListener('click', e => { if (this.view && !hasSel()) this.tap(e.clientX, e.clientY, e.target); });
    st.addEventListener('wheel', e => { if (!this.view?.L || Date.now() - (this.wh || 0) < 350) return; if (Math.abs(e.deltaY) + Math.abs(e.deltaX) > 20) { this.wh = Date.now(); this.turn(e.deltaY + e.deltaX > 0 ? 1 : -1); } }, { passive: true });
    st.addEventListener('contextmenu', e => { if (this.isPage() || e.pointerType === 'touch' || t) e.preventDefault(); });
  }
  tap(x, y, el) {
    if (S.tilt && S.paper !== 'none' && !this.tilt.on && !this.tiltAsked) { this.tiltAsked = true; this.tilt.ask(); }
    const now = Date.now();
    if (this.isPage() && this.view.L) { // çift dokunuş: yakınlaştır
      if (this.dbl && now - this.dbl.t < 280 && Math.hypot(x - this.dbl.x, y - this.dbl.y) < 40) { clearTimeout(this.dbl.id); this.dbl = null; if (this.zoomK > 1.01) this.zoomTo(1, 0, 0, true); else this.zoomTo(2.2, (this.stage.clientWidth / 2 - x) * 1.2, (this.stage.clientHeight / 2 - y) * 1.2, true); return this.zoomEnd(); }
      const mid = x > this.stage.clientWidth * .27 && x < this.stage.clientWidth * .73, run = () => { this.dbl = null; if (this.view) this.tap2(x, y, el); };
      if (mid || this.zoomK > 1.01) { this.dbl = { t: now, x, y, id: setTimeout(run, 285) }; return; }
      this.dbl = { t: now, x, y, id: 0 };
    }
    this.tap2(x, y, el);
  }
  tap2(x, y, el) {
    if (el?.nodeType === 3) el = el.parentElement;
    if (this.shown) return this.chrome(false);
    if (el.closest?.('.lft')) return this.cycleFoot();
    const a = el.closest?.('a[data-to],a[data-ext]'); if (a) return this.link(a);
    const W = this.stage.clientWidth;
    if (!this.isPage() && el.tagName === 'IMG' && this.tapImage(el, x / W)) return;
    if (!this.isPage()) { const n = this.noteAt(x, y); if (n) return this.editNote(n); }
    if (!this.isPage()) { const p = this.refAt(x, y); if (p) return this.showPic(p); } if (this.view.L && this.zoomK <= 1.01) { if (x < W * .27) return this.turn(-1); if (x > W * .73) return this.turn(1); }
    this.chrome(true);
  }
  showHud(k) { const v = S[k], n = k === 'dim' ? ['sun', 'Parlaklık', 1 - v] : ['warm', 'Isı', v]; this.hud.replaceChildren(icon(n[0]), h('div.hbar', h('i', { style: { height: n[2] * 100 + '%' } })), h('span', pct(n[2]))); this.hud.classList.add('on'); this.hud.classList.toggle('r', k === 'warm'); }
  // PDF yakınlaştırma
  zoomEl() { return this.view?.L && $('.zoom', this.view.cur.el); }
  zoomTo(k, x, y, anim) {
    const z = this.zoomEl(); if (!z) return; const W = this.stage.clientWidth, H = this.stage.clientHeight, c = z.firstChild, mx = Math.max(0, (c.offsetWidth * k - W) / 2 + 8), my = Math.max(0, (c.offsetHeight * k - H) / 2 + 30);
    this.root.classList.toggle('zoomed', k > 1.01); this.zoomK = k; this.zx = clamp(x, -mx, mx); this.zy = clamp(y, -my, my); z.style.transition = anim ? 'transform .25s' : ''; z.style.transform = `translate(${this.zx}px,${this.zy}px) scale(${k})`;
  }
  zoomReset() { this.root.classList.remove('zoomed'); this.zoomK = 1; this.zx = this.zy = 0; }
  zoomEnd() {
    if (this.zoomK <= 1.05) return this.zoomTo(1, 0, 0, true); clearTimeout(this.zt); const k = this.zoomK, leaf = this.view.cur, pg = leaf.loc.pg, b = this.src.box();
    this.zt = setTimeout(async () => { const c = await this.pages.render(pg, { W: b.W, H: b.H, th: theme(), tintOn: S.tint, crop: S.crop, zoom: Math.min(4, Math.ceil(k)) }).catch(() => null); const z = this.zoomEl(); if (c && z && this.view.cur === leaf && leaf.loc.pg === pg && this.zoomK > 1.05 && z.firstChild !== c) z.replaceChildren(c); }, 260);
  }

  // ================= bağlantı ve dipnot
  async link(a) {
    if (a.dataset.ext) return menu(a.dataset.ext, [{ icon: 'share', label: 'Tarayıcıda aç', run: () => open(a.dataset.ext, '_blank', 'noopener') }]);
    const t = await this.doc.target?.(a.dataset.to, this.at.c); if (!t) return;
    if (t.el && (a.dataset.fn || /^[\s[(]*[\d*†‡]{1,4}[\s\])]*$/.test(a.textContent))) {
      const e = t.el.closest('li,aside,p,dd,td') || t.el.closest('div') || t.el, txt = e.textContent.trim();
      if (txt.length > 3 && txt.length < 1800) { const s = sheet([h('h3.mt', 'Dipnot'), h('p.fn', txt), h('div.acts', h('button.btn', { type: 'button', onclick: () => { s.close(); this.goto({ c: t.c, o: t.o }); } }, 'Dipnota git'), h('button.btn.pri', { type: 'button', onclick: () => s.close() }, 'Kapat'))]); return; }
    }
    this.goto({ c: t.c, o: t.o });
  }

  // ================= resimler
  // Bütün resimlerin listesi bir kez toplanır
  pics() {
    const d = this.doc; if (!d?.pictures) return Promise.resolve([]);
    return d.picList ||= (async () => { const L = []; for await (const p of d.pictures()) { if (this.doc !== d) break; L.push(p); if (L.length % 20 === 0) await new Promise(r => setTimeout(r)); } d.picReady = L; return L; })();
  }
  favs() { // yıldızlı resimler, notlarla birlikte saklanır
    const f = p => this.notes.find(n => n.type === 'pic' && n.pic === p.id);
    return { has: p => !!f(p), set: async p => { const n = f(p); if (n) { this.notes = this.notes.filter(x => x !== n); await db.del('notes', n.id); } else { const m = { id: uid(), book: this.book.id, tv: this.book.type === 'pdf' ? TEXT_VER : 0, type: 'pic', pic: p.id, pg: p.pg, c: p.c, o: p.o, cap: p.cap, at: Date.now(), pct: this.pctOf(p.c, p.o) }; this.notes.push(m); await db.putNote(m); } } };
  }
  showPic(p, from, o = {}) {
    const go = o.go || (q => this.goto({ c: q.c, o: q.o, img: q.img }));
    return openImage({ list: o.list || [p], i: o.list ? Math.max(0, o.list.indexOf(p)) : 0, from, find: o.find, go: o.go === null ? null : go, star: p.id != null ? o.star || this.favs() : null, ask: q => { o.close?.(); this.askPic(q); }, pin: p.id != null && !this.isPage() ? q => { o.close?.(); this.pinPic(q); } : null, more: o.list ? null : this.pics().then(L => ({ list: L, i: L.findIndex(q => q.id === p.id) })) });
  }
  tapImage(el, x) {
    const r = el.getBoundingClientRect(), S0 = this.stage.getBoundingClientRect(), full = (r.width > S0.width * .7 && r.height > S0.height * .58) || !!el.closest('.pdfpg'); if (r.width < 60 || r.height < 40) return false;
    const l = this.view.L && this.view.cur.loc; if (full && l && !l.c && !l.p) return false; // kapak
    if (this.view.L && (full ? x < .27 || x > .73 : x < .1 || x > .9)) return false; // kenarlar yine sayfa çevirir
    const f = el.dataset.f, cap = el.closest('figure')?.nextElementSibling, c = cap?.matches('.cap') ? cap.textContent : el.closest('figure')?.querySelector('figcaption')?.textContent || '', leaf = this.leaves().find(q => q.flow?.contains(el)), img = leaf ? [...leaf.flow.querySelectorAll('img')].indexOf(el) : -1, src = el.src;
    const id = f || (this.book.type === 'epub' && leaf ? leaf.c + ':' + img : null), known = this.doc.picReady?.find(p => p.id === id);
    this.showPic(known ? Object.assign(Object.create(known), { src }) : { id, src, c: leaf?.c, o: 0, img, pg: f ? +f.split(',')[0] : undefined, w: f ? +el.dataset.w : el.naturalWidth || r.width, h: f ? +el.dataset.h : el.naturalHeight || r.height, cap: plain(c).trim(), full: async () => src, better: f ? () => this.doc.look(f, 2) : null }, el); return true;
  }
  gallery(box, alive, go, close) {
    const star = this.favs(); let G = null; const src = this.doc.picReady || this.doc.pictures(), st = { has: star.has, set: async p => { await star.set(p); G?.refresh(); } };
    return pictureGrid(box, src, { alive, star, tools: true, label: p => p.cap || this.chapTitle({ c: p.c, o: p.o }) || '', where: p => p.pg != null ? `Sayfa ${p.pg + 1}` : pct(this.pctOf(p.c, p.o)), pick: (p, im, list) => this.showPic(p, im, { list, star: st, find: q => G?.find(q), go: q => go({ c: q.c, o: q.o, img: q.img }), close }) }).then(g => { G = g; });
  }
  async askPic(p) { const src = p.src || await p.full(); if (src && this.book) openAssistant(this, { pic: { cap: p.cap, thumb: await shrink(src, 260).catch(() => src), src: async () => src, loc: p.c != null ? { c: p.c, o: p.o || 0 } : null } }); }
  async noteFrom(f, text) { // asistanın cevabını seçilen yere not olarak ekle
    if (!this.book || this.isPage()) return; let n = this.notes.find(n => n.type === 'hl' && n.c === f.c && n.s === f.s && n.e === f.e);
    if (!n) { n = { id: uid(), book: this.book.id, tv: this.book.type === 'pdf' ? TEXT_VER : 0, type: 'hl', color: 'mavi', note: '', at: Date.now(), pct: this.pctOf(f.c, f.s), title: this.chapTitle({ c: f.c, o: f.s }) || '', c: f.c, s: f.s, e: f.e, text: f.text }; this.notes.push(n); } n.note = (n.note ? n.note + '\n\n' : '') + text; await db.putNote(n); this.marks();
  }
  // ---- sabit resim: üstte şema, altta onu anlatan yazı
  pinPic(p) {
    this.unpin(true); const H = clamp(S.pinH || Math.round(this.root.clientHeight * .36), 110, this.root.clientHeight * .62), set = v => { S.pinH = v; save(); this.root.style.setProperty('--pin', v + 'px'); };
    this.pinEl = pinPanel({ pic: p, height: H, onsize: set, onclose: () => this.unpin(), onopen: im => this.showPic(p, im) }); this.root.classList.add('pinned'); set(H); this.stage.after(this.pinEl);
    this.pinEl.animate?.([{ transform: 'translateY(-100%)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.25,1)' }); this.chrome(false);
  }
  unpin(quiet) { if (!this.pinEl) return; this.pinEl.remove(); this.pinEl = null; this.root.classList.remove('pinned'); this.root.style.removeProperty('--pin'); }

  // ================= bu neydi?
  async textOf(c) {
    const id = this.book.id + this.book.mode; if (this.txt?.id !== id) { this.txt = new Map(); this.txt.id = id; }
    if (!this.txt.has(c)) this.txt.set(c, this.isPage() ? (await (await this.pages.pdf.getPage(c + 1)).getTextContent()).items.map(i => i.str + (i.hasEOL ? ' ' : '')).join('') : await this.doc.rawText(c)); return this.txt?.get(c) ?? '';
  }
  async lookup() {
    const x = this.sel; if (!x) return; const term = x.text.replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''), re = termRegex(term); this.unpick();
    if (!re || term.length < 2) return toast('En fazla altı kelime seç'); const book = this.book, out = h('div.scroll', h('p.empty', 'Kitapta aranıyor…')); let open = true;
    const s = sheet([h('h3.mt', '“' + term + '”'), out], { cls: 'tall', onclose: () => { open = false; } }), hits = [], N = this.doc.n;
    for (let c = 0; c < N; c++) {
      const raw = await this.textOf(c); if (!open || this.book !== book) return; const lo = lower(raw), same = lo.length === raw.length; re.lastIndex = 0;
      for (let m; m = re.exec(lo);) hits.push({ c, o: m.index, e: m.index + m[0].length, raw: same ? raw : lo }); if (c % 8 === 7) await new Promise(r => setTimeout(r));
    }
    const before = hits.filter(q => q.c < x.c || (q.c === x.c && q.e <= x.s)), after = hits.filter(q => q.c > x.c || (q.c === x.c && q.o >= x.e));
    const cut = q => { const p = passage(q.raw, q.o, q.e); return h('p', (p.pre ? '…' : '') + tidy(q.raw.slice(p.a, q.o) + '\u200b').replace(/([.!?…”])\u200b/, '$1 '), h('mark', q.raw.slice(q.o, q.e)), tidy(q.raw.slice(q.e, p.b)) + (p.post ? '…' : '')); };
    const card = (q, lab) => h('button.hit', { type: 'button', onclick: () => { this.found = { c: q.c, o: q.o, e: q.e }; s.close(); this.goto({ c: q.c, o: q.o }); setTimeout(() => { this.found = null; if (this.book) this.marks(); }, 6000); } }, lab && h('b', lab), cut(q), h('small', h('span', [this.chapTitle({ c: q.c, o: q.o }), pct(this.pctOf(q.c, q.o))].filter(Boolean).join(', ')), h('span', 'Git')));
    const list = [], best = before.map(q => [defScore(q.raw, q.o, q.e), q]).sort((a, b) => b[0] - a[0])[0], first = before[0];
    list.push(h('p.hint', before.length ? `Buraya kadar ${before.length} kez geçti.` : after.length ? 'Kitapta ilk kez burada geçiyor.' : 'Kitapta sadece burada geçiyor.'));
    if (first) list.push(card(first, 'İlk geçtiği yer')); if (best?.[0] >= 2 && best[1] !== first) list.push(card(best[1], 'Açıklaması burada olabilir'));
    const pics = this.doc instanceof PdfTextDoc ? (await this.pics()).filter(p => { re.lastIndex = 0; return p.cap && (p.c < x.c || (p.c === x.c && p.o <= x.s)) && re.test(lower(p.cap)); }).slice(0, 6) : []; if (!open) return;
    if (pics.length) { const ims = new Map(), row = h('div.pics.line', pics.map(p => { const im = h('img', { alt: p.cap }); ims.set(p.id, im); p.small().then(u => { if (u) { im.src = u; im.classList.add('ok'); } }); return h('button', { type: 'button', onclick: () => this.showPic(p, im, { list: pics, find: q => ims.get(q.id), go: q => { s.close(); this.goto({ c: q.c, o: q.o, img: q.img }); }, close: () => s.close() }) }, h('span.pi', { style: { 'aspect-ratio': `${p.w} / ${p.h}` } }, im), h('small', p.cap)); })); list.push(h('h4', 'Resimlerde'), row); }
    const more = (L, label) => { if (!L.length) return; let at = 0; const b = h('button.btn.wide', { type: 'button', onclick: () => { b.before(...L.slice(at, at += 40).map(q => card(q))); if (at >= L.length) b.remove(); else b.textContent = `Kalan ${L.length - at} yeri göster`; } }, label); list.push(b); };
    const rest = before.filter(q => q !== first && !(best?.[0] >= 2 && q === best[1])).reverse(); if (rest[0]) list.push(card(rest[0], 'En son geçtiği yer')); more(rest.slice(1), `Önceki ${rest.length - 1} yeri daha göster`); more(after, `İleride geçen ${after.length} yeri göster`);
    list.push(h('button.btn.wide', { type: 'button', onclick: () => { s.close(); openWiki(term); } }, 'Vikipedi’de bak'));
    out.replaceChildren(...list);
  }

  // ================= yer imi, altı çizili, not
  bookmark() { const a = this.at; return a && this.notes.find(n => n.type === 'bm' && (a.pg != null ? n.pg === a.pg : n.c === a.c && n.o >= (a.s ?? a.o) && n.o < Math.max(a.e, (a.s ?? a.o) + 1))); }
  async toggleBookmark() {
    const b = this.bookmark(); if (b) { this.notes = this.notes.filter(n => n !== b); await db.del('notes', b.id); }
    else { const a = this.at, n = { id: uid(), book: this.book.id, tv: this.book.type === 'pdf' ? TEXT_VER : 0, type: 'bm', at: Date.now(), pct: this.book.pct, title: this.chapTitle(a) || '', ...(a.pg != null ? { pg: a.pg } : { c: a.c, o: a.o, text: this.textAt(a.c, a.o, 90) }) }; this.notes.push(n); await db.putNote(n); }
    this.settled(this.at, false);
  }
  textAt(c, o, n) { const l = this.leaves().find(x => x.ix && x.c === c), r = l && makeRange(l.ix, o, Math.min(o + n, l.ix.total)); return r ? tidy(r.toString()).trim() : ''; }
  unpick() { clearTimeout(this.hold); const g = getSelection(); if (g && !g.isCollapsed) g.removeAllRanges(); this.sel = null; this.selbar.classList.remove('on'); this.pick?.clear(); }
  onSelect() { // fareyle seçim (bilgisayar); kelime sınırlarına oturtulur
    const s = getSelection(); if (!s || s.isCollapsed || !s.rangeCount) { if (this.sel?.own) return; this.hideSel = setTimeout(() => { if (this.sel?.own) return; this.sel = null; this.selbar.classList.remove('on'); }, 250); return; }
    clearTimeout(this.hideSel); const r = s.getRangeAt(0), l = (this.view.L ? [this.view.cur] : this.leaves()).find(x => x.flow?.contains(r.startContainer)); if (!l) return;
    const a = offsetOf(l.ix, r.startContainer, r.startOffset), b = l.flow.contains(r.endContainer) ? offsetOf(l.ix, r.endContainer, r.endOffset) : l.ix.total; if (a == null || b == null || b <= a) return;
    const q = snap(l.ix, a, b); this.sel = { c: l.c, ...q, text: textBetween(l.ix, q.s, q.e) }; this.chrome(false); this.selbar.classList.add('on');
  }
  async addHl(color, withNote) {
    const x = this.sel; if (!x) return; this.unpick();
    const over = this.notes.filter(n => n.type === 'hl' && n.c === x.c && n.s < x.e && n.e > x.s); let note = '';
    for (const o of over) { x.s = Math.min(x.s, o.s); x.e = Math.max(x.e, o.e); if (o.note) note += (note ? '\n' : '') + o.note; await db.del('notes', o.id); }
    if (over.length) { this.notes = this.notes.filter(n => !over.includes(n)); x.text = this.textAt(x.c, x.s, x.e - x.s) || x.text; }
    const n = { id: uid(), book: this.book.id, tv: this.book.type === 'pdf' ? TEXT_VER : 0, type: 'hl', color, note, at: Date.now(), pct: this.pctOf(x.c, x.s), title: this.chapTitle({ c: x.c, o: x.s }) || '', c: x.c, s: x.s, e: x.e, text: x.text };
    this.notes.push(n); await db.putNote(n); this.marks(); if (withNote) this.editNote(n, true);
  }
  copySel() { const t = this.sel?.text; if (!t) return; (navigator.clipboard?.writeText(t) || Promise.reject()).then(() => toast('Kopyalandı'), () => toast('Kopyalanamadı')); this.unpick(); }
  noteAt(x, y) {
    if (!this.notes.some(n => n.type === 'hl')) return null; const q = this.pick.hit(x, y); if (!q || q.dy > 7 || q.dx > 8) return null;
    return this.notes.find(n => n.type === 'hl' && n.c === q.l.c && q.o >= n.s && q.o < n.e) || null;
  }
  refAt(x, y) { // "Şekil 3.2" gibi bir ada dokunuldu mu
    if (!this.figMap?.size) return null; const q = this.pick.hit(x, y); if (!q || q.dy > 6 || q.dx > 6) return null; const f = (q.l.refs || []).find(f => q.o >= f.s && q.o < f.e); return f ? this.figMap.get(f.key) : null;
  }
  async findRefs() { // bölümde şekil adı geçiyorsa resim altyazılarıyla eşleştir
    const d = this.doc; if (!d?.pictures || d.figJob || this.isPage() || !this.leaves().some(l => l.ix && (l.refs ||= figRefs(l.ix)).length)) return; d.figJob = 1;
    const M = new Map(); for (const p of await this.pics()) { const k = refKey(p.cap); if (k && !M.has(k)) M.set(k, p); } if (this.doc === d) { this.figMap = M; if (M.size) this.marks(); }
  }
  editNote(n, focus) {
    const ta = h('textarea', { id: 'not-metni', rows: '3', placeholder: 'Notun…', 'aria-label': 'Not' }), view = h('div.nview'), q = h('blockquote.q', { style: { '--c': COLORS[n.color] }, onclick: () => q.classList.toggle('acik') }, n.text); ta.value = n.note || '';
    const fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; }, edit = go => { view.hidden = true; ta.hidden = false; pen.hidden = true; fit(); if (go) ta.focus({ preventScroll: true }); };
    const pen = ibtn('edit', 'Notu düzenle', () => edit(true)), dots = h('div.dots', Object.entries(COLORS).map(([k, c]) => h('button.dot' + (n.color === k ? '.on' : ''), { type: 'button', 'aria-label': k, style: { '--c': c }, onclick: e => { n.color = k; q.style.setProperty('--c', c); dots.querySelectorAll('.dot').forEach(d => d.classList.toggle('on', d === e.currentTarget)); this.marks(); } })), pen);
    // Uzun not önce okuma görünümünde açılır; kaleme dokununca düzenlenir
    const long = !focus && (n.note || '').length > 140; view.append(...rich(n.note || '', () => null)); view.hidden = !long; ta.hidden = long; pen.hidden = !long; ta.addEventListener('input', fit);
    let gone = false; const s = sheet([h('div.nscroll', q, dots, view, ta), h('div.acts', h('button.btn.red', { type: 'button', onclick: async () => { gone = true; this.notes = this.notes.filter(x => x !== n); await db.del('notes', n.id); this.marks(); s.close(); } }, 'Sil'), h('button.btn.pri', { type: 'button', onclick: () => s.close() }, 'Tamam'))], { grow: true, cls: 'notep', onclose: () => { if (!gone) { n.note = ta.value.trim(); db.putNote(n); this.marks(); } } });
    if (!long) fit(); if (focus) setTimeout(() => ta.focus({ preventScroll: true }), 60);
  }
  marksSoon() { clearTimeout(this.mt); this.mt = setTimeout(() => { this.marks(); this.findRefs().catch(e => console.error(e)); }, 0); }
  // Altı çizili yerler yazının altına kendimiz çizilir: WebKit'in CSS Highlight desteği
  // birden çok aralıkta aradaki bütün metni boyuyor.
  marks() {
    if (!this.book || this.isPage()) return;
    for (const l of this.leaves()) if (l.mk && l.ix && l.c != null) {
      const o = l.mk.getBoundingClientRect(), k = l.flow.getBoundingClientRect().width / l.flow.offsetWidth || 1, out = [];
      const draw = (s, e, cls, c) => { for (const r of lineRects(l.ix, s, e)) out.push(h('i' + cls, { style: { left: (r.left - o.left) / k + 'px', top: (r.top - o.top) / k + 'px', width: r.width / k + 'px', height: r.height / k + 'px', '--c': c } })); };
      for (const n of this.notes) if (n.type === 'hl' && n.c === l.c) draw(n.s, n.e, n.note ? '.not' : '', COLORS[n.color]);
      if (this.figMap) for (const f of l.refs ||= figRefs(l.ix)) if (this.figMap.has(f.key)) draw(f.s, f.e, '.ref', '');
      if (this.found?.c === l.c) draw(this.found.o, this.found.e, this.found.soft ? '.ara.sf' : '.ara', '');
      l.mk.replaceChildren(...out);
    }
  }

  // ================= içindekiler / arama
  openToc(tab = 0) {
    this.chrome(false); const body = h('div.scroll'), names = ['İçindekiler', 'Resimler', 'Yer imleri', 'Notlar'], here = this.chapAt(this.at);
    const go = l => { s.close(); this.goto(l); }, look = l => { s.close(); this.peekAt(l); };
    const draw = i => {
      const run = ++turn; body.scrollTop = 0; let rows;
      if (i === 0) { rows = this.toc().map((t, k) => h('button.row' + (k === here ? '.on' : ''), { type: 'button', style: { '--l': t.l }, onclick: () => go(t.pg != null ? { pg: t.pg } : { c: t.c, o: t.o }) }, h('span', t.t), h('small', t.pg != null ? t.pg + 1 : pct(this.pctOf(t.c, t.o))))); if (!rows.length) rows = h('p.empty', 'Bu kitapta içindekiler listesi yok. Alttaki çubukla ilerleyebilirsin.'); }
      else if (i === 1) { if (this.isPage()) rows = h('p.empty', 'Resimler metin modunda listelenir. Aa menüsünden geçebilirsin.'); else { rows = h('p.empty', 'Resimler toplanıyor…'); setTimeout(() => this.gallery(body, () => run === turn && open && !!this.book, go, () => s.close()).catch(e => console.error(e))); } }
      else {
        const page = this.isPage(), L = this.notes.filter(n => n.type === (i === 2 ? 'bm' : 'hl') && (n.pg != null) === page).sort((a, b) => a.pct - b.pct);
        rows = L.map(n => h('button.row.nt', { type: 'button', onclick: () => i === 3 ? look({ c: n.c, o: n.s }) : go(n.pg != null ? { pg: n.pg } : { c: n.c, o: n.o }) }, h('span', i === 3 ? { style: { '--c': COLORS[n.color] }, class: 'q' } : null, n.text || (n.pg != null ? `Sayfa ${n.pg + 1}` : 'Yer imi'), n.note && h('em', n.note)), h('small', pct(n.pct))));
        if (!L.length) rows = h('p.empty', i === 2 ? 'Sağ üstteki yer imi simgesine dokununca burada görünür.' : page ? 'Altını çizmek ve not almak metin modunda çalışır.' : 'Bir cümleye basılı tut, renk seç. Altını çizdiklerin burada toplanır.');
      }
      body.replaceChildren(...[rows].flat()); const on = $('.row.on', body); if (on) requestAnimationFrame(() => { body.scrollTop = on.offsetTop - body.clientHeight / 3; });
    };
    let turn = 0, open = true; const seg = liquidSeg(names.map((n, i) => [String(i), n]), String(tab), k => draw(+k)), s = sheet([seg, body], { cls: 'tall toc', onclose: () => { open = false; } }); draw(tab);
  }
  openSearch() {
    this.chrome(false); if (this.isPage() && this.book.info.scan) return toast('Taranmış PDF’te arama yapılamaz');
    const inp = h('input', { id: 'kitapta-ara', type: 'search', placeholder: 'Kitapta ara', enterkeyhint: 'search', autocomplete: 'off', 'aria-label': 'Kitapta ara' }), out = h('div.scroll'), s = sheet([h('div.sbox', icon('search'), inp), out], { cls: 'tall', onclose: () => { tok++; } }); let tok = 0, t;
    const run = async () => {
      const q = lower(inp.value.trim()), me = ++tok; if (q.length < 2) return out.replaceChildren(h('p.empty', 'En az iki harf yaz.')); out.replaceChildren(h('p.empty', 'Aranıyor…')); const N = this.isPage() ? this.pages.n : this.doc.n, H = []; let n = 0, at = 0; const info = h('p.hint'), list = h('div'), btn = h('button.btn.wide', { type: 'button', onclick: () => fill(40) });
      const row = ([c, i, x]) => { const a = Math.max(0, i - 40), loc = this.isPage() ? { pg: c } : { c, o: i }; return h('button.row.nt', { type: 'button', onclick: () => { this.found = this.isPage() ? null : { c, o: i, e: i + q.length }; s.close(); this.goto(loc); setTimeout(() => { this.found = null; if (this.book) this.marks(); }, 6000); } }, h('span', (a ? '…' : '') + tidy(x.slice(a, i) + '\u200b').replace(/([.!?…”])\u200b/, '$1 '), h('mark', x.slice(i, i + q.length)), tidy(x.slice(i + q.length, i + q.length + 70)) + '…'), h('small', this.isPage() ? c + 1 : pct(this.pctOf(c, i)))); };
      const fill = k => { list.append(...H.slice(at, at + k).map(row)); at = Math.min(H.length, at + k); btn.hidden = at >= H.length; btn.textContent = `Kalan ${H.length - at} sonucu göster`; };
      for (let c = 0; c < N; c++) {
        const x = await this.textOf(c); if (me !== tok) return; const lo = lower(x);
        for (let i = lo.indexOf(q); i >= 0; i = lo.indexOf(q, i + q.length)) H.push([c, i, x]);
        if (H.length && !n) { n = 1; out.replaceChildren(info, list, btn); } if (n) { info.textContent = `${H.length} sonuç`; if (at < 40) fill(40 - at); else { btn.hidden = false; btn.textContent = `Kalan ${H.length - at} sonucu göster`; } }
      }
      if (me === tok && !n) out.replaceChildren(h('p.empty', 'Sonuç yok.'));
    };
    inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 300); }); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { inp.blur(); run(); } }); setTimeout(() => inp.focus({ preventScroll: true }), 50);
  }
}
