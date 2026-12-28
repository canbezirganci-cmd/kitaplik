// Okuma pili: "bu pille daha ne kadar okuyabilirim?" iPhone pili web uygulamalarına göstermez; yüzde ya Kestirmeler'den
// gelir (bulut/worker.js, /pil) ya da sıvıyı sürükleyerek elle verilir. Telefonun okurken ne hızla tükettiği iki bilgi arasından öğrenilir.
import { $, h, sheet, topSheet, toast, dur, clamp } from './util.js';
import { S, save } from './settings.js';
import { toggle } from './panel.js';
import { api, linked, URL0 } from './bulut.js';

// ---- durum: p yüzde, at ne zaman, r o andan beri okunan süre (ms), a öğrenme başlangıcı, D/H öğrenilen düşüş ve saat
const HR = 3.6e6, FIRST = 20, FIRSTH = .75, SURE = 1.5, AWAY = .5, SHORT = .08; // ilk tahmin: eskimiş bir pil için saatte %20, üç çeyrek saatlik ağırlıkla; SURE saat okunana dek aralık yazılır; SHORT (5 dk) altındaki okumadan öğrenilmez, sorulmaz
let P; try { P = JSON.parse(localStorage.getItem('okuma-pili')); } catch { /* boş */ } P ||= { D: 0, H: 0 };
const keep = () => { try { localStorage.setItem('okuma-pili', JSON.stringify(P)); } catch { /* dolu */ } };
export const rate = () => clamp((FIRST * FIRSTH + P.D) / (FIRSTH + P.H), 2, 60);
let live = null; // Android'de Chrome pili kendisi verir (navigator.getBattery): kestirmeye ve soruya gerek kalmaz
export function level(now = Date.now()) { if (live) return live.level * 100; if (P.p == null) return null; const read = P.r / HR, idle = Math.max(0, (now - P.at) / HR - read); if (idle > AWAY) return null; // arada telefon başka işte kullanılmış olabilir: bilmediğini söyler, sayı uydurmaz
   return clamp(P.p - rate() * read - 1.5 * idle, 0, 100); }
export const minutes = () => { const l = level(); return l == null ? null : l / rate() * 60; };
export const about = m => { const s = m < 60 ? 5 : m < 240 ? 10 : 30, v = Math.round(m / s) * s; return v < 5 ? '5 dk’dan az' : dur(v); };
const known = () => P.H >= SURE;
export const span = (m, y = 'yaklaşık ') => { if (known()) return y + about(m); const a = about(m * .72), b = about(m * 1.12); return a === b || m < 8 ? y + b : /dk$/.test(a) && /^\d+ dk$/.test(b) ? `${a.replace(' dk', '')}–${b}` : `${a} – ${b}`; };
export function setLevel(p, src, at = Date.now()) {
  const n = { p, at, r: 0 }, a = P.a, guess = level(at); P.warned = false;
  if (a && P.p != null) { const read = a.r / HR, wall = (at - a.at) / HR, drop = a.p - p; if (drop < 0) P.a = n; else if (read >= SHORT) { if (read / wall > .6 && drop / read < 60) { if (guess != null && read >= .2) P.err = [...(P.err || []), Math.abs(guess - p)].slice(-3); P.D += drop; P.H += read; if (P.H > 15) { P.D *= 15 / P.H; P.H = 15; } } P.a = n; } else if (wall - read > .3) P.a = n; } else P.a = n; // şarj olduysa ya da arada başka iş yapıldıysa o aralık sayılmaz
  Object.assign(P, { p, at, r: 0, src }); P.a = { ...P.a }; keep(); paintButton();
}
// ---- kitaptan çıkınca sor: yalnız cevap bir şey öğretecekse (son bilgiden beri çoğunlukla okunduysa). Üç cevap üst üste
// tutunca öğrenilmiş sayılır ve sormaz; pil zamanla eskidiği için iki haftada bir yoklar.
const DAY = 864e5, learned = () => (P.H >= 3 && P.err?.length >= 3 && P.err.reduce((a, b) => a + b, 0) / 3 <= 3) || P.H >= 10;
function worth() { const now = Date.now(), l = level(), since = now - (P.asked || 0); const day = new Date().toDateString(); if (P.day !== day) { P.day = day; P.asks = 0; } if (P.asks >= 5) return false; // kısa okumalarda bunaltmasın
  if (live || !S.pilSor || since < (learned() ? 14 * DAY : 9e5)) return false; const a = P.a, read = a ? a.r / HR : 0; if (l == null) return since > DAY && (read >= SHORT || !a); return read >= SHORT && read / ((now - a.at) / HR) > .6; }
