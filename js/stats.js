import { h, dur, today, clamp } from './util.js';
import { S } from './settings.js';
import { liquidSeg } from './liquid.js';

const fmt = m => m < 1 ? '0 dk' : dur(m);
const card = (value, label) => h('div.stat-card.glass', h('b', value), h('span', label));

function streak(stats) {
  let n = 0;
  const d = new Date();
  if (!stats[today(d)]) d.setDate(d.getDate() - 1);
  while (stats[today(d)] > 0) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function general(lib) {
  const stats = lib.stats || {}, books = lib.books || [];
  const total = Object.values(stats).reduce((a, v) => a + (v || 0), 0) / 60000;
  const done = books.filter(b => b.done).length, todayMin = lib.mins();
  return h('div.stats-grid',
    card(fmt(total), 'Toplam okuma'),
    card(String(done), 'Bitirilen kitap'),
    card(String(streak(stats)), 'Günlük seri'),
    h('div.stat-card.goal.glass',
      h('div', h('b', `${Math.round(todayMin)} / ${S.goal} dk`), h('span', 'Bugünkü hedef')),
      h('div.bar', h('i', { style: { width: `${clamp(todayMin / S.goal * 100, 0, 100)}%` } }))
    )
  );
}

function weekView(lib) {
  const stats = lib.stats || {}, D = [...Array(7)].map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - 6 + i);
    return { n: d.toLocaleDateString('tr', { weekday: 'short' }), m: (stats[today(d)] || 0) / 60000 };
  });
  const max = Math.max(S.goal, ...D.map(x => x.m), 1), sum = D.reduce((a, x) => a + x.m, 0);
  return h('section.stats-section',
    h('h2.st', 'Bu hafta'),
    h('div.card.week.glass', D.map(x => h('div',
      h('span', x.m >= 1 ? String(Math.round(x.m)) : ''),
      h('i' + (x.m >= S.goal ? '.ok' : ''), { style: { height: Math.max(3, x.m / max * 84) + 'px' } }),
      h('small', x.n)
    ))),
    h('p.stats-note', `${fmt(sum)} · günlük ortalama ${fmt(sum / 7)}`)
  );
}

function heatmap(lib) {
  const stats = lib.stats || {}, D = [...Array(30)].map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - 29 + i);
    return { d, m: (stats[today(d)] || 0) / 60000 };
  });
  const sum = D.reduce((a, x) => a + x.m, 0);
  return h('section.stats-section',
    h('h2.st', 'Son 30 gün'),
    h('div.heatmap.glass', D.map(x => h('i' + (x.m >= S.goal ? '.ok' : x.m > 0 ? '.some' : ''), { 'aria-label': `${today(x.d)}: ${fmt(x.m)}` }))),
    h('p.stats-note', `${fmt(sum)} bu dönemde`)
  );
}

function booksView(lib, cover) {
  const L = [...(lib.books || [])].sort((a, b) => (b.time || 0) - (a.time || 0));
  if (!L.length) return h('p.empty', 'Henüz kitap yok.');
  return h('div.stats-books', L.map(b => {
    const p = Math.round((b.pct || 0) * 100);
    return h('button.stats-book', { type: 'button', onclick: () => lib.openBook(b) },
      cover(b),
      h('div.stats-book-info',
        h('b', b.title),
        h('small', `${fmt((b.time || 0) / 60000)} · ${p}%`),
        h('div.bar', h('i', { style: { width: `${p}%` } }))
      ),
      b.done && h('span.stats-done', 'Bitti')
    );
  }));
}

export function statisticsView(lib, cover) {
  const cur = lib.statsTab || 'genel'; lib.statsTab = cur;
  const nav = liquidSeg([['genel', 'Genel'], ['grafik', 'Grafik'], ['kitaplar', 'Kitaplar']], cur, k => {
    lib.statsTab = k;
    lib.draw().then(() => {
      if (!matchMedia('(prefers-reduced-motion:reduce)').matches) lib.view.animate?.(
        [{ opacity: 0, transform: 'translateY(12px) scale(.99)' }, { opacity: 1, transform: 'none' }],
        { duration: 360, easing: 'cubic-bezier(.22,1,.36,1)' }
      );
    });
  });
  nav.classList.add('glass');
  const content = cur === 'grafik' ? [weekView(lib), heatmap(lib)] : cur === 'kitaplar' ? booksView(lib, cover) : general(lib);
  return [lib.head('İstatistikler'), h('div.stats-nav', nav), content];
}
