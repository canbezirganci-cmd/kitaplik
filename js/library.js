// Ana sayfa, kitaplık ve notlar.
import { $, h, icon, ibtn, sheet, menu, ask, toast, busy, pct, dur, today } from './util.js';
import { liquidTabs, liquidSeg } from './liquid.js';
import * as db from './db.js';
import { cam } from './liquid.js';
import { S, save, applyLight } from './settings.js';
import { lightControls, slider } from './panel.js';
import { Winter, winter, winterSettings, garland, greeting } from './kis.js';
import { EpubDoc } from './epub.js';
import { importPdf, openPdf, PdfPages, PdfTextDoc, extractText, TEXT_VER } from './pdf.js';
import { makeCover, isPlain, coverStats, load as loadImg, hash } from './covers.js';
import { pictureGrid } from './gallery.js';
import { aiSettings } from './assistant.js';
import { makeBackup, restore, shareFile } from './backup.js';
import { cloudSettings, nudge } from './bulut.js';
import { batteryButton } from './pil.js';
import { yearCard, lastYear } from './yil.js';
import { lower, tidy } from './text.js';
import { COLORS } from './reader.js';
import { openMap } from './harita.js';

const HUES = ['#7a3b2e', '#24506b', '#37593f', '#5b3f73', '#7d5a1e', '#2f3f7a', '#6d2f4d'];
const urls = new Map();
export function cover(b, cls = '') {
  const c = h('div.cover' + (cls ? '.' + cls : ''));
  if (b.cover) { let u = urls.get(b.id); if (!u || u.b !== b.cover) { if (u) URL.revokeObjectURL(u.u); u = { b: b.cover, u: URL.createObjectURL(b.cover) }; urls.set(b.id, u); } c.append(h('img', { src: u.u, alt: '', decoding: 'async' })); }
  else { let k = 0; for (const x of b.title) k = (k * 31 + x.charCodeAt(0)) >>> 0; c.classList.add('gen'); c.style.setProperty('--c', HUES[k % HUES.length]); c.append(h('b', b.title), h('span', b.author || '')); }
  return c;
}
async function smallCover(blob) {
  if (!blob) return null; const u = URL.createObjectURL(blob), i = new Image(); i.src = u;
  try { await i.decode(); const k = Math.min(1, 640 / (i.naturalHeight || 640)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round((i.naturalWidth || 420) * k)); c.height = Math.max(1, Math.round((i.naturalHeight || 640) * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(r, 'image/jpeg', .86)); } catch { return null; } finally { URL.revokeObjectURL(u); }
}
const sha = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');

export class Library {
  constructor(open) {
    this.openBook = open; this.root = $('#lib'); this.tab = 'ana'; this.filter = 'hepsi'; this.q = ''; this.pages = {};
    this.file = h('input', { id: 'dosya', type: 'file', multiple: true, accept: '.epub,.pdf,.zip,application/epub+zip,application/pdf,application/zip', 'aria-label': 'Kitap dosyası seç' }); this.file.hidden = true;
    this.file.addEventListener('change', () => { const f = [...this.file.files]; this.file.value = ''; this.add(f); });
    this.glow = h('canvas.glow', { width: 12, height: 18 }); this.view = h('main.lview'); const T = [['ana', 'home', 'Ana Sayfa'], ['kitaplik', 'books', 'Kitaplık'], ['notlar', 'note', 'Notlar']];
    this.tabs = h('nav.tabs.glass'); this.dock = liquidTabs(this.tabs, T, k => this.go(k));
    this.root.replaceChildren(this.glow, this.view, this.dockEl = h('div.dock', this.tabs, h('button.addb.glass', { type: 'button', 'aria-label': 'Kitap ekle', onclick: () => this.file.click() }, icon('plus'))), this.file);
    this.kis = new Winter(this);
    this.root.addEventListener('dragover', e => e.preventDefault()); this.root.addEventListener('drop', e => { e.preventDefault(); this.add([...e.dataTransfer.files]); });
  }
  async load() {
    const L = await db.all('books'); this.covers ||= new Map();
    for (const b of L) {
      if (b.cover) { // eski sürümden kalan kayıt: kapağı ayır
        const old = b.cover; b.cover = null;
        try { const c = new Blob([await old.arrayBuffer()], { type: old.type }); if (!c.size) throw 0; await db.putCover(b.id, c); this.covers.set(b.id, c); } catch { (this.lost ||= []).push(b); }
        await db.putBook(b).catch(e => console.error(e));
      }
      if (!this.covers.has(b.id)) this.covers.set(b.id, await db.getCover(b.id).catch(() => null)); b.cover = this.covers.get(b.id);
    }
    this.books = L; if (this.lost?.length) setTimeout(() => this.redoCovers(), 400); this.stats = await db.get('kv', 'stats') || {}; this.hls = (await db.all('notes')).filter(n => n.type === 'hl'); }
  async redoCovers() { // okunamayan kapağı kitabın kendisinden yeniden çıkar
    const L = this.lost.splice(0); for (const { id, type, title } of L) try {
      const buf = await db.get('files', id), r = type === 'pdf' ? await importPdf(buf, title) : await EpubDoc.import(buf, title), c = await smallCover(r.cover); if (c) { await db.putCover(id, c); this.covers.set(id, c); const b = this.books.find(x => x.id === id); if (b) b.cover = c; }
    } catch (e) { console.error(e); }
    if (L.length) this.draw(true);
  }
  async refresh() { await this.load(); await this.draw(true); this.dress().catch(e => console.error(e)); }
  // İlk sayfası düz yazı olan PDF'lere renkli kapak (kitap başına bir kez bakılır)
  async dress() {
    if (this.dressing) return; this.dressing = true; let n = 0;
    try { for (const b of this.books) if (b.type === 'pdf' && !b.cvk) { b.cvk = 1; if (b.cover && await isPlain(b.cover)) { b.art = hash(b.title); b.cover = await makeCover({ title: b.title, author: b.author }); await db.putCover(b.id, b.cover); this.covers.set(b.id, b.cover); n++; } await db.putBook(b); } } finally { this.dressing = false; }
    if (n) this.draw(true);
  }
  go(t) {
    const O = ['ana', 'kitaplik', 'notlar'], d = O.indexOf(t) - O.indexOf(this.tab); if (d) this.kis.gust(Math.sign(d)); this.pages[this.tab] = this.view.scrollTop; this.tab = t;
    this.draw().then(() => { this.view.scrollTop = d ? this.pages[t] || 0 : 0; if (d && !matchMedia('(prefers-reduced-motion:reduce)').matches) this.view.animate?.([{ opacity: 0, transform: `translateX(${Math.sign(d) * 34}px) scale(.985)` }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' }); });
  }
  async draw(keep) {
    const y = this.view.scrollTop, i = ['ana', 'kitaplik', 'notlar'].indexOf(this.tab); this.dock.select(i);
    this.ambient(); const c = this.tab === 'ana' ? this.home() : this.tab === 'kitaplik' ? this.shelf() : await this.notes(); this.view.replaceChildren(...[c].flat(2).filter(Boolean)); if (keep) this.view.scrollTop = y; this.kis.glaze();
  }
  recent() { return this.books.filter(b => b.opened && !b.done && !b.drop).sort((a, b) => b.opened - a.opened); }
  async ambient() { // son kitabın kapağından yayılan ışık
    const b = this.recent()[0] || this.books.find(b => !b.drop), x = this.glow.getContext('2d'); const key = b ? b.id + (b.cover?.size || 0) : '-'; if (this.lit === key) return; this.lit = key; x.fillStyle = '#3b2413'; x.fillRect(0, 0, 12, 18);
    if (b?.cover) { const u = URL.createObjectURL(b.cover), i = new Image(); i.src = u; try { await i.decode(); x.imageSmoothingQuality = 'high'; if ((await coverStats(b.cover)).sat < .1) { const g = x.createLinearGradient(0, 0, 12, 18), H = HUES[hash(b.title) % HUES.length]; g.addColorStop(0, H); g.addColorStop(1, '#1a120c'); x.fillStyle = g; x.fillRect(0, 0, 12, 18); } else x.drawImage(i, 0, 0, 12, 18); } catch { /* düz renk kalır */ } URL.revokeObjectURL(u); }
  }
  head(t, ...r) { return h('header.lh', garland(), h('h1', t), h('div.hr', r)); }

  // ---- ana sayfa
  home() {
    const now = this.recent(), last = now[0], isApp = navigator.standalone || matchMedia('(display-mode: standalone)').matches, ios = /iPhone|iPad/.test(navigator.userAgent);
    const out = [this.head('Ana Sayfa', batteryButton(), this.ring(), ibtn('gear', 'Ayarlar', () => this.settings(), 'rnd glass'))];
    const hi = winter() && greeting(); if (hi) out.push(h('p.selam', hi));
    if (ios && !isApp) out.push(h('div.card.inst', h('b', 'Önce ana ekrana ekle'), h('p', 'Safari’de Paylaş simgesine, sonra “Ana Ekrana Ekle”ye dokun. Kitaplarını oradan açtığın uygulamaya yükle: Safari’de eklediklerin oraya geçmez.')));
    if (!this.books.length) return [...out, this.empty()];
    if (last) out.push(h('button.hero', { type: 'button', 'data-b': last.id, onclick: () => this.openBook(last) }, cover(last), h('div.ht', h('small', last.pct > .001 ? 'Kaldığın yer' : 'Yeni başladın'), h('h2', last.title), last.author && h('p', last.author), h('div.bar', h('i', { style: { width: pct(last.pct).slice(1) + '%' } })), h('p.meta', `${pct(last.pct)}${last.time > 6e4 ? ', ' + dur(last.time / 6e4) + ' okudun' : ''}`), h('span.go', 'Devam et'))));
    const rail = (t, l) => l.length ? h('section', h('h2.st', t), h('div.rail', l.map(b => this.tile(b)))) : null;
    out.push(this.quote()); out.push(rail('Diğer okudukların', now.slice(1, 12)), rail('Sırada bekleyenler', this.books.filter(b => !b.opened && !b.drop).sort((a, b) => b.added - a.added).slice(0, 20)), lastYear(this), yearCard(this), this.week()); return out;
  }
  // Günün alıntısı: gün boyu aynı kalır, hepsi görünmeden aynısı gelmez; bırakılan kitaplardan seçilmez
  quote() {
    const T = new Map(this.books.filter(b => !b.drop).map(b => [b.id, b])), L = this.hls.filter(n => T.has(n.book) && n.text?.trim().length >= 25); if (!L.length) return null;
    let q = {}; try { q = JSON.parse(localStorage.getItem('alinti')) || {}; } catch { /* ilk gün */ } const day = today(); let n = q.d === day && L.find(x => x.id === q.id);
    if (!n) { let seen = (q.seen || []).filter(id => L.some(x => x.id === id)); if (seen.length >= L.length) seen = L.length > 1 ? seen.slice(-1) : []; const P = L.filter(x => !seen.includes(x.id)); n = P[Math.floor(Math.random() * P.length)]; try { localStorage.setItem('alinti', JSON.stringify({ d: day, id: n.id, seen: [...seen, n.id] })); } catch { /* dolu */ } }
    const b = T.get(n.book); return h('button.card.sivi.alinti', { type: 'button', onclick: () => this.openBook(b, { c: n.c, o: n.s, id: n.id }) }, h('small', 'Günün alıntısı'), h('p', tidy(n.text)), h('span', b.title, h('em', pct(n.pct))), cam());
  }
  empty() { return h('div.none', h('div.stackc', h('i'), h('i'), h('i')), h('h2', 'Kitaplığın boş'), h('p', 'iPhone’undaki EPUB ve PDF dosyalarını ekle. Bulut yedeğini açmazsan kitapların telefonundan çıkmaz.'), h('button.btn.pri', { type: 'button', onclick: () => this.file.click() }, 'Kitap ekle'), h('button.btn', { type: 'button', onclick: () => this.sample() }, 'Kısa rehberle dene')); }
  async sample() { try { const r = await fetch('./rehber.epub'); if (!r.ok) throw 0; await this.add([new File([await r.blob()], 'rehber.epub')]); } catch { toast('Rehber indirilemedi, internetini kontrol et'); } }
  mins(d = today()) { return (this.stats[d] || 0) / 60000; }
  ring() { const m = this.mins(), k = Math.min(1, m / S.goal), e = h('button.ring', { type: 'button', 'aria-label': `Bugün ${Math.floor(m)} dakika, hedef ${S.goal}`, onclick: () => this.goal(), style: { '--k': k * 360 + 'deg' } }, h('b', String(Math.floor(m))), h('small', String(S.goal))); return e; }
  goal() { sheet([h('h3.mt', 'Günlük hedef'), h('p.mp', `Bugün ${dur(this.mins())} okudun.`), slider('hedef', 'Hedef', null, S.goal, { min: 5, max: 120, step: 5, fmt: v => v + ' dk', input: v => { S.goal = v; } })], { onclose: () => this.draw(true) }); }
  week() {
    const D = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return { n: d.toLocaleDateString('tr', { weekday: 'short' }), m: this.mins(today(d)) }; }), max = Math.max(S.goal, ...D.map(d => d.m)), sum = D.reduce((a, d) => a + d.m, 0); if (sum < 1) return null;
    const total = Object.values(this.stats || {}).reduce((a, v) => a + (v || 0), 0) / 60000, done = this.books.filter(b => b.done).length;
    let streak = 0; const d = new Date(); if (!this.stats[today(d)]) d.setDate(d.getDate() - 1); while (this.stats[today(d)] > 0) { streak++; d.setDate(d.getDate() - 1); }
    return h('section', h('h2.st', 'Bu hafta ' + dur(sum)),
      h('div.home-stats',
        h('div.sivi', h('b', dur(total)), h('span', 'Toplam'), cam()),
        h('div.sivi', h('b', String(streak)), h('span', 'Seri'), cam()),
        h('div.sivi', h('b', String(done)), h('span', 'Bitirilen'), cam())
      ),
      h('div.card.week.sivi', cam(), D.map(d => h('div', h('span', d.m >= 1 ? String(Math.round(d.m)) : ''), h('i' + (d.m >= S.goal ? '.ok' : ''), { style: { height: Math.max(3, d.m / max * 84) + 'px' } }), h('small', d.n))))
    );
  }
  tile(b) { return h('div.tile', h('button.tc', { type: 'button', 'data-b': b.id, 'aria-label': b.title, onclick: () => this.openBook(b) }, cover(b)), h('div.tm', h('span', b.done ? 'Bitti' : b.opened ? pct(b.pct) : h('em', 'Yeni')), ibtn('more', b.title + ' seçenekleri', () => this.bookMenu(b)))); }

  // ---- kitaplık
  shelf() {
    const list = h('div'), left = h('section.birakilan'), F = { hepsi: 'Hepsi', okunan: 'Okunuyor', yeni: 'Yeni', biten: 'Biten' };
    const draw = () => {
      const q = lower(this.q); const out = this.books.filter(b => b.drop), hit = b => !q || lower(b.title + ' ' + (b.author || '')).includes(q); let L = this.books.filter(b => !b.drop && (!q || lower(b.title + ' ' + (b.author || '')).includes(q)) && (this.filter === 'hepsi' || (this.filter === 'biten' ? b.done : this.filter === 'yeni' ? !b.opened : b.opened && !b.done)));
      L.sort(S.sort === 'title' ? (a, b) => a.title.localeCompare(b.title, 'tr') : S.sort === 'author' ? (a, b) => (a.author || 'zz').localeCompare(b.author || 'zz', 'tr') : (a, b) => (b.opened || b.added) - (a.opened || a.added));
      list.className = S.view === 'grid' ? 'grid' : 'rows';
      list.replaceChildren(...(L.length ? L.map(b => S.view === 'grid' ? h('div.gi', this.tile(b), h('b', b.title), h('small', b.author || '')) : h('div.ri', h('button.rb', { type: 'button', 'data-b': b.id, onclick: () => this.openBook(b) }, cover(b), h('span', h('b', b.title), h('small', b.author || 'Yazar yok'), h('em', b.done ? 'Bitti' : b.opened ? pct(b.pct) : 'Yeni'))), ibtn('more', b.title + ' seçenekleri', () => this.bookMenu(b)))) : [h('p.empty', 'Burada kitap yok.')]));
      // Bıraktıkların: en altta, kapalı durur; aramada çıkarsa açılır
      const D = out.filter(hit).sort((a, b) => b.drop - a.drop), open = this.showDrop || (q && D.length); left.hidden = !D.length; if (!D.length) return left.replaceChildren();
      left.replaceChildren(h('button.birak.sivi', { type: 'button', 'aria-expanded': String(!!open), onclick: () => { this.showDrop = !open; draw(); if (this.showDrop) left.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } }, h('span', h('b', 'Bıraktıkların'), h('small', open ? 'Ana sayfada görünmezler' : D.length + ' kitap')), icon('next'), cam()),
        open ? h('div.grid.solgun', D.map(b => h('div.gi', h('div.tile', h('button.tc', { type: 'button', 'data-b': b.id, 'aria-label': b.title + ', bıraktın', onclick: () => this.dropped(b) }, cover(b)), h('div.tm', h('span', b.why || (b.pct > .005 ? pct(b.pct) + ' okudun' : 'Başlamadın')), ibtn('more', b.title + ' seçenekleri', () => this.bookMenu(b)))), h('b', b.title), h('small', b.author || '')))) : ''); this.kis.glaze();
    };
    if (!this.books.length) return [this.head('Kitaplık'), this.empty()];
    const inp = h('input', { id: 'kitap-ara', type: 'search', placeholder: 'Kitap ya da yazar', autocomplete: 'off', 'aria-label': 'Kitaplıkta ara' }); inp.value = this.q; inp.addEventListener('input', () => { this.q = inp.value; draw(); });
    const seg = liquidSeg(Object.entries(F), this.filter, k => { this.filter = k; draw(); }); draw();
    const so = (k, l) => ({ icon: S.sort === k ? 'check' : 'rows', label: l, run: () => { S.sort = k; save(); draw(); } });
    return [this.head('Kitaplık', ibtn(S.view === 'grid' ? 'rows' : 'grid', 'Görünümü değiştir', () => { S.view = S.view === 'grid' ? 'list' : 'grid'; save(); this.draw(true); }, 'rnd glass'), ibtn('more', 'Sırala', () => menu('Sırala', [so('recent', 'Son okunan'), so('title', 'Kitap adı'), so('author', 'Yazar')]), 'rnd glass')), h('div.sbox', icon('search'), inp), seg, list, left];
  }
  // ---- beğenmediklerin: silinmez, notları ve kaldığın yer durur, yalnız gözünün önünden kalkar
  drop(b) {
    let why = b.why || ''; const chips = h('div.neden', ['Sıkıcı', 'Dili ağır', 'Bana göre değil', 'Kötü dosya', 'Belki sonra'].map(t => h('button.chip' + (t === why ? '.on' : ''), { type: 'button', onclick: e => { why = why === t ? '' : t; chips.querySelectorAll('button').forEach(c => c.classList.toggle('on', c === e.currentTarget && !!why)); } }, t)));
    const s = sheet([h('h3.mt', 'Bu kitabı bırakıyor musun?'), h('p.mp', `“${b.title}” ana sayfadan kalkar, Kitaplık’ın en altındaki Bıraktıkların rafında durur. Silinmez, istediğinde geri alırsın.`), chips, h('div.acts', h('button.btn', { type: 'button', onclick: () => s.close() }, 'Vazgeç'), h('button.btn.pri', { type: 'button', onclick: async () => { s.close(); await this.upd(b, { drop: Date.now(), why }); toast('Bıraktıkların rafına kalktı', { label: 'Geri al', run: () => this.undrop(b) }); } }, 'Bırak'))]);
  }
  async undrop(b, read) { await this.upd(b, { drop: 0, why: '' }); if (read) this.openBook(b); else toast(`“${b.title}” geri geldi`); }
  dropped(b) { const d = Math.floor((Date.now() - b.drop) / 864e5), s = sheet([h('h3.mt', b.title), h('p.mp', `${d < 1 ? 'Bugün' : d < 2 ? 'Dün' : d + ' gün önce'} bıraktın${b.why ? ': ' + b.why.toLocaleLowerCase('tr') : ''}. ${b.pct > .005 ? `${pct(b.pct)} okumuştun.` : 'Hiç başlamamıştın.'}`), h('div.acts', h('button.btn', { type: 'button', onclick: () => { s.close(); this.undrop(b); } }, 'Rafa geri al'), h('button.btn.pri', { type: 'button', onclick: () => { s.close(); this.undrop(b, true); } }, 'Yeniden dene'))]); }
  bookMenu(b) {
    menu(b.title, [
      { icon: 'edit', label: 'Adını ve kapağını düzenle', run: () => this.edit(b) },
      { icon: 'rows', label: 'Okuma haritası', sub: 'Bölüm bölüm vakit, notlar ve seanslar', run: () => openMap(this, b) },
      b.done ? { icon: 'undo', label: 'Bitmedi olarak işaretle', run: () => this.upd(b, { done: 0 }) } : { icon: 'check', label: 'Bitti olarak işaretle', run: () => this.upd(b, { done: Date.now(), opened: b.opened || Date.now() }) },
      b.done && { icon: 'image', label: 'Bitirme kartı', run: () => this.card(b) },
      b.drop ? { icon: 'undo', label: 'Rafa geri al', run: () => this.undrop(b) } : { icon: 'down', label: 'Bıraktım', sub: 'Gözümün önünden kalksın, silinmesin', run: () => this.drop(b) },
      { icon: 'note', label: 'Notlarını paylaş', run: () => this.shareNotes(b) },
      { icon: 'trash', label: 'Sil', danger: true, run: async () => { if (await ask('Kitap silinsin mi?', `“${b.title}” ve içindeki notların bu telefondan silinir.`, 'Sil', true)) { await db.delBook(b.id); this.refresh(); } } }]);
  }
  async upd(b, x) { Object.assign(b, x, { ch: Date.now() }); /* ch: öbür cihaza da geçsin */ if (x.cover) { await db.putCover(b.id, x.cover); this.covers.set(b.id, x.cover); } await db.putBook(b); await this.refresh(); nudge(); }
  edit(b) {
    const t = h('input', { id: 'kitap-adi', type: 'text' }), a = h('input', { id: 'kitap-yazar', type: 'text', placeholder: 'Yazar' }), f = h('input', { id: 'kitap-kapak', type: 'file', accept: 'image/*' }); t.value = b.title; a.value = b.author || ''; f.hidden = true;
    let cv = null, art = b.art || 0, seed = b.art || hash(b.title), url = ''; const box = h('div.ecov'), name = () => ({ title: t.value.trim() || b.title, author: a.value.trim() });
    const put = (c, s) => { if (!c) return toast('Bu resim açılamadı'); cv = c; art = s || 0; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(c); const i = h('img', { src: url, alt: '' }), n = h('div.cover', i); box.replaceChildren(n); n.animate?.([{ transform: 'rotateY(70deg) scale(.92)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }); }; box.append(cover(b));
    f.addEventListener('change', async () => put(await smallCover(f.files[0]))); const opt = (ic, l, run) => h('button', { type: 'button', onclick: () => run().catch(e => { console.error(e); busy(); toast(e.message || 'Olmadı'); }) }, icon(ic), h('span', l));
    const s = sheet([h('h3.mt', 'Kitabı düzenle'), h('div.erow', box, h('div.menu', opt('undo', 'Yeni kapak üret', async () => { seed = (seed * 31 + 1009) >>> 0; put(await makeCover({ ...name(), seed }), seed); }), opt('books', 'Kitaptan resim seç', () => this.pickPicture(b, async src => { const i = await loadImg(src), p = i.naturalWidth / i.naturalHeight; put(p < .82 ? await smallCover(await (await fetch(src)).blob()) : await makeCover({ ...name(), img: src })); })), opt('image', 'Fotoğraflardan seç', async () => f.click()), opt('page', 'Asıl kapağa dön', async () => { busy('Kapak alınıyor…'); const buf = await db.get('files', b.id), r = b.type === 'pdf' ? await importPdf(buf, b.title) : await EpubDoc.import(buf, b.title); busy(); if (!r.cover) throw new Error('Kitabın kendi kapağı yok'); put(await smallCover(r.cover)); }))),
      h('label.fl', { for: 'kitap-adi' }, 'Ad'), t, h('label.fl', { for: 'kitap-yazar' }, 'Yazar'), a, f, h('div.acts', h('button.btn', { type: 'button', onclick: () => s.close() }, 'Vazgeç'), h('button.btn.pri', { type: 'button', onclick: async () => { const n = name(); if (art && (cv || n.title !== b.title || n.author !== (b.author || ''))) cv = await makeCover({ ...n, seed: art }); this.upd(b, { ...n, art, cvk: 1, ...(cv ? { cover: cv } : {}) }); s.close(); } }, 'Kaydet'))], { onclose: () => url && URL.revokeObjectURL(url) });
  }
  async pickPicture(b, use) {
    busy('Resimler açılıyor…'); let doc = null, open = true;
    try {
      const buf = await db.get('files', b.id);
      if (b.type === 'epub') doc = new EpubDoc(buf, b.info);
      else {
        let x = await db.get('texts', b.id); if (x && x.v !== TEXT_VER) throw new Error('Önce kitabı bir kez aç, sonra dene'); const pages = new PdfPages(await openPdf(buf));
        if (!x) { x = await extractText(pages.pdf, p => busy(`Resimler aranıyor ${pct(p)}`)); await db.put('texts', x, b.id); b.tv = TEXT_VER; await db.putBook(b); } doc = new PdfTextDoc(pages, x);
      }
    } finally { busy(); }
    const box = h('div.scroll', h('p.empty', 'Resimler toplanıyor…')), s = sheet([h('h3.mt', 'Kapak olacak resme dokun'), box], { cls: 'tall', onclose: () => { open = false; setTimeout(() => doc.destroy(), 1500); } });
    pictureGrid(box, doc.pictures(), { alive: () => open, label: p => p.cap, pick: async p => { busy('Kapak hazırlanıyor…'); try { const src = await p.full(); if (src) await use(src); } catch (e) { console.error(e); toast('Bu resim kullanılamadı'); } busy(); s.close(); } }).catch(e => console.error(e));
  }

  // ---- içe aktarma
  async add(files) {
    let ok = 0, one = null; const bad = []; navigator.storage?.persist?.().catch(() => {});
    for (const [i, f] of files.entries()) {
      busy(files.length > 1 ? `Ekleniyor ${i + 1} / ${files.length}` : 'Ekleniyor…');
      try {
        const buf = await f.arrayBuffer(), hd = new TextDecoder('latin1').decode(new Uint8Array(buf, 0, Math.min(1024, buf.byteLength)));
        const type = hd.includes('%PDF-') ? 'pdf' : hd.startsWith('PK') ? 'epub' : ''; if (!type) throw new Error('EPUB ya da PDF değil');
        if (type === 'epub' && /\.zip$/i.test(f.name)) { const n = await restore(buf, p => busy(`Yedek yükleniyor ${pct(p)}`)); applyLight(); this.covers.clear(); toast(`Yedekten ${n} kitap yüklendi`); continue; }
        const id = await sha(buf), had = await db.get('books', id); if (had) { one = had; toast('Bu kitap zaten kitaplığında'); continue; }
        const r = type === 'pdf' ? await importPdf(buf, f.name) : await EpubDoc.import(buf, f.name);
        const b = { id, type, title: r.title, author: r.author, info: r.info, cover: await smallCover(r.cover), added: Date.now(), size: buf.byteLength, pct: 0 };
        await db.put('files', buf, id); try { await db.putCover(id, b.cover); await db.putBook(b); this.covers.set(id, b.cover); } catch (e) { await db.delBook(id); throw e; } ok++; one = b;
      } catch (e) { console.error(e); bad.push(`${f.name}: ${e?.name === 'QuotaExceededError' ? 'uygulamaya ayrılan yer doldu' : e.message || 'açılamadı'}`); }
    }
    busy(); await this.refresh(); if (ok) nudge();
    if (bad.length) sheet([h('h3.mt', bad.length === 1 ? 'Bir dosya eklenemedi' : `${bad.length} dosya eklenemedi`), bad.map(x => h('p.mp', x))]);
    else if (ok === 1) toast(`“${one.title}” eklendi`, { label: 'Oku', run: () => this.openBook(one) }); else if (ok) toast(`${ok} kitap eklendi`);
  }

  // ---- notlar
  async notes() {
    const N = (await db.all('notes')).filter(n => n.type === 'hl'), T = new Map(this.books.map(b => [b.id, b]));
    if (!N.some(n => T.has(n.book))) return [this.head('Notlar'), h('div.none', h('h2', 'Henüz notun yok'), h('p', 'Okurken bir kelimeye basılı tut, parmağını kaydırıp cümleyi al ve renk seç. Hepsi burada toplanır.'))];
    const list = h('div'), f = this.nf ||= { q: '', c: '', open: new Set() }, inp = h('input', { id: 'not-ara', type: 'search', placeholder: 'Notlarda ara', autocomplete: 'off', 'aria-label': 'Notlarda ara' }), info = h('span'); inp.value = f.q;
    const hi = (x, q) => { const i = q ? lower(x).indexOf(q) : -1; return i < 0 ? [x] : [x.slice(0, i), h('mark', x.slice(i, i + q.length)), x.slice(i + q.length)]; };
    const draw = () => {
      const q = lower(f.q.trim()), L = N.filter(n => T.has(n.book) && (!f.c || (f.c === 'not' ? n.note : n.color === f.c)) && (!q || lower([n.text, n.note, n.title, T.get(n.book).title].join(' ')).includes(q))), by = new Map(); for (const n of L) (by.get(n.book) || by.set(n.book, []).get(n.book)).push(n);
      info.textContent = q || f.c ? `${L.length} not bulundu` : `${L.length} not`; const G = [...by].sort((a, b) => Math.max(...b[1].map(n => n.at)) - Math.max(...a[1].map(n => n.at)));
      list.replaceChildren(...(G.length ? G.map(([id, M]) => {
        const b = T.get(id), all = q || f.c || f.open.has(id) || M.length <= 4; M.sort((x, y) => x.pct - y.pct); const show = all ? M : [...M].sort((x, y) => y.at - x.at).slice(0, 3).sort((x, y) => x.pct - y.pct);
        return h('section.nb', h('div.nh', cover(b), h('div', h('h2', b.title), h('small', `${M.length} not`)), ibtn('share', 'Notları paylaş', () => this.shareNotes(b))), show.map(n => h('button.nq', { type: 'button', style: { '--c': COLORS[n.color] }, onclick: () => this.openBook(b, { c: n.c, o: n.s, id: n.id }) }, h('p', hi(n.text, q)), n.note && h('em', hi(n.note, q)), h('small', [n.title, pct(n.pct)].filter(Boolean).join(', ')))), !all && h('button.btn.wide', { type: 'button', onclick: () => { f.open.add(id); draw(); } }, `${M.length - 3} not daha`));
      }) : [h('p.empty', 'Aradığın gibi bir not yok.')]));
    };
    inp.addEventListener('input', () => { f.q = inp.value; draw(); });
    const dots = h('div.nf', [['', 'Hepsi'], ...Object.entries(COLORS), ['not', 'Yazdıklarım']].map(([k, v]) => h((k && k !== 'not' ? 'button.dot' : 'button.chip') + (f.c === k ? '.on' : ''), { type: 'button', 'data-c': k, 'aria-label': k && k !== 'not' ? k + ' olanlar' : v, style: k && k !== 'not' ? { '--c': v } : null, onclick: e => { f.c = f.c === k ? '' : k; dots.querySelectorAll('button').forEach(d => d.classList.toggle('on', d.dataset.c === f.c)); draw(); } }, k && k !== 'not' ? null : v)));
    draw(); return [this.head('Notlar', info), h('div.sbox', icon('search'), inp), dots, list];
  }
  async shareNotes(b) {
    const L = (await db.notesOf(b.id)).filter(n => n.type === 'hl').sort((a, c) => a.pct - c.pct); if (!L.length) return toast('Bu kitapta notun yok');
    const text = `${b.title}${b.author ? ' (' + b.author + ')' : ''}\n\n` + L.map(n => `“${n.text}”${n.note ? '\n→ ' + n.note : ''}\n${pct(n.pct)}`).join('\n\n');
    if (navigator.share) navigator.share({ text }).catch(() => {}); else navigator.clipboard?.writeText(text).then(() => toast('Notlar kopyalandı'));
  }

  // ---- ayarlar
  async settings() {
    const ver = (await globalThis.caches?.keys().catch(() => []) || []).filter(k => k.startsWith('kitaplik-')).pop()?.slice(9, 15);
    const used = this.books.reduce((a, b) => a + (b.size || 0), 0) / 1048576;
    sheet([h('h3.mt', 'Ayarlar'), lightControls(), winterSettings(this), aiSettings(), cloudSettings(this), h('h4', 'Dosya olarak yedek'), h('p.hint', 'Her şeyi tek bir zip dosyasına koyar, istediğin yere kaydedersin. Uygulamayı ana ekrandan silersen telefondaki her şey gider.'),
      h('div.acts', h('button.btn', { type: 'button', onclick: () => this.file.click() }, 'Yedekten yükle'), h('button.btn.pri', { type: 'button', onclick: () => this.backup() }, 'Yedek al')),
      h('p.hint', `${this.books.length} kitap, ${used < 10 ? used.toFixed(1).replace('.', ',') : Math.round(used)} MB${ver ? `. Sürüm ${ver}, yenileri kendiliğinden gelir.` : ''}`)]);
  }
  async backup() {
    if (!this.books.length) return toast('Yedeklenecek kitap yok');
    try { busy('Yedek hazırlanıyor…'); const f = await makeBackup(p => busy(`Yedek hazırlanıyor ${pct(p)}`)); busy(); const s = sheet([h('h3.mt', 'Yedek hazır'), h('p.mp', `${f.name}, ${Math.max(1, Math.round(f.size / 1048576))} MB. Açılan pencereden “Dosyalara Kaydet”i seç.`), h('div.acts', h('button.btn.pri', { type: 'button', onclick: async () => { if (await shareFile(f)) s.close(); } }, 'Kaydet'))]); } catch (e) { console.error(e); busy(); toast('Yedek alınamadı'); }
  }
}
