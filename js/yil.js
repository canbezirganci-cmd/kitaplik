// Okuma yılı: yıllık kitap hedefi, aylara göre okuma ve paylaşılabilen yıl özeti. Ayrı veri tutmaz, bitiş tarihleri ile günlük sürelerden hesaplar.
import { h, icon, sheet, toast, busy, dur } from './util.js';
import { S } from './settings.js';
import { cam } from './liquid.js';
import { slider } from './panel.js';
import { shareFile } from './backup.js';
import { yearImage } from './covers.js';
import { cover } from './library.js';

const yr = t => new Date(t).getFullYear(), AY = i => new Date(2027, i, 1).toLocaleDateString('tr', { month: 'long' });
function data(lib, Y) {
  const done = lib.books.filter(b => b.done && yr(b.done) === Y).sort((a, b) => a.done - b.done), M = Array(12).fill(0); let days = 0;
  for (const [k, v] of Object.entries(lib.stats || {})) if (k.startsWith(Y + '-') && v > 0) { M[+k.slice(5, 7) - 1] += v / 6e4; days++; }
  const min = M.reduce((a, v) => a + v, 0), best = min >= 1 ? M.indexOf(Math.max(...M)) : -1;
  const top = lib.books.filter(b => b.time > 6e5 && yr(b.first || b.added) <= Y && yr(b.done || b.read || b.opened || b.added) >= Y).sort((a, b) => b.time - a.time)[0];
  return { Y, done, M, days, min, best, top };
}
const any = d => d.done.length > 0 || d.min >= 10;
const ready = Y => { const d = new Date(); return Y < d.getFullYear() || (d.getMonth() === 11 && d.getDate() >= 20); }; // özet kartı yıl biterken açılır
export function pace(n, goal, now = new Date()) {
  const a = new Date(now.getFullYear(), 0, 1), z = new Date(now.getFullYear() + 1, 0, 1), left = goal - n, f = n - goal * (now - a) / (z - a), mo = (z - now) / (z - a) * 12, r = left / mo;
  if (left <= 0) return left ? `Hedefini ${-left} kitap geçtin` : 'Hedefini tutturdun';
  const need = mo < 1 ? `Yıl bitmeden ${left} kitap kaldı` : r < .7 ? `${Math.max(2, Math.floor(1 / r))} ayda bir kitap yeter` : `Ayda ${Math.ceil(r - .15)} kitap yeter`;
  return (f >= 1 ? `${Math.floor(f)} kitap öndesin` : f <= -1 ? `${Math.floor(-f)} kitap geridesin` : n ? 'Tam yolundasın' : 'İlk kitabın seni bekliyor') + '. ' + need;
}
function shelf(L, goal) { // en çok 12 yer: bitenlerin kapakları, kalanı boş
  const n = L.length, more = n > 12 ? n - 11 : 0, K = more ? L.slice(-11) : L, E = Math.max(0, Math.min(12, goal) - n);
  return h('div.ykap', more ? h('i.art', '+' + more) : null, K.map(b => cover(b)), Array.from({ length: E }, () => h('i')));
}
export function yearCard(lib) {
  const d = data(lib, yr(Date.now())), n = d.done.length;
  return h('button.card.sivi.yilk', { type: 'button', 'aria-label': `${d.Y} okuma yılın, ${S.yil} kitaptan ${n} tanesi bitti`, onclick: () => open(lib, d.Y) }, h('div', h('b', `${d.Y} okuma yılın`), h('span', h('strong', String(n)), ' / ' + S.yil)), shelf(d.done, S.yil), h('p', pace(n, S.yil)), cam());
}
// Ocak boyunca geçen yılın özeti ana sayfada
export function lastYear(lib) {
  const now = new Date(), d = data(lib, now.getFullYear() - 1); if (now.getMonth() || !any(d)) return null;
  return h('button.birak.sivi.gecen', { type: 'button', onclick: () => open(lib, d.Y) }, h('span', h('b', `${d.Y} özetin hazır`), h('small', [d.done.length && d.done.length + ' kitap', d.min >= 1 && dur(d.min)].filter(Boolean).join(', '))), icon('next'), cam());
}
function open(lib, Y) {
  const d = data(lib, Y), cur = Y === yr(Date.now()), max = Math.max(1, ...d.M), note = h('p.mp'), box = h('div'), prev = cur && data(lib, Y - 1);
  const draw = () => { note.textContent = cur ? pace(d.done.length, S.yil) + '.' : d.done.length ? 'Bitirdiklerin ve okuduğun aylar.' : 'O yıl okuduğun aylar.'; box.replaceChildren(d.done.length || cur ? shelf(d.done, cur ? S.yil : 0) : ''); };
  draw();
  const s = sheet([h('h3.mt', `${Y} okuma yılın`), note, box,
    h('div.home-stats.yst', h('div', h('b', String(d.done.length)), h('span', 'Kitap')), h('div', h('b', dur(d.min)), h('span', 'Okuma')), h('div', h('b', String(d.days)), h('span', 'Gün'))),
    h('div.aylar', d.M.map((m, i) => h('div', { 'aria-label': `${AY(i)}: ${dur(m)}` }, h('i' + (i === d.best ? '.ok' : ''), { style: { height: Math.max(3, m / max * 64) + 'px' } }), h('small', AY(i)[0])))),
    d.best >= 0 && h('p.ysat', 'En çok okuduğun ay ', h('b', AY(d.best))), d.top && h('p.ysat', 'En çok vakit geçirdiğin kitap ', h('b', d.top.title)),
    cur && slider('yil-hedef', 'Yıl hedefi', null, S.yil, { min: 1, max: 60, step: 1, fmt: v => v + ' kitap', input: v => { S.yil = v; draw(); } }),
    ready(Y) ? any(d) && h('div.acts', h('button.btn.pri', { type: 'button', onclick: () => { s.close(); share(d); } }, 'Özet kartını aç')) : h('p.hint', 'Paylaşabileceğin özet kartı 20 Aralık’ta açılır.'),
    prev && any(prev) && h('button.btn.wide', { type: 'button', onclick: () => { s.close(); open(lib, Y - 1); } }, `${Y - 1} özetine bak`)].filter(Boolean), { onclose: () => { if (cur) lib.draw(true); } });
}
async function share(d) {
  busy('Kart hazırlanıyor…'); let blob; try { blob = await yearImage({ year: d.Y, books: d.done.map(b => ({ title: b.title, cover: b.cover })), stats: [[String(d.done.length), 'kitap'], [dur(d.min), 'okuma'], [String(d.days), 'gün']], best: d.best >= 0 ? AY(d.best) : '', top: d.top?.title }); } catch (e) { console.error(e); toast('Kart hazırlanamadı'); return; } finally { busy(); }
  const url = URL.createObjectURL(blob); sheet([h('h3.mt', `${d.Y} özetin`), h('img.fcard', { alt: `${d.Y} okuma özeti`, src: url }), h('div.acts', h('button.btn.pri', { type: 'button', onclick: () => shareFile(new File([blob], `okuma-yilim-${d.Y}.png`, { type: 'image/png' })) }, 'Paylaş'))], { cls: 'fin', onclose: () => URL.revokeObjectURL(url) });
}
