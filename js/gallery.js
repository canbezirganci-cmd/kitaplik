// Kitaptaki resimlerin ızgarası (okuyucudaki Resimler sekmesi ve kapak seçici ortak kullanır).
import { h, icon } from './util.js';
import { lower } from './text.js';

// İki sütun elle dağıtılır: sıra soldan sağa okunur, sütunlar aynı hizadan başlar.
export async function pictureGrid(box, source, { alive, label, where, pick, star, tools }) {
  const cards = [], cols = [h('div'), h('div')], grid = h('div.pics', cols), none = h('p.empty'); let H = [0, 0], f = { q: '', fav: false }, bar = null;
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); e.target.load(); } }), { root: box, rootMargin: '300px' });
  const ok = c => (!f.fav || star?.has(c.p)) && (!f.q || c.key.includes(f.q)), place = c => { const j = H[0] <= H[1] ? 0 : 1; cols[j].append(c.b); H[j] += c.size; };
  const draw = () => { cols.forEach(c => c.replaceChildren()); H = [0, 0]; const L = cards.filter(ok); L.forEach(place); none.hidden = L.length > 0; none.textContent = f.fav && !f.q ? 'Favori resmin yok. Bir resmi açıp yıldıza dokun.' : 'Aradığın gibi bir resim yok.'; };
  if (tools) {
    const inp = h('input', { id: 'resim-ara', type: 'search', placeholder: 'Resimlerde ara', autocomplete: 'off', 'aria-label': 'Resimlerde ara' }), fav = h('button.chip.favb', { type: 'button', 'aria-pressed': 'false', 'aria-label': 'Favoriler', onclick: () => { f.fav = !f.fav; fav.classList.toggle('on', f.fav); fav.setAttribute('aria-pressed', f.fav); draw(); } }, icon('star'));
    inp.addEventListener('input', () => { f.q = lower(inp.value.trim()); draw(); }); bar = h('div.pbar', h('div.sbox', icon('search'), inp), fav);
  }
  for await (const p of source) {
    if (!alive()) return io.disconnect(); const im = h('img', { alt: p.cap || 'Resim' }), sb = star && h('i.pst', icon('star')), t = label?.(p), w = where?.(p), ratio = Math.min(p.h / p.w, 1.5);
    const b = h('button', { type: 'button', onclick: () => pick(p, im, cards.filter(ok).map(c => c.p)) }, h('span.pi', { style: { 'aspect-ratio': `1 / ${ratio}` } }, im), sb, t && h('small', t), w && h('small.pw', w)), c = { p, b, im, key: lower([p.cap, t].filter(Boolean).join(' ')), size: ratio * 150 + (t ? Math.min(3, Math.ceil(t.length / 19)) * 18 : 0) + (w ? 18 : 0) + 20 };
    b.load = () => p.small().then(u => { if (u) { im.src = u; im.classList.add('ok'); } }).catch(() => {}); b.classList.toggle('fav', !!star?.has(p));
    if (!cards.length) { none.hidden = true; box.replaceChildren(...[bar, grid, none].filter(Boolean)); } cards.push(c); if (ok(c)) place(c); io.observe(b); if (cards.length % 12 === 0) await new Promise(r => setTimeout(r));
  }
  if (!cards.length && alive()) box.replaceChildren(h('p.empty', 'Bu kitapta resim bulunamadı.'));
  return { find: p => cards.find(c => c.p.id === p.id && c.b.isConnected)?.im, refresh: () => { cards.forEach(c => c.b.classList.toggle('fav', !!star?.has(c.p))); if (f.fav) draw(); } };
}
