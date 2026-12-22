// Metin konumları: bölüm içindeki karakter sırası. Yumuşak tireler sayılmaz,
// bu yüzden yazı ayarı ya da heceleme değişince notlar ve kaldığın yer kaymaz.
const SHY = /\u00ad/g;
export const plain = s => s.includes('\u00ad') ? s.replace(SHY, '') : s;

export function indexText(root) {
  const nodes = [], at = []; let total = 0;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { nodes.push(w.currentNode); at.push(total); total += plain(w.currentNode.data).length; }
  return { root, nodes, at, total };
}
const nodeFor = (ix, o) => {
  let lo = 0, hi = ix.nodes.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ix.at[m] <= o) lo = m; else hi = m - 1; }
  return lo;
};
export function locate(ix, o) {
  if (!ix.nodes.length) return null;
  const i = nodeFor(ix, Math.min(o, ix.total)), n = ix.nodes[i]; let left = o - ix.at[i], k = 0;
  while (k < n.data.length && (left > 0 || n.data[k] === '\u00ad')) { if (n.data[k] !== '\u00ad') left--; k++; }
  return { i, node: n, off: k };
}
export function makeRange(ix, s, e) {
  const a = locate(ix, s), b = locate(ix, Math.max(s, e - 1));
  if (!a || !b) return null;
  const r = document.createRange();
  r.setStart(a.node, Math.min(a.off, a.node.data.length)); r.setEnd(b.node, Math.min(b.off + 1, b.node.data.length));
  return r;
}
export function offsetOf(ix, node, off) {
  if (node.nodeType !== 3) {
    const ref = node.childNodes[off];
    const i = ix.nodes.findIndex(n => ref ? (ref === n || ref.contains(n) || ref.compareDocumentPosition(n) & 4) : (node.compareDocumentPosition(n) & 4) && !node.contains(n));
    return i < 0 ? ix.total : ix.at[i];
  }
  const i = ix.nodes.indexOf(node);
  return i < 0 ? null : ix.at[i] + plain(node.data.slice(0, off)).length;
}
const rg = document.createRange();
const rects = (n, a, b) => { rg.setStart(n, a); rg.setEnd(n, b); return rg.getClientRects(); };

// Karakterin ekrandaki yeri (boşluksa sonraki görünen karakter)
export function rectAt(ix, o) {
  const p = locate(ix, o); if (!p) return null;
  for (let i = p.i, k = p.off, n = 0; i < ix.nodes.length && n < 400; i++, k = 0)
    for (const t = ix.nodes[i]; k < t.data.length && n < 400; k++, n++) {
      const r = rects(t, k, k + 1); if (r.length) return r[r.length - 1];
    }
  return null;
}
export function lastRect(ix) {
  for (let i = ix.nodes.length - 1; i >= 0; i--) { const t = ix.nodes[i]; if (!t.data.trim()) continue; const r = rects(t, 0, t.data.length); if (r.length) return r[r.length - 1]; }
  return null;
}
// Aralığın satır satır kutuları (yalnız yazı, blok kutuları değil)
export function lineRects(ix, s, e) {
  const a = locate(ix, s), b = locate(ix, Math.max(s, e - 1)), out = []; if (!a || !b) return out;
  for (let i = a.i; i <= b.i; i++) { const t = ix.nodes[i]; out.push(...rects(t, i === a.i ? Math.min(a.off, t.data.length) : 0, i === b.i ? Math.min(b.off + 1, t.data.length) : t.data.length)); }
  return out.filter(r => r.width > .5);
}
// test(rect) metin boyunca false→true döner; true olan ilk karakteri bulur
export function firstWhere(ix, test) {
  const last = i => { for (; i >= 0; i--) { const n = ix.nodes[i], r = n.data.length ? rects(n, 0, n.data.length) : []; if (r.length) return r[r.length - 1]; } return null; };
  let lo = 0, hi = ix.nodes.length;
  while (lo < hi) { const m = (lo + hi) >> 1, r = last(m); if (r && test(r)) hi = m; else lo = m + 1; }
  if (lo >= ix.nodes.length) return ix.total;
  const n = ix.nodes[lo]; let a = 0, b = n.data.length - 1;
  while (a < b) {
    const m = (a + b) >> 1; let k = m, r = [];
    while (k <= b && !(r = rects(n, k, k + 1)).length) k++;
    if (!r.length || test(r[r.length - 1])) b = m; else a = Math.min(b, Math.max(m, k) + 1);
  }
  return ix.at[lo] + plain(n.data.slice(0, a)).length;
}

// ---- Türkçe heceleme: her hecede bir ünlü vardır, ünlüden önceki ünsüz o heceye geçer.
const V = /[aeıioöuüâîûAEIİOÖUÜÂÎÛ]/;
export function syllables(w) {
  const cut = []; let seen = false;
  for (let i = 0; i < w.length; i++) if (V.test(w[i])) {
    if (seen) { const c = V.test(w[i - 1]) ? i : i - 1; if (c >= 2 && w.length - c >= 2) cut.push(c); }
    seen = true;
  }
  return cut;
}
export function hyphenate(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
  while (w.nextNode()) if (!w.currentNode.parentElement?.closest('h1,h2,h3,h4,h5,h6,pre,code,a,sup')) list.push(w.currentNode);
  for (const n of list) {
    const t = n.data.replace(/[a-zA-ZçğıöşüâîûÇĞİÖŞÜÂÎÛ]{6,}/g, s => {
      const c = syllables(s); let r = '', p = 0;
      for (const i of c) { r += s.slice(p, i) + '\u00ad'; p = i; }
      return r + s.slice(p);
    });
    if (t !== n.data) n.data = t;
  }
}
export const isTurkish = s => { const t = s.slice(0, 60000); return t.length > 40 && (t.match(/[ğışĞİŞ]/g) || []).length / t.length > 0.008; };
// Yalnız gösterim için: bitişik paragrafların arasına boşluk
export const tidy = s => plain(s).replace(/([.!?…:”"»])(?=[\p{Lu}“—])/gu, '$1 ').replace(/\s+/g, ' ');
export const lower = s => s.toLocaleLowerCase('tr');
