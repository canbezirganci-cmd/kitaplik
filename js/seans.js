// Okuma seansı: süreli odak, yirmi dakikada bir göz molası, sonda kısa özet.
import { $, h, sheet, toast, dur, pct, clamp } from './util.js';
import { S, save } from './settings.js';
import { toggle } from './panel.js';
import { minutes, span } from './pil.js';
import { openMap } from './harita.js';

let cur = null;
export const active = () => cur;

export function startSession(R) {
  if (!R?.book) return;
  if (cur) return show();
  let mins = 25;
  const chips = h('div.neden', [10, 20, 25, 40, 60].map(v => h('button.chip' + (v === mins ? '.on' : ''), { type: 'button', onclick: e => { mins = v; chips.querySelectorAll('button').forEach(c => c.classList.toggle('on', c === e.currentTarget)); } }, v + ' dk')));
  const s = sheet([
    h('h3.mt', 'Okuma seansı'),
    h('p.mp', 'Bir süre yalnızca bu kitap. Ekranı kapatırsan ya da kitaptan çıkarsan seans durur.'),
    chips,
    toggle('seans-goz', '20 dakikada bir göz molası', '20 saniye uzaklara bak', S.seansGoz !== false, v => { S.seansGoz = v; save(); }),
    h('div.acts', h('button.btn', { type: 'button', onclick: () => s.close() }, 'Vazgeç'), h('button.btn.pri', { type: 'button', onclick: () => { s.close(); begin(R, mins); } }, 'Başlat')),
  ]);
}

function begin(R, mins) {
  const pill = h('button.seanspill.glass', { type: 'button', 'aria-label': 'Okuma seansı' }, h('i'), h('b'));
  $('#reader').append(pill);
  cur = { R, book: R.book, total: mins * 6e4, left: mins * 6e4, start: R.book.pct, eyeAt: 20 * 6e4, eyeDone: false, pill };
  const paint = () => {
    if (!cur) return;
    pill.firstChild.style.setProperty('--k', clamp((1 - cur.left / cur.total) * 360, 0, 360) + 'deg');
    pill.lastChild.textContent = dur(Math.max(0, Math.ceil(cur.left / 6e4))) + ' kaldı';
  };
  cur.paint = paint; paint(); pill.classList.add('on');
  pill.addEventListener('click', () => { if (cur) show(); });
  cur.tick = setInterval(() => {
    if (!cur || cur.eye || document.hidden || !$('#reader').classList.contains('on') || cur.R.book !== cur.book) return;
    cur.left -= 1000; paint();
    const gone = cur.total - cur.left;
    if (gone >= cur.eyeAt && !cur.eyeDone && mins >= 20 && S.seansGoz !== false) { cur.eyeDone = true; eyeBreak(); return; }
    if (cur.left <= 0) end(false);
  }, 1000);
  // Kitaptan çıkınca seansı sessizce bitir, geçen süre kitabın seanslarına yazılsın
  cur.mo = new MutationObserver(() => { if (cur && !$('#reader').classList.contains('on')) end(true); });
  cur.mo.observe($('#reader'), { attributes: true, attributeFilter: ['class'] });
  toast(`Seans başladı: ${mins} dk`);
}

function eyeBreak() {
  if (!cur) return;
  let n = 20, t;
  const tx = h('b');
  cur.eye = sheet([
    h('div.goz', h('h3.mt', 'Gözünü dinlendir'), h('p.mp', 'Pencereden ya da uzak bir noktaya 20 saniye bak.'), tx,
      h('div.acts', h('button.btn', { type: 'button', onclick: () => s.close() }, 'Atla'))),
  ], { cls: 'gozmola', onclose: () => { clearInterval(t); if (cur) cur.eye = null; } });
  const s = cur.eye, show = () => { tx.textContent = n + ' sn'; }; show();
  t = setInterval(() => { if (--n <= 0) { clearInterval(t); s.close(); } else show(); }, 1000);
}

function show() {
  if (!cur) return;
  const c = cur, st = h('p.mp'), draw = () => { if (c === cur) st.textContent = `${dur(Math.max(0, cur.left) / 6e4)} kaldı · ${pct(cur.R.book.pct)} · ${cur.R.chapTitle(cur.R.at) || cur.book.title}`; };
  draw();
  const s = sheet([
    h('h3.mt', 'Okuma seansı'), st,
    h('div.acts',
      h('button.btn', { type: 'button', onclick: () => { s.close(); end(false); } }, 'Bitir'),
      h('button.btn', { type: 'button', onclick: () => { if (!cur) return; cur.left += 5 * 6e4; cur.total += 5 * 6e4; cur.paint(); draw(); toast('5 dakika eklendi'); } }, '+5 dk'),
      h('button.btn.pri', { type: 'button', onclick: () => s.close() }, 'Devam et')),
  ], { onclose: draw });
}

export function end(quiet = false) {
  if (!cur) return;
  const c = cur; cur = null;
  clearInterval(c.tick); c.mo?.disconnect(); c.eye?.close();
  c.pill.remove();
  const elapsed = c.total - c.left, R = c.R, b = R.book;
  if (!b || elapsed < 60000) return;
  const S0 = b.se ||= [], last = S0[S0.length - 1], now = Date.now();
  if (!(last && now - last.a < 3e5)) S0.push({ a: now, m: Math.round(Math.min(elapsed, 4 * 36e5)), f: c.start, t: b.pct });
  if (S0.length > 30) S0.splice(0, S0.length - 30);
  R.persist?.();
  if (quiet || !$('#reader').classList.contains('on')) return;
  const diff = Math.max(0, b.pct - c.start);
  const rate = b.time > 6e5 && b.pct > .01 ? b.time / b.pct : null;
  const left = rate ? rate * (1 - b.pct) / 6e4 : null, bat = minutes();
  const s = sheet([
    h('h3.mt', 'Seans bitti'),
    h('p.mp', `${dur(elapsed / 6e4)} okudun${diff > .001 ? `, ${pct(b.pct)} civarına geldin (+${pct(diff)})` : ''}.`),
    h('div.home-stats.hst',
      h('div', h('b', dur(elapsed / 6e4)), h('span', 'Bu seans')),
      h('div', h('b', pct(b.pct)), h('span', 'Kitapta')),
      h('div', h('b', left ? dur(left) : '—'), h('span', 'Kitaba kalan'))),
    bat != null && h('p.hint', `Pilin ${span(bat)} daha yeter.`),
    h('div.acts',
      h('button.btn', { type: 'button', onclick: () => { s.close(); openMap(window.kitaplik?.lib, b, loc => R.goto(loc)); } }, 'Okuma haritası'),
      h('button.btn.pri', { type: 'button', onclick: () => s.close() }, 'Tamam')),
  ].filter(Boolean));
}
