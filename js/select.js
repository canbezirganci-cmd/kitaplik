// Seçim: basılı tutulan kelime bir anda seçilir, parmak kaydıkça kelime kelime uzar.
// Bıraktıktan sonra uçlardaki tutamaçlar harf harf ayarlar.
import { h, clamp } from './util.js';
import { plain, tidy, lineRects } from './text.js';

const W = /[\p{L}\p{N}]/u, J = /['’‘-]/, BLOCK = 'p,h1,h2,h3,h4,h5,h6,li,div,td,th,blockquote,figcaption,dd,dt,pre';
function textOf(ix) { // bölüm metni + paragraf sınırları
  if (ix.text == null) {
    ix.brk = new Set(); let last = null; const out = [];
    ix.nodes.forEach((n, i) => { const b = n.parentElement?.closest(BLOCK); if (last && b !== last) ix.brk.add(ix.at[i]); last = b; out.push(plain(n.data)); }); ix.text = out.join('');
  }
  return ix.text;
}
export function wordAt(ix, o) {
  const t = textOf(ix), ok = i => i >= 0 && i < t.length && W.test(t[i]);
  if (!ok(o)) { let f = -1; for (const d of [1, -1, 2, -2, 3, -3]) { const [lo, hi] = d > 0 ? [o + 1, o + d] : [o + d + 1, o]; let cross = false; for (let i = lo; i <= hi; i++) if (ix.brk.has(i)) cross = true; if (!cross && ok(o + d)) { f = o + d; break; } } if (f < 0) return null; o = f; }
  let a = o, b = o + 1;
  while (a > 0 && !ix.brk.has(a) && (ok(a - 1) || (J.test(t[a - 1]) && !ix.brk.has(a - 1) && ok(a - 2)))) a--;
  while (b < t.length && !ix.brk.has(b) && (ok(b) || (J.test(t[b]) && !ix.brk.has(b + 1) && ok(b + 1)))) b++;
  return { s: a, e: b };
}
export function textBetween(ix, s, e) {
  const t = textOf(ix); let out = '', p = s; for (const b of [...ix.brk].filter(b => b > s && b < e).sort((x, y) => x - y)) { out += t.slice(p, b) + ' '; p = b; } return tidy(out + t.slice(p, e)).trim();
}
// Bir seçimi kelime sınırlarına oturt; cümle sonundaysa noktalamayı da al
export function snap(ix, s, e) {
  const a = wordAt(ix, s), b = wordAt(ix, Math.max(s, e - 1)); if (!a || !b) return { s, e };
  s = Math.min(a.s, b.s); e = Math.max(a.e, b.e); const t = textOf(ix);
  if (/\s/.test(t.slice(s, e))) { while (e < t.length && !ix.brk.has(e) && /[.!?…”"»)]/.test(t[e])) e++; while (s > 0 && !ix.brk.has(s) && /[“"«(]/.test(t[s - 1])) s--; }
  return { s, e };
}

export class Picker {
  constructor(R) { this.R = R; this.loupe = h('div.loupe.glass', { 'aria-hidden': 'true' }); R.root.append(this.loupe); }
  leaves() { const v = this.R.view; return v?.L ? [v.cur] : this.R.leaves(); }
  // Ekranda görünen satır kutuları
  boxes() {
    const S = this.R.stage.getBoundingClientRect(), out = [], r = document.createRange();
    for (const l of this.leaves()) { if (!l.ix) continue; l.ix.nodes.forEach((n, i) => { if (!n.data.trim()) return; r.selectNodeContents(n); for (const q of r.getClientRects()) if (q.width > .5 && q.right > S.left + 1 && q.left < S.right - 1 && q.bottom > S.top && q.top < S.bottom) out.push({ l, i, q }); }); }
    return out;
  }
  hit(x, y, B = this.boxes()) {
    let best = null, bc = 1e9; for (const b of B) { const dy = Math.max(b.q.top - y, 0, y - b.q.bottom), dx = Math.max(b.q.left - x, 0, x - b.q.right), c = dy * 4 + dx; if (c < bc) { bc = c; best = { ...b, dx, dy }; } }
    if (!best) return null; const { l, i, q } = best, n = l.ix.nodes[i], cy = (q.top + q.bottom) / 2, S = this.R.stage.getBoundingClientRect(), r = document.createRange();
    const before = k => { // k. karakter noktadan önce mi (görünmeyenlerde sonrakine bakılır)
      for (; k < n.data.length; k++) { r.setStart(n, k); r.setEnd(n, k + 1); const L = r.getClientRects(); if (!L.length) continue; const c = L[L.length - 1], m = (c.left + c.right) / 2; if (m < S.left) return true; if (m > S.right) return false; return c.bottom < cy || (c.top < cy && c.right <= x); }
      return false;
    };
    let lo = 0, hi = n.data.length; while (lo < hi) { const m = (lo + hi) >> 1; if (before(m)) lo = m + 1; else hi = m; }
    return { l, dx: best.dx, dy: best.dy, o: l.ix.at[i] + Math.min(plain(n.data.slice(0, lo)).length, Math.max(0, plain(n.data).length - 1)) };
  }
  // Noktaya en yakın harf arası (tutamaç için)
  caret(x, y) {
    const p = this.hit(x, y, this.B.filter(b => b.l === this.l)); if (!p) return null; const r = lineRects(this.l.ix, p.o, p.o + 1)[0]; return p.o + (r && x > (r.left + r.right) / 2 ? 1 : 0);
  }
  begin(x, y) {
    this.end = null;
    this.B = this.boxes(); const p = this.hit(x, y, this.B); if (!p || p.dy > 9 || p.dx > 14) return false; const w = wordAt(p.l.ix, p.o); if (!w) return false;
    this.l = p.l; this.anchor = w; this.set(w.s, w.e); this.show(x, y, w); return true;
  }
  move(x, y) {
    if (this.end) { // tutamaç: harf harf, öbür uç sabit
      const o = this.caret(x - this.lx, y - this.lift); if (o == null) return; const q = this.R.sel, s = this.end === 'a' ? Math.min(o, q.e - 1) : q.s, e = this.end === 'b' ? Math.max(o, q.s + 1) : q.e;
      if (s !== q.s || e !== q.e) this.set(s, e); const t = textBetween(this.l.ix, s, e); return this.bubble(x, y, t.length < 18 ? t : this.end === 'a' ? t.slice(0, 15) + '…' : '…' + t.slice(-15));
    }
    const p = this.hit(x, y, this.B.filter(b => b.l === this.l)), w = p && wordAt(this.l.ix, p.o); if (!w) return;
    const a = this.anchor, s = Math.min(a.s, w.s), e = Math.max(a.e, w.e); if (s !== this.s0 || e !== this.e0) { this.s0 = s; this.e0 = e; const q = e > a.e || s < a.s ? snap(this.l.ix, s, e) : { s, e }; this.set(q.s, q.e); } this.show(x, y, w);
  }
  set(s, e) { this.R.sel = { c: this.l.c, s, e, text: '', own: true }; this.paint(); }
  done() {
    this.loupe.classList.remove('on'); this.s0 = this.e0 = -1; const x = this.R.sel; if (this.end && x) { const t = textOf(this.l.ix); let { s, e } = x; while (e - s > 1 && /\s/.test(t[e - 1])) e--; while (e - s > 1 && /\s/.test(t[s])) s++; if (s !== x.s || e !== x.e) this.set(s, e); } this.end = null; const z = this.R.sel;
    if (z) { z.text = textBetween(this.l.ix, z.s, z.e); this.R.selbar.classList.add('on'); }
  }
  // Uçlardaki tutamaçlar
  grip(x, y) {
    const s = this.R.sel; if (!s?.own || !this.l) return false; const near = q => { const r = q?.getBoundingClientRect(); return r && Math.abs(x - (r.left + r.width / 2)) < 24 && y > r.top - 22 && y < r.bottom + 22 ? Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) : 1e9; }, [a, b] = ['.a', '.b'].map(k => near(this.l.sk?.querySelector('.hs' + k)));
    if (Math.min(a, b) > 1e8) return false; this.B = this.boxes(); this.end = a < b ? 'a' : 'b'; this.R.selbar.classList.remove('on');
    const r = this.l.sk.querySelector('.hs.' + this.end).getBoundingClientRect(); this.lx = x - (r.left + r.width / 2); this.lift = y - (r.top + r.height / 2); return true;
  }
  show(x, y, w) { this.bubble(x, y, textOf(this.l.ix).slice(w.s, w.e)); }
  bubble(x, y, t) {
    const L = this.loupe, W = this.R.stage.clientWidth; L.textContent = t; const hw = L.offsetWidth / 2 + 10; L.style.left = clamp(x, hw, W - hw) + 'px'; L.style.top = (y > 130 ? y - 92 : y + 54) + 'px'; L.classList.add('on');
  }
  paint() {
    for (const l of this.R.leaves()) l.sk?.replaceChildren(); const s = this.R.sel, l = this.l; if (!s?.own || !l?.sk || l.c !== s.c) return;
    const o = l.sk.getBoundingClientRect(), k = l.flow.getBoundingClientRect().width / l.flow.offsetWidth || 1, R = lineRects(l.ix, s.s, s.e), px = v => v / k + 'px';
    const at = (r, cls, x, w) => h('i' + cls, { style: { left: px(x - o.left), top: px(r.top - o.top), width: w == null ? '' : px(w), height: px(r.height) } }); if (!R.length) return; const z = R[R.length - 1];
    l.sk.replaceChildren(...R.map(r => at(r, '.sl', r.left, r.width)), at(R[0], '.hs.a', R[0].left), at(z, '.hs.b', z.right));
  }
  clear() { this.loupe.classList.remove('on'); for (const l of this.R.leaves()) l.sk?.replaceChildren(); }
}
