// Okuma haritası: kitabın neresinde ne kadar vakit geçirdiğin, altı çizililer ve son seanslar.
// Isı verisi kitap kaydının içinde durur (hm: 100 kutu, se: son seanslar), böylece yedeğe de girer.
import { h, sheet, clamp, pct, dur } from './util.js';
import * as db from './db.js';
import { COLORS } from './reader.js';

const BINS = 100;

// Okuyucu her sayfa çevirdiğinde geçen süreyi, o sayfaya denk gelen kutulara yayar.
export function recordTime(b, ms, from, to) {
  if (!b || !(ms >= 1000)) return;
  let H = b.hm;
  if (!H || H.length !== BINS) H = b.hm = Array.from({ length: BINS }, (_, i) => (H ? H[Math.floor(i * H.length / BINS)] || 0 : 0));
  const f = clamp(from ?? to ?? 0, 0, 1), t = clamp(to ?? from ?? 0, 0, 1);
  const hi = clamp(Math.floor(Math.max(f, t) * BINS), 0, BINS - 1);
  const lo = Math.max(hi - 2, clamp(Math.floor(Math.min(f, t) * BINS), 0, BINS - 1));
  const share = ms / (hi - lo + 1);
  for (let i = lo; i <= hi; i++) H[i] = Math.min(36e5, Math.round((H[i] || 0) + share));
  // Beş dakikadan kısa aralıklarla çevrilen sayfalar tek seans sayılır
  const S = b.se ||= [], now = Date.now(), last = S[S.length - 1];
  if (last && now - last.a < 3e5) { last.m += ms; last.t = t; last.a = now; }
  else S.push({ a: now, m: Math.round(ms), f, t });
  if (S.length > 30) S.splice(0, S.length - 30);
}

function locAt(b, p, ch, cum, total) {
  const pages = b.info?.pages || 1;
  if (b.type === 'pdf' && b.mode !== 'text') return { pg: clamp(Math.round(clamp(p, 0, 1) * pages) - 1, 0, pages - 1) };
  if (!ch?.length) return { c: 0, o: 0 };
  const x = clamp(p, 0, 1) * total;
  let c = 0; while (c + 1 < ch.length && cum[c + 1] <= x) c++;
  return { c, o: clamp(Math.floor(x - cum[c]), 0, Math.max(0, (ch[c].len || 1) - 1)) };
}

// Bölüm listesi: EPUB içindekiler, PDF metin modunda çıkarılan başlıklar, sayfa modunda sayfa blokları.
async function chapters(b) {
  const pages = b.info?.pages || 1;
  if (b.type === 'pdf' && b.mode !== 'text') {
    const step = Math.max(10, Math.ceil(pages / 24));
    const list = Array.from({ length: Math.ceil(pages / step) }, (_, i) => {
      const a = i * step / pages, z = Math.min(pages, (i + 1) * step) / pages;
      return { t: `Sayfa ${i * step + 1}–${Math.min(pages, (i + 1) * step)}`, a, z, loc: { pg: i * step } };
    });
    return { list, loc: p => locAt(b, p) };
  }
  let ch = b.type === 'epub' ? b.info?.ch : null, toc = b.type === 'epub' ? b.info?.toc : null;
  if (b.type === 'pdf') {
    const t = await db.get('texts', b.id).catch(() => null);
    if (t?.ch?.length) { ch = t.ch; toc = t.toc || []; }
  }
  const cum = []; let total = 0;
  for (const c of ch || []) { cum.push(total); total += c.len || 0; } total ||= 1;
  const pts = [];
  for (const x of toc || []) {
    if (x.c == null || !ch?.length) continue;
    const a = clamp((cum[Math.min(x.c, cum.length - 1)] + (x.o || 0)) / total, 0, .999);
    if (pts.length && a <= pts[pts.length - 1].a + .0005) continue;
    pts.push({ t: x.t, a, c: x.c, o: x.o || 0 });
  }
  const loc = p => locAt(b, p, ch, cum, total);
  if (pts.length >= 2) return { list: pts.map((p, i) => ({ ...p, z: i + 1 < pts.length ? pts[i + 1].a : 1, loc: { c: p.c, o: p.o } })), loc };
  const k = Math.min(10, Math.max(1, ch?.length || 6));
  return { list: Array.from({ length: k }, (_, i) => ({
    t: i === 0 && pts[0] ? pts[0].t : ch?.length ? `Bölüm ${i + 1}` : `${i + 1}. kısım`,
    a: i / k, z: (i + 1) / k, loc: loc(i / k + 1e-6),
  })), loc };
}

