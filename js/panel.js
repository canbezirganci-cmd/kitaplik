// Işık + yazı + düzen + geçiş ayarları (okurken canlı önizlemeli).
import { $, h, icon, sheet, clamp, pct } from './util.js';
import { S, save, THEMES, FONTS, TURNS, applyLight, nightLevel } from './settings.js';

export function slider(id, label, ic, val, { min = 0, max = 100, step = 1, cls = '', fmt = v => '%' + v, input, change }) {
  const out = h('output', fmt(val)), r = h('input' + (cls ? '.' + cls : ''), { id, type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label });
  const fill = () => r.style.setProperty('--v', (r.value - min) / (max - min) * 100 + '%'); r.value = val; fill();
  r.addEventListener('input', () => { out.textContent = fmt(+r.value); fill(); input?.(+r.value); }); r.addEventListener('change', () => { save(); change?.(+r.value); });
  return h('div.ctl', h('label', { for: id }, ic && icon(ic), h('span', label), out), r);
}
export function toggle(id, label, sub, on, cb) {
  const i = h('input', { id, type: 'checkbox', role: 'switch' }); i.checked = on; i.addEventListener('change', () => { cb(i.checked); save(); });
  return h('label.tg', { for: id }, h('span', label, sub && h('small', sub)), i);
}
export function lightControls() {
  const info = h('p.hint'), say = () => { info.textContent = !S.auto ? 'Kaydırdıkça ekran mum ışığına yaklaşır. Sadece bu uygulamada geçerlidir.' : nightLevel() > 0 ? `Gece ısısı şu an açık, ${S.to} gibi kapanır.` : `Şu an gündüz. ${S.from} olunca yavaş yavaş ısınır.`; };
  const tm = (id, k) => { const i = h('input', { id, type: 'time', 'aria-label': k === 'from' ? 'Başlangıç' : 'Bitiş' }); i.value = S[k]; i.addEventListener('change', () => { if (i.value) S[k] = i.value; save(); applyLight(); say(); }); return i; };
  const times = h('div.times', tm('saat-bas', 'from'), h('span', 'ile'), tm('saat-bit', 'to'), h('span', 'arası')); times.hidden = !S.auto; say();
  return [
    slider('isi', 'Renk ısısı', 'warm', Math.round(S.warm * 100), { cls: 'warm', input: v => { S.warm = v / 100; applyLight(S.auto); } }),
    slider('parlak', 'Parlaklık', 'sun', Math.round((1 - S.dim) * 100), { cls: 'bri', input: v => { S.dim = clamp(1 - v / 100, 0, 1); applyLight(); } }),
    toggle('oto', 'Akşam kendiliğinden ısınsın', null, S.auto, v => { S.auto = v; times.hidden = !v; applyLight(); say(); }), times, info,
  ];
}

export function settingsPanel(R, start) {
  R.chrome(false); const page = R.isPage(), pdf = R.book.type === 'pdf'; let t;
  const re = (full, wait = 0) => { save(); clearTimeout(t); t = setTimeout(() => R.relayout(full), wait); };
  const pick = (cls, list, cur, set, inner) => { const box = h('div.' + cls, Object.entries(list).map(([k, v]) => h('button' + (k === cur ? '.on' : ''), { type: 'button', 'data-k': k, 'aria-pressed': String(k === cur), onclick: e => { box.querySelectorAll('button').forEach(b => { const o = b === e.currentTarget; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o); }); set(k); } }, inner(v, k)))); return box; };
  const tabs = {
    isik: ['Işık', () => [
      pick('themes', THEMES, S.theme, k => { S.theme = k; save(); R.paint(); if (page) re(); }, v => [h('i', { style: { background: v.paper, color: v.ink } }, 'Aa'), h('span', v.n)]), ...lightControls()]],
    yazi: ['Yazı', () => page ? [h('p.empty', 'Font ve boyut metin modunda değişir. Bu sayfayı iki parmakla ya da çift dokunarak yakınlaştırabilirsin.')] : [
      slider('boy', 'Yazı boyutu', 'aa', S.size, { min: 13, max: 34, fmt: v => v, input: v => { S.size = v; re(0, 140); } }),
      pick('fonts', FONTS, S.font, k => { S.font = k; re(); }, v => [h('b', { style: { 'font-family': v.f } }, 'Aa'), h('span', v.n)]),
      slider('kalin', 'Kalınlık', null, S.weight, { min: 300, max: 700, step: 50, fmt: v => v < 400 ? 'İnce' : v === 400 ? 'Normal' : v < 600 ? 'Dolgun' : 'Kalın', input: v => { S.weight = v; re(0, 140); } })]],
    duzen: ['Düzen', () => [
      pdf && h('div.seg2', h('span', 'PDF görünümü'), pick('seg', { text: 'Metin', page: 'Sayfa' }, R.book.mode, k => R.setMode(k), v => v)),
      page ? [toggle('kirp', 'Boş kenarları kırp', 'Yazı daha büyük görünür', S.crop, v => { S.crop = v; re(); }), toggle('boya', 'Renkleri temaya uydur', 'Resimli PDF’lerde kapatmak isteyebilirsin', S.tint, v => { S.tint = v; re(); })] : [
        slider('satir', 'Satır aralığı', 'rows', Math.round(S.lh * 100), { min: 120, max: 220, step: 5, fmt: v => (v / 100).toFixed(2).replace('.', ','), input: v => { S.lh = v / 100; re(0, 140); } }),
        slider('kenar', 'Kenar boşluğu', null, S.mx, { min: 10, max: 60, step: 2, fmt: v => v, input: v => { S.mx = v; re(0, 140); } }),
        toggle('yasla', 'İki yana yasla', null, S.align === 'justify', v => { S.align = v ? 'justify' : 'left'; re(); }),
        toggle('hece', 'Hecele', 'Satır sonlarında kelimeleri böler', S.hyph, v => { S.hyph = v; re(true); })]]],
    gecis: ['Geçiş', () => [
      pick('turns', TURNS, S.turn, k => { S.turn = k; re(true); }, (v, k) => [h('i.tv.t-' + k, h('u'), h('u')), h('b', v.n), h('small', v.d)]),
      toggle('kenar-isik', 'Kenardan ışık ayarı', 'Sol kenarda parlaklık, sağ kenarda ısı: yukarı/aşağı kaydır', S.edge, v => { S.edge = v; }),
      toggle('uyanik', 'Okurken ekran kapanmasın', null, S.awake, v => { S.awake = v; R.wake(); })]],
  };
  const body = h('div.tabbody'), draw = k => { seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === k)); body.replaceChildren(...tabs[k][1]().flat().filter(Boolean)); const on = $('.fonts .on', body); if (on) on.parentElement.scrollLeft = on.offsetLeft - 120; };
  const seg = h('div.seg', Object.entries(tabs).map(([k, v]) => h('button', { type: 'button', 'data-k': k, onclick: () => draw(k) }, v[0])));
  sheet([seg, body], { dim: false, cls: 'live' }); draw(start || (page ? 'isik' : 'yazi'));
}
