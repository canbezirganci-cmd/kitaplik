import { $, clamp } from './util.js';
export const DEF = {
  theme: 'krem', font: 'literata', size: 19, weight: 400, lh: 1.55, mx: 26, align: 'justify', hyph: true,
  turn: 'slide', warm: 0.15, dim: 0, auto: false, from: '20:00', to: '07:00', edge: true, awake: true,
  goal: 20, yil: 12, foot: 0, tint: true, crop: true, view: 'grid', pinH: 0, blend: true, paper: 'book', grain: .5, inky: true, tilt: false, aiAll: false, aiWeb: false, aiThink: false, sort: 'recent', kis: null, pilUyar: true, pilSor: true, kisTema: 'kar', seansGoz: true,
};
let saved = {};
try { saved = JSON.parse(localStorage.getItem('ayar') || '{}'); } catch { /* varsayılanlar */ }
export const S = { ...DEF, ...saved };
export const save = () => { try { localStorage.setItem('ayar', JSON.stringify(S)); } catch { /* dolu */ } };

// Kış teması: elle açılıp kapatılmadıysa aralık, ocak ve şubatta kendiliğinden açık
export const winter = () => S.kis ?? [11, 0, 1].includes(new Date().getMonth());
export const WINTERS = { // end: manzaranın ekranın dibindeki rengi
  kar: { n: 'Kar Gecesi', d: 'Karı sil', end: '#1b2440' },
  bugu: { n: 'Buğulu Cam', d: 'Buğuya çiz', end: '#171219' },
  somine: { n: 'Şömine Başı', d: 'Közü canlandır', end: '#170d0d' },
  istanbul: { n: 'İstanbul’da Kar', d: 'Vapuru izle', end: '#161d3c' },
  kuzey: { n: 'Kuzey Işıkları', d: 'Işıkla çiz', end: '#0a1c28' },
};
const ids = Object.keys(WINTERS), day = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
export const winterId = () => !winter() ? '' : S.kisTema === 'gun' ? ids[day() % ids.length] : WINTERS[S.kisTema] ? S.kisTema : 'kar';
const home = () => WINTERS[winterId()]?.end || '#0b0a09'; // kitaplığın dip rengi

export const THEMES = {
  beyaz: { n: 'Beyaz', paper: '#ffffff', ink: '#1b1b1d' },
  krem: { n: 'Krem', paper: '#f9f3e7', ink: '#2e2822' },
  sepya: { n: 'Sepya', paper: '#ecdcc0', ink: '#43331f' },
  ekagit: { n: 'E-kâğıt', paper: '#dbd9d1', ink: '#262523' },
  gri: { n: 'Gri', paper: '#47484b', ink: '#e2e2e4', dark: true },
  gece: { n: 'Gece', paper: '#19191b', ink: '#c9c9cc', dark: true },
  siyah: { n: 'Siyah', paper: '#000000', ink: '#b4b4b8', dark: true },
};
export const theme = () => THEMES[S.theme] || THEMES.krem;
export const FONTS = {
  literata: { n: 'Literata', f: '"Literata", ui-serif, Georgia, serif' },
  newyork: { n: 'New York', f: 'ui-serif, "New York", Georgia, serif' },
  georgia: { n: 'Georgia', f: 'Georgia, serif' },
  charter: { n: 'Charter', f: 'Charter, Georgia, serif' },
  iowan: { n: 'Iowan', f: '"Iowan Old Style", Georgia, serif' },
  palatino: { n: 'Palatino', f: 'Palatino, "Palatino Linotype", serif' },
  sf: { n: 'San Francisco', f: 'system-ui, -apple-system, sans-serif' },
  avenir: { n: 'Avenir', f: '"Avenir Next", system-ui, sans-serif' },
};
export const TURNS = {
  slide: { n: 'Kaydırma', d: 'Sayfa yana kayar' },
  curl: { n: 'Kıvrılma', d: 'Kâğıt gibi döner' },
  none: { n: 'Anında', d: 'Animasyon yok' },
  scroll: { n: 'Dikey akış', d: 'Aşağı kaydırırsın' },
};

// ---- Işık: renk ısısı ve karartma tek katmanda, tüm uygulamanın üstüne çarpılır.
const mins = t => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
const RAMP = 40;
export function nightLevel(d = new Date()) { // 0 gündüz … 1 gece, 40 dakikada yumuşak geçiş
  const D = 1440, a = mins(S.from), len = (mins(S.to) - a + D) % D || D, x = (d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 - a + D) % D;
  if (x >= len) return 0;
  const r = Math.min(RAMP, len / 2);
  return clamp(Math.min(x / r, (len - x) / r), 0, 1);
}
export const warmNow = () => S.auto ? S.warm * nightLevel() : S.warm;
export function lightRGB(warm, dim) { // 6500K → 2000K
  const k = (6500 - 4500 * clamp(warm, 0, 1)) / 100;
  const g = (99.4708 * Math.log(k) - 161.1196) / 254.13, b = (138.5177 * Math.log(k - 10) - 305.0448) / 250.03;
  const q = 1 - 0.86 * clamp(dim, 0, 1);
  return [q, clamp(g, 0, 1) * q, clamp(b, 0, 1) * q].map(v => Math.round(v * 255));
}
let peek = 0, back = home();
export function applyLight(preview) {
  if (preview) { peek = Date.now() + 1600; setTimeout(applyLight, 1650); }
  const w = Date.now() < peek ? S.warm : warmNow();
  const [r, g, b] = lightRGB(w, S.dim), el = $('#light');
  el.style.display = r + g + b > 762 ? 'none' : '';
  el.style.backgroundColor = `rgb(${r},${g},${b})`;
  // iOS uygulamayı kısa açarsa (bkz. app.css, html yüksekliği) altta kalan şerit kâğıtla aynı renge boyanır
  const c = [1, 3, 5].map((i, k) => Math.round(parseInt(back.slice(i, i + 2), 16) * [r, g, b][k] / 255));
  document.documentElement.style.backgroundColor = document.body.style.backgroundColor = `rgb(${c})`;
}
export function setBack(c = home()) { back = c; applyLight(); }
setInterval(() => S.auto && applyLight(), 30000);
document.addEventListener('visibilitychange', () => document.hidden || applyLight());
