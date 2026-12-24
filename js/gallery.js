// Kitaptaki resimlerin ızgarası (okuyucudaki Resimler sekmesi ve kapak seçici ortak kullanır).
import { h } from './util.js';
export async function pictureGrid(box, doc, { alive, label, pick }) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); e.target.load(); } }), { root: box, rootMargin: '300px' }); let n = 0;
  for await (const p of doc.pictures()) {
    if (!alive()) return io.disconnect(); const im = h('img', { alt: p.cap || 'Resim' }), b = h('button', { type: 'button', onclick: () => pick(p, im) }, h('span.pi', { style: { 'aspect-ratio': `${p.w} / ${Math.min(p.h, p.w * 1.5)}` } }, im), label && h('small', label(p)));
    b.load = () => p.small().then(u => { if (u) { im.src = u; im.classList.add('ok'); } }); if (!n++) box.replaceChildren(h('div.pics')); box.firstChild.append(b); io.observe(b); if (n % 12 === 0) await new Promise(r => setTimeout(r));
  }
  if (!n && alive()) box.replaceChildren(h('p.empty', 'Bu kitapta resim bulunamadı.'));
}