export function askAfterReading() {
  setTimeout(() => {
    if (document.hidden || topSheet() || $('#layers').childElementCount || $('#reader').classList.contains('on') || !worth()) return; P.asked = Date.now(); P.asks++; keep();
    const l = level(), g = l == null ? null : Math.round(l), num = h('output'), ok = h('button.btn.pri', { type: 'button' }); let v = g ?? P.p ?? 50, t;
    const show = () => { num.textContent = '%' + v; num.style.setProperty('--p', v / 100); ok.textContent = v === g ? 'Doğru' : 'Kaydet'; }, step = d => { v = clamp(v + d, 0, 100); show(); };
    const hold = d => { const stop = () => { clearTimeout(t); clearInterval(t); }; return h('button.ib.rnd', { type: 'button', 'aria-label': d < 0 ? 'Azalt' : 'Artır', onpointerdown: () => { stop(); t = setTimeout(() => { t = setInterval(() => step(d), 70); }, 380); }, onpointerup: stop, onpointerleave: stop, onpointercancel: stop, onclick: () => step(d) }, h('span', d < 0 ? '−' : '+')); };
    const s = sheet([h('h3.mt', 'Pilin şu an kaçta?'), h('p.mp', g == null ? 'Ekranın üstünde yazıyor.' : `Ekranın üstünde yazıyor. Benim tahminim %${g}.`), h('div.pilsor', hold(-1), num, hold(1)), h('div.acts', h('button.btn', { type: 'button', onclick: () => s.close() }, 'Şimdi değil'), ok), h('button.lnk', { type: 'button', onclick: () => { S.pilSor = false; save(); s.close(); toast('Bir daha sormam. Küçük pile dokunup yeniden açabilirsin'); } }, 'Bir daha sorma')], { onclose: () => clearInterval(t) });
    ok.addEventListener('click', () => { const h0 = P.H; setLevel(v, 'e'); s.close(); const d = g == null ? 0 : Math.abs(v - g); toast(P.H === h0 ? `Tamam, ${span(minutes())} okursun` : learned() ? 'Telefonunu öğrendim, artık sormayacağım' : `${d > 1 ? d + ' puan yanılmışım, düzelttim' : 'Tuttu'}: saatte yaklaşık %${Math.round(rate())}`); }); show();
  }, 900);
}
export function addRead(ms) { // okuyucu her sayfada bildirir
  if (P.p == null) return; P.r += ms; if (P.a) P.a.r += ms; keep(); const m = minutes(); if (m != null && m < 20 && !P.warned && S.pilUyar) { P.warned = true; keep(); toast(`Pilin ${span(m)} daha yeter`, { label: 'Tamam', run() {} }); }
}

// ---- Kestirmeler'den gelen bilgi
async function fetchLevel() { const l = await linked(); if (!l?.pil) return false; const d = await (await api('/pil?a=' + l.pil)).json(); if (d.p == null || d.at === P.sat) return d.yas < 90000; P.sat = d.at; const fresh = d.yas < 90000; if (Date.now() - d.yas > (P.at || 0)) { setLevel(d.p, 'k', Date.now() - d.yas); if (fresh) toast(`Pil %${d.p}, ${span(minutes())} okursun`); } keep(); return fresh; }
export async function watchBattery() {
  try { const b = await navigator.getBattery?.(); if (b) { live = b; const on = () => { const p = Math.round(b.level * 100); if (p !== P.p) setLevel(p, 't'); else paintButton(); }; b.addEventListener('levelchange', on); b.addEventListener('chargingchange', on); on(); return; } } catch { /* yok */ }
  let n = 0; const go = async k => { const me = k || ++n; for (const w of [300, 1700, 4000]) { await new Promise(r => setTimeout(r, w)); if (document.hidden || me !== n || navigator.onLine === false) return; try { if (await fetchLevel()) return; } catch { return; } } }; document.addEventListener('visibilitychange', () => document.hidden || go()); go(); setInterval(() => document.hidden || paintButton(), 6e4); }

