// Kâğıt dokusu: lif ve tanelerden bir yükseklik haritası üretir, sol üstten ışık vurmuş gibi gölgelendirir.
// Doku ekrana değil sayfaya yapışıktır (sayfayla kayar, her sayfada başka yerinden başlar) ve yazının
// da üstünden geçer; böylece mürekkep kâğıda oturmuş görünür. Resim dosyası yok, telefonda bir kez üretilir.
import { S } from './settings.js';

export const PAPERS = {
  none: { n: 'Düz', d: 'Doku yok' },
  eink: { n: 'E-mürekkep', d: 'Kindle gibi ince tane' },
  book: { n: 'Kitap kâğıdı', d: 'Hafif lifli' },
  rough: { n: 'Kaba kâğıt', d: 'Dişli, el yapımı' },
};
const N = 512;
function field(kind) { // kenarları birbirine eklenen yükseklik haritası
  let q = { eink: 11, book: 23, rough: 37 }[kind]; const R = () => (q = (q * 48271) % 2147483647) / 2147483647, W = i => i & (N - 1), H = new Float32Array(N * N);
  const noise = (cell, amp) => { // yumuşak gürültü
    const n = Math.round(N / cell), g = Float32Array.from({ length: n * n }, () => R() * 2 - 1), s = t => t * t * (3 - 2 * t); for (let y = 0; y < N; y++) { const fy = y / N * n, y0 = fy | 0, ty = s(fy - y0), a = y0 * n, b = (y0 + 1) % n * n; for (let x = 0; x < N; x++) { const fx = x / N * n, x0 = fx | 0, x1 = (x0 + 1) % n, tx = s(fx - x0); H[y * N + x] += amp * ((g[a + x0] * (1 - tx) + g[a + x1] * tx) * (1 - ty) + (g[b + x0] * (1 - tx) + g[b + x1] * tx) * ty); } }
  };
  const fibers = (count, len, amp) => { for (let k = 0; k < count; k++) { let x = R() * N, y = R() * N, a = R() * 6.283, c = (R() - .5) * .09, v = amp * (.4 + R()) * (R() < .72 ? 1 : -1); const L = len * (.4 + R()); for (let i = 0; i < L; i++) { const e = Math.sin(i / L * 3.14159); H[W(y | 0) * N + W(x | 0)] += v * e; H[W((y | 0) + 1) * N + W(x | 0)] += v * e * .45; H[W(y | 0) * N + W((x | 0) + 1)] += v * e * .45; x += Math.cos(a); y += Math.sin(a); a += c + (R() - .5) * .12; } } };
  if (kind === 'eink') { noise(1, .75); noise(2, .7); noise(4, .4); noise(12, .22); }
  else if (kind === 'book') { noise(1, .16); noise(2, .42); noise(4, .55); noise(9, .5); fibers(1900, 19, .5); }
  else { noise(2, .3); noise(5, .9); noise(11, 1.35); fibers(800, 34, .55); }
  const stain = new Float32Array(N * N), keep = H.slice(); H.fill(0); noise(kind === 'eink' ? 64 : 85, 1); noise(28, .5); stain.set(H); H.set(keep); return { H, stain };
}
const norm = a => { let m = 0, s = 0; for (const v of a) m += v; m /= a.length; for (const v of a) s += (v - m) ** 2; s = Math.sqrt(s / a.length) || 1; return a.map(v => (v - m) / s); };
const url = (fn) => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N), d = im.data; for (let i = 0; i < N * N; i++) { const v = fn(i), a = Math.min(255, Math.abs(v) * 255); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v > 0 ? 255 : 0; d[i * 4 + 3] = a; } x.putImageData(im, 0, 0); return new Promise(r => c.toBlob(b => r(URL.createObjectURL(b)), 'image/png')); };
const made = new Map();
export function texture(kind) {
  if (!made.has(kind)) made.set(kind, (async () => {
    const { H, stain } = field(kind), W = i => i & (N - 1), relief = new Float32Array(N * N), amp = { eink: .085, book: .088, rough: .115 }[kind];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) relief[y * N + x] = (H[y * N + x] - H[W(y - 1) * N + W(x - 1)]) + .5 * (H[y * N + x] - H[W(y - 2) * N + x]); // sol üstten ışık
    const r = norm(relief), h = norm(H), s = norm(stain), clip = v => Math.max(-3.2, Math.min(3.2, v)), mix = kind === 'eink' ? [.45, .75, .22] : kind === 'book' ? [.85, .4, .3] : [.95, .3, .3];
    return { grain: await url(i => amp * clip(r[i] * mix[0] + h[i] * mix[1] + s[i] * mix[2])), H };
  })());
  return made.get(kind);
}
// Dört yönden ışık: yalnız “eğince ışık kaysın” açıkken üretilir
export async function lights(kind) {
  const t = await texture(kind); return t.lights ||= (async () => {
    const W = i => i & (N - 1), g = (dx, dy) => { const o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[y * N + x] = t.H[W(y + dy) * N + W(x + dx)] - t.H[W(y - dy) * N + W(x - dx)]; return norm(o); }, gx = g(1, 0), gy = g(0, 1), c = v => Math.max(-3.2, Math.min(3.2, v)) * .085, out = [];
    for (const [f, k] of [[gx, 1], [gx, -1], [gy, 1], [gy, -1]]) { out.push(await url(i => k * c(f[i]))); await new Promise(r => setTimeout(r)); } return out;
  })();
}
export const tile = () => N / Math.min(3, Math.max(1, Math.round(devicePixelRatio || 1)));