export async function openMap(lib, b, jump) {
  const [notes, { list, loc }] = await Promise.all([db.notesOf(b.id), chapters(b)]);
  const H = b.hm || [], S = [...(b.se || [])].reverse();
  const mins = H.reduce((a, v) => a + (v || 0), 0) / 6e4 || (b.time || 0) / 6e4;
  const max = Math.max(1, ...H), cur = clamp(b.pct || 0, 0, 1);
  const HL = notes.filter(n => n.type === 'hl'), BM = notes.filter(n => n.type === 'bm');
  const go = l => { if (jump) jump(l); else lib.openBook(b, l); };
  const days = new Set(S.map(x => new Date(x.a).toDateString())).size;

  // Yüz kutuluk ısı şeridi: üstünde altı çizililer, yer imleri ve kaldığın yer
  const strip = h('button.hstrip', { type: 'button', 'aria-label': 'Okuma yoğunluğu; bir yere dokunup oraya git' },
    ...Array.from({ length: BINS }, (_, i) => h('i' + (H[i] > max * .55 ? '.hot' : H[i] > max * .2 ? '.warm' : ''), { style: { '--v': (H[i] || 0) / max } })),
    ...HL.map(n => h('u.hl', { style: { left: clamp(n.pct || 0, 0, 1) * 100 + '%', '--c': COLORS[n.color] || COLORS.sari } })),
    ...BM.map(n => h('u.bm', { style: { left: clamp(n.pct || 0, 0, 1) * 100 + '%' } })),
    h('u.now', { style: { left: cur * 100 + '%' } }));
  let s;
  strip.addEventListener('click', e => { const r = strip.getBoundingClientRect(); s.close(); go(loc(clamp((e.clientX - r.left) / r.width, 0, 1))); });

  const heat = (a, z) => H.slice(Math.floor(a * BINS), Math.max(Math.floor(a * BINS) + 1, Math.ceil(z * BINS))).reduce((x, v) => x + (v || 0), 0) / 6e4;
  const hot = H.indexOf(max), hotCh = list.find(c => hot / BINS >= c.a && hot / BINS < c.z) || list[0];
  const note = mins >= 1 ? `En çok vakti ${hotCh ? `“${hotCh.t}” bölümünde` : 'bu aralıkta'} geçirdin${HL.length ? `, ${HL.length} yerde altını çizdin` : ''}.` : 'Okudukça bölüm bölüm zaman dağılımın burada belirecek.';

  const rows = list.map(c => {
    const here = HL.filter(n => n.pct >= c.a && n.pct < c.z);
    const t = heat(c.a, c.z), w = clamp(cur <= c.a ? 0 : cur >= c.z ? 1 : (cur - c.a) / (c.z - c.a), 0, 1);
    return h('button.hrow', { type: 'button', onclick: () => { s.close(); go(c.loc); } },
      h('div.ht', h('b', c.t), h('small', [t >= 1 ? dur(t) : null, here.length ? `${here.length} not` : null, `${pct(c.a)}–${pct(c.z)}`].filter(Boolean).join(' · '))),
      h('div.hbar', h('i', { style: { width: w * 100 + '%' } }), ...here.slice(0, 12).map(n => h('u', { style: { left: clamp((n.pct - c.a) / (c.z - c.a), 0, 1) * 100 + '%', '--c': COLORS[n.color] || COLORS.sari } }))));
  });

  const seen = S.length ? h('div.hse', h('h4', 'Son okuma seansları'), ...S.slice(0, 6).map(x =>
    h('div.hsr', h('b', dur(x.m / 6e4)), h('span', new Date(x.a).toLocaleDateString('tr', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })), h('em', `${pct(x.f)} → ${pct(x.t)}`)))) : null;

  s = sheet([
    h('h3.mt', b.title), b.author && h('p.mp', b.author),
    h('div.home-stats.hst',
      h('div', h('b', dur(mins)), h('span', 'Okuma')),
      h('div', h('b', String(days)), h('span', 'Gün')),
      h('div', h('b', String(HL.length)), h('span', 'Altı çizili'))),
    h('p.mp', note),
    strip,
    h('div.hleg', h('span', h('i'), 'Kaldığın yer'), h('span', h('i', { style: { '--c': '#d2452f' } }), 'Yer imi'), h('span', 'Parlaklık = o yerde geçen süre')),
    h('div.scroll', rows, seen),
  ], { cls: 'tall' });
  return s;
}