// ---- ana sayfadaki küçük pil
const tone = l => l == null ? '' : l < 15 ? '.az' : l < 35 ? '.orta' : '';
export function batteryButton() {
  const l = level(), m = minutes(), v = l == null ? null : Math.round(l);
  return h('button.pil' + tone(l), { type: 'button', 'aria-label': v == null ? 'Okuma pili, yüzdeyi gir' : `Okuma pili, tahminen yüzde ${v}, ${span(m)} okuyabilirsin`, onclick: () => openBattery(), style: { '--p': (v ?? 0) / 100 } }, h('i'), v == null ? h('b', '%') : [h('b', (!live && Date.now() - P.at > 18e4 ? '~' : '') + v), h('small', (known() ? '' : '~') + (m < 95 ? Math.max(5, Math.round(m / 5) * 5) + ' dk' : Math.round(m / 60) + ' sa'))]);
}
const paintButton = () => { const b = $('#lib .pil'); if (b) b.replaceWith(batteryButton()); };

// ---- sıvı: parmakla yükselir, çalkalanır, durulunca çizim de durur
function vessel(value, onmove, onset) {
  const W = 118, H = 196, q = Math.min(2, devicePixelRatio || 1), c = h('canvas', { width: W * q, height: H * q }), num = h('b'), el = h('div.kap', { role: 'slider', tabindex: '0', 'aria-label': 'Pil yüzdesi', 'aria-valuemin': '0', 'aria-valuemax': '100' }, c, num), x = c.getContext('2d'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let t = value ?? 50, y = still ? t : 0, v = 0, amp = still ? 0 : 7, ph = 0, last = 0, raf = 0, known = value != null, drag = null; const col = l => l < 15 ? ['#ff8a5c', '#d23a2a'] : l < 35 ? ['#ffd07a', '#ef8f2f'] : ['#ffe0a0', '#f0a040'];
  const label = () => { num.textContent = known ? '%' + Math.round(t) : '%?'; el.setAttribute('aria-valuenow', Math.round(t)); el.classList.toggle('bos', !known); };
  function paint() {
    x.setTransform(q, 0, 0, q, 0, 0); x.clearRect(0, 0, W, H); const top = H - y / 100 * (H - 6), [a, b] = col(t); x.globalAlpha = known ? 1 : .35;
    for (const [k, o, s] of [[1, .42, 1.6], [0, 1, 0]]) { const g = x.createLinearGradient(0, top - 8, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.globalAlpha = (known ? 1 : .35) * o; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 4) x.lineTo(i, top - k * 3 * Math.min(1, amp / 3) + amp * (Math.sin(i / 23 + ph + s) * .7 + Math.sin(i / 11 - ph * 1.4 + s) * .3) - v * .012 * (i / W - .5)); x.lineTo(W, H); x.fill(); }
    x.globalAlpha = .5; x.strokeStyle = '#fff6dc'; x.lineWidth = 1.4; x.beginPath(); for (let i = 3; i <= W - 3; i += 4) x.lineTo(i, top + 1.2 + amp * (Math.sin(i / 23 + ph) * .7 + Math.sin(i / 11 - ph * 1.4) * .3)); x.stroke(); x.globalAlpha = 1;
  }
  function tick(now) { raf = 0; if (!el.isConnected) return; const dt = Math.min(.04, (now - last) / 1000 || .016); last = now; const k = drag ? 260 : 90, d = drag ? 26 : 13; v += (k * (t - y) - d * v) * dt; y += v * dt; amp += ((drag ? 2.4 : 0) + Math.min(9, Math.abs(v) * .06) - amp) * dt * (Math.abs(v) > 20 ? 5 : .75); ph += dt * 4.2; paint(); if (drag || Math.abs(t - y) > .1 || Math.abs(v) > .5 || amp > .15) raf = requestAnimationFrame(tick); else { y = t; amp = 0; paint(); } }
  const run = () => { if (still) { y = t; paint(); } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }, to = (n, done) => { known = true; t = clamp(Math.round(n), 0, 100); label(); onmove(t); run(); if (done) onset(t); };
  const at = e => { const r = el.getBoundingClientRect(); return 100 - (e.clientY - r.top) / r.height * 100; };
  el.addEventListener('pointerdown', e => { e.preventDefault(); const p = at(e); drag = { id: e.pointerId, off: known && Math.abs(p - t) < 14 ? p - t : 0 }; try { el.setPointerCapture(e.pointerId); } catch { /* parmak kalkmış */ } to(p - drag.off); });
  el.addEventListener('pointermove', e => { if (e.pointerId === drag?.id) to(at(e) - drag.off); }); const up = e => { if (e.pointerId !== drag?.id) return; drag = null; run(); onset(t); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('keydown', e => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); to(t + d, true); } }); label(); el.start = () => { paint(); run(); }; return el;
}