// ---- eğince kayan ışık: telefon düzken hiçbir şey eklenmez; eğdikçe o yönden ışık vuran kabartma belirir,
// tepelerin bir yanı aydınlanıp öbür yanı gölgelenir. Üstünden yumuşak bir parıltı geçer.
export class Tilt {
  constructor(el) { this.el = el; this.L = [...el.firstChild.children]; this.sheen = el.lastChild; this.x = this.y = this.tx = this.ty = 0; this.on = false; this.h = e => this.read(e); document.addEventListener('visibilitychange', () => { this.b = null; }); }
  async ask() { // yalnız dokunma anında çağrılabilir
    const D = window.DeviceOrientationEvent; if (!D) return false; if (this.on) return true;
    if (D.requestPermission) { try { if (await D.requestPermission() !== 'granted') return false; } catch { return false; } } addEventListener('deviceorientation', this.h); this.on = true; return true;
  }
  stop() { removeEventListener('deviceorientation', this.h); this.on = false; this.b = null; cancelAnimationFrame(this.raf); this.raf = 0; this.x = this.y = this.tx = this.ty = 0; for (const l of this.L) l.style.opacity = 0; }
  read(e) {
    if (e.beta == null || document.hidden || !this.el.classList.contains('on')) return; const v = [e.gamma || 0, e.beta]; if (!this.b || Math.abs(v[0] - this.b[0]) > 60 || Math.abs(v[1] - this.b[1]) > 60) this.b = [...v]; // tuttuğun açı yavaşça “düz” sayılır
    for (const i of [0, 1]) this.b[i] += (v[i] - this.b[i]) * .006; const c = d => Math.max(-1, Math.min(1, d / 13)); this.tx = c(v[0] - this.b[0]); this.ty = c(v[1] - this.b[1]); if (!this.raf && Math.abs(this.tx - this.x) + Math.abs(this.ty - this.y) > .015) this.raf = requestAnimationFrame(() => this.step());
  }
  step() {
    this.raf = 0; this.x += (this.tx - this.x) * .16; this.y += (this.ty - this.y) * .16; [this.x, -this.x, this.y, -this.y].forEach((v, i) => { this.L[i].style.opacity = (Math.max(0, v) * S.grain * .85).toFixed(3); }); this.sheen.style.transform = `translate3d(${this.x * 24}%,${this.y * 20}%,0)`;
    if (Math.abs(this.tx - this.x) + Math.abs(this.ty - this.y) > .01) this.raf = requestAnimationFrame(() => this.step());
  }
}
// Okuyucuya uygula
export async function applyPaper(R, dark) {
  const k = PAPERS[S.paper] ? S.paper : 'none', r = R.root, on = k !== 'none'; r.classList.toggle('paper', on); r.classList.toggle('inky', on && S.inky); r.dataset.paper = k; r.style.setProperty('--gs', tile() + 'px'); r.style.setProperty('--go', Math.min(1, S.grain * (dark ? .8 : 1)).toFixed(3)); R.tiltEl.classList.toggle('on', on && S.tilt);
  if (!on) return; const t = await texture(k); if (r.dataset.paper !== k) return; r.style.setProperty('--grain', `url(${t.grain})`); if (S.tilt) { const L = await lights(k); if (r.dataset.paper === k) R.tilt.L.forEach((l, i) => { l.style.backgroundImage = `url(${L[i]})`; }); }
}
