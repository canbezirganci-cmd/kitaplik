// Asistana gönderilecek kitap parçaları: okunan bölüm + soruyla ilgili eski yerler.
// Her parçanın numarası vardır; cevaptaki [#12] işareti o yere götürür.
import { lower, tidy } from './text.js';
import { stem } from './terms.js';

const SIZE = 600, STOP = new Set('acaba ancak aslında bana bazı belki beni benim bile bunu bunun burada bütün çünkü daha değil demek diye dolayı eğer fakat gibi göre hangi hatta hepsi için içinde kadar kendi kitap kitapta kitabın kısaca lütfen madem misin mısın nasıl neden nedir nerede niçin niye olan olarak oldu olduğu olur onun önce özetle sadece sonra şekilde şimdi şunu tane tekrar üzerine vardı yani yapar yapan zaman anlat açıkla örnek bölüm bölümü bölümde söyle bana'.split(' '));

export class BookContext {
  constructor(R) { this.R = R; this.book = R.book; this.mode = R.book.mode; this.B = []; this.by = new Map(); }
  get page() { return this.R.isPage(); }
  count() { return this.page ? this.R.pages.n : this.R.doc.n; }
  limit(all) { const a = this.R.at || {}; return all ? { c: this.count() - 1, o: 1e9 } : this.page ? { c: a.pg ?? 0, o: 1e9 } : { c: a.c ?? 0, o: Math.max(a.e || 0, a.o || 0) }; }
  // Bölüm metnini cümle sonlarından ~600 harflik numaralı parçalara ayır
  async unit(c) {
    if (this.by.has(c)) return this.by.get(c); const t = await this.R.textOf(c), out = []; let p = 0;
    while (p < t.length) { let e = Math.min(t.length, p + SIZE); if (e < t.length) { const m = /[.!?…]["”»’)]*(?=\s|\p{Lu}|“|—)/gu; m.lastIndex = p + SIZE * .6; const q = m.exec(t); if (q && q.index < p + SIZE * 1.5) e = q.index + q[0].length; } const x = tidy(t.slice(p, e)).replace(/(\p{Ll}{2})(\p{Lu}\p{Ll})/gu, '$1 $2').trim(); if (x.length > 2) out.push({ c, o: p, e, x, id: c * 1000 + out.length + 1 }); p = e; }
    this.by.set(c, out); return out;
  }
  async upto(lim, onP) { const out = []; for (let c = 0; c <= lim.c; c++) { for (const b of await this.unit(c)) if (c < lim.c || b.o < lim.o) out.push(b.c === lim.c && b.e > lim.o ? { ...b, x: tidy((await this.R.textOf(c)).slice(b.o, lim.o)).trim() } : b); if (c % 12 === 11) { onP?.(c / lim.c); await new Promise(r => setTimeout(r)); } } return out; }
  // İçindekiler'e göre bulunulan bölüm
  range() {
    const R = this.R, toc = R.toc(), i = R.chapAt(R.at), P = t => t.pg != null ? { c: t.pg, o: 0 } : { c: t.c, o: t.o }, le = (a, b) => a.c < b.c || (a.c === b.c && a.o <= b.o);
    if (i < 0) return { from: { c: Math.max(0, (this.page ? R.at.pg : R.at.c) - (this.page ? 12 : 0)), o: 0 }, to: { c: this.count(), o: 0 }, title: '' }; const a = P(toc[i]), n = toc.slice(i + 1).find(t => !le(P(t), a)); return { from: a, to: n ? P(n) : { c: this.count(), o: 0 }, title: toc[i].t };
  }
  static fmt(L) { return L.map(b => `[#${b.id}] ${b.x}`).join('\n'); }
  find(id) { const c = Math.floor(id / 1000), b = this.by.get(c)?.find(x => x.id === id); return b ? (this.page ? { pg: b.c } : { c: b.c, o: b.o }) : null; }
  // Soruyla en ilgili eski parçalar
  rank(L, q, n) {
    const W = [...new Set((lower(q).match(/\p{L}{3,}/gu) || []).filter(w => !STOP.has(w)).map(stem))].filter(w => w.length > 2); if (!W.length) return []; const low = L.map(b => lower(b.x)), S = L.map(() => 0);
    for (const w of W) { const re = new RegExp(`(?<!\\p{L})${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gu'), hits = low.map(x => (x.match(re) || []).length), df = hits.filter(Boolean).length; if (!df) continue; const idf = Math.log(1 + L.length / df); hits.forEach((h, i) => { if (h) S[i] += idf * (1 + Math.log(h)); }); }
    return S.map((s, i) => [s, i]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n).map(x => L[x[1]]).sort((a, b) => a.id - b.id);
  }
  async build(question, { all, whole, near, cap = 60000, onP }) {
    const lim = this.limit(all), r = this.range(), L = await this.upto(lim, onP), le = (a, b) => a.c < b.c || (a.c === b.c && a.o <= b.o); let ch = L.filter(b => le(r.from, b) && !le(r.to, b)); if (all && !whole) ch = ch.filter(b => b.c <= r.to.c);
    if (whole) return { title: r.title, text: BookContext.fmt(L), chars: L.reduce((a, b) => a + b.x.length, 0), whole: true };
    if (near) { const k = L.findIndex(b => b.c === near.c && b.e > near.o); ch = k < 0 ? ch : L.slice(Math.max(0, k - 4), k + 4); }
    let n = 0, i = ch.length; while (i > 0 && n < cap) n += ch[--i].x.length; ch = ch.slice(i); const have = new Set(ch.map(b => b.id)), old = this.rank(L.filter(b => !have.has(b.id)), question, 9);
    return { title: r.title, text: BookContext.fmt(ch), old: BookContext.fmt(old), chars: n + old.reduce((a, b) => a + b.x.length, 0) };
  }
}