// ---- panel
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'az önce' : m < 60 ? m + ' dk önce' : Math.round(m / 60) + ' saat önce'; };
export async function openBattery() {
  const lib = window.kitaplik?.lib, big = h('b.sure'), sub = h('span.okur'), book = h('p.kitaba'), info = h('p.hint'), l = level(), b = lib?.recent()[0], left = b && b.pct > .03 && b.pct < .995 && b.time > 6e5 ? b.time / 6e4 * (1 - b.pct) / b.pct : null;
  const say = p => {
    const m = p == null ? null : p / rate() * 60; big.textContent = m == null ? 'Pilin kaçta?' : span(m, ''); sub.textContent = m == null ? 'Sıvıyı parmağınla, ekranın üstünde yazan yüzdeye getir.' : m < 5 ? 'Şarja takma vakti.' : 'daha okuyabilirsin';
    book.hidden = m == null || !left; if (left && m != null) book.replaceChildren(h('strong', b.title), left <= m * .9 ? ` bu pille biter, yaklaşık ${about(left)} kaldı.` : left <= m * 1.15 ? ` ucu ucuna: yaklaşık ${about(left)} kaldı.` : ` için yaklaşık ${about(left)} gerek, pilin ona yetmez.`);
  };
  const note = () => { info.textContent = (live ? (live.charging ? 'Şarjda. ' : 'Yüzde telefondan canlı geliyor. ') : P.p == null ? '' : `Son bilgi %${P.p}, ${P.src === 'k' ? 'Kestirme’den ' : 'senden '}${ago(P.at)}. ${level() == null ? 'Arada telefonu başka işlerde kullanmış olabilirsin, şimdiki yüzdeyi ver. ' : ''}`) + (known() ? `Telefonun okurken saatte yaklaşık %${Math.round(rate())} harcıyor.` : P.H ? `Telefonunu öğreniyor: şimdilik saatte %${Math.round(rate())} civarı.` : 'Bu daha bir tahmin: telefonunu okudukça öğrenecek.') + (P.p != null && P.p <= 12 ? ' Eskimiş pil bu düzeyde birden bitebilir.' : ''); };
  const v = vessel(l, say, p => { setLevel(p, 'e'); note(); }), way = h('div.acts'), s = sheet([h('h3.mt', 'Okuma pili'), h('div.pilrow', v, h('div', big, sub, book)), info, toggle('pil-uyar', 'Azalınca haber ver', 'Yaklaşık 20 dakika kalınca, okurken bir kez', S.pilUyar, x => { S.pilUyar = x; }), !live && toggle('pil-sor', 'Kitaptan çıkınca sor', learned() ? 'Telefonunu öğrendi, iki haftada bir yoklar' : 'Telefonunu öğrenene kadar', S.pilSor, x => { S.pilSor = x; }), way].filter(Boolean)); say(l); note(); v.start();
  if (live) { v.style.pointerEvents = 'none'; return; } const c = await linked(); way.replaceChildren(h('button.btn' + (c?.pil ? '' : '.pri'), { type: 'button', onclick: () => { s.close(); guide(); } }, c?.pil ? 'Kestirme kurulumu' : 'Yüzde kendiliğinden gelsin'));
}
const copy = (t, b) => navigator.clipboard.writeText(t).then(() => { b.textContent = 'Kopyalandı'; setTimeout(() => { b.textContent = 'Kopyala'; }, 1800); }, () => toast('Kopyalanamadı'));
async function guide() {
  const c = await linked(); if (!c) return toast('Önce Ayarlar’dan bulut yedeğini aç');
  let key; try { key = await c.batteryKey(); } catch (e) { return toast(e.message); } const box = t => { const b = h('button.btn', { type: 'button', onclick: () => copy(t, b) }, 'Kopyala'); return h('div.kopya', h('code', t), b); };
  sheet([h('h3.mt', 'Kestirme kurulumu'), h('p.mp', 'iPhone pili uygulamalara göstermiyor, ama Kestirmeler görebiliyor. Kestirme önce pili gönderir, sonra Kitaplık’ı açar.'), h('ol.adim',
    h('li', h('b', 'Pil Düzeyi'), ' öğesini al'), h('li', h('b', 'Metin'), ': bunu yapıştır, en sona ', h('b', 'Pil Düzeyi'), ' değişkenini ekle', box(`${URL0}/pil/${key}/`)), h('li', h('b', 'URL’nin İçeriğini Al'), ': ', h('b', 'Metin')), h('li', h('b', 'URL’leri Aç'), ': bunu yapıştır', box(`webapp://${location.host}${location.pathname}`))),
    h('p.hint', 'Bu adres yalnız pil yüzdesi yazabilir; kitaplarını ve notlarını göremez.')], { cls: 'tall' });
}
