// Kış temalarının motoru. Temalar js/tema altında; her biri manzarayı, havadaki parçacıkları ve alt çubuğun
// parmakla silinen yüzeyini verir. Yalnız kitaplıkta çalışır. Telefonu ısıtmamak için saniyede 30 kare çizilir;
// kitap ya da panel açıkken, uygulama arka plandayken ve ekrana bir süre dokunulmayınca döngü tamamen durur.
import { $, h, clamp, sleep, closeSheets } from './util.js';
import { S, save, winter, winterId, WINTERS, setBack } from './settings.js';
import { toggle } from './panel.js';
import { Snow, noise1, step, canvas, blobUrl, still } from './tema/ortak.js';
import { Fireworks } from './tema/havai.js';
import kar from './tema/kar.js';
import bugu from './tema/bugu.js';
import somine from './tema/somine.js';
import istanbul from './tema/istanbul.js';
import kuzey from './tema/kuzey.js';

const THEMES = { kar, bugu, somine, istanbul, kuzey };
export { winter };
export const garland = () => THEMES[winterId()]?.header?.();
export function greeting(d = new Date()) {
  const m = d.getMonth(), y = d.getFullYear(); if (m === 0 && d.getDate() <= 7) return `Mutlu yıllar! ${y} bol kitaplı olsun.`; if (m !== 11) return '';
  const n = Math.round((new Date(y + 1, 0, 1) - new Date(y, 11, d.getDate())) / 864e5); return n === 1 ? 'Yılın son günü. Mutlu yıllar!' : `Yeni yıla ${n} gün kaldı`;
}

// Ayarlardaki küçük önizleme: temanın kendi manzarası küçük ölçekte çizilir
const seen = new Map();
export function preview(id) { if (!seen.has(id)) { const c = canvas(1, 1); THEMES[id].scene(c, 300, 400, 366, .8, true); seen.set(id, c); } return seen.get(id); }

export function winterSettings(lib) { // Ayarlar'daki bölüm: aç/kapat ve tema seç
  const ids = Object.keys(WINTERS), box = h('div.temalar', [...ids.map(k => [k, WINTERS[k].n, WINTERS[k].d]), ['gun', 'Her gün başka', 'Sırayla']].map(([k, n, d]) => h('button' + (k === S.kisTema ? '.on' : ''), { type: 'button', 'data-k': k, 'aria-pressed': String(k === S.kisTema), onclick: e => { S.kisTema = k; save(); for (const b of box.children) { const o = b === e.currentTarget; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o); } lib.kis.apply(); lib.draw(true); } }, h('i'), h('b', n), h('small', d))));
  const paint = async () => { // önizlemeler panel açıldıktan sonra tek tek çizilir
    if (box.painted) return; box.painted = true; await sleep(380); for (const k of ids) { if (!box.isConnected) return; $(`[data-k=${k}] i`, box).append(preview(k)); await sleep(20); }
    const c = canvas(300, 400), x = c.getContext('2d'), w = 300 / ids.length; ids.forEach((k, i) => { const p = preview(k), sw = p.height * .75 / ids.length; x.drawImage(p, p.width / 2 - sw / 2 + (k === 'kar' ? p.width * .12 : 0), 0, sw, p.height, i * w, 0, w, 400); }); $('[data-k=gun] i', box).append(c);
  };
  const show = greeting() && h('button.btn.wide', { type: 'button', onclick: () => { closeSheets(); setTimeout(() => lib.kis.celebrate(3), 520); } }, 'Yılbaşı gösterisini izle'), all = h('div', box, show); all.hidden = !winter(); if (winter()) paint();
  return [toggle('kis', 'Kış teması', 'Alt çubuğa parmağını sür', winter(), v => { S.kis = v; all.hidden = !v; lib.kis.apply(); lib.draw(true); if (v) paint(); }), all];
}

let dot; // parçacıkların yumuşak noktası
const softDot = () => { if (!dot) { dot = canvas(64, 64); const x = dot.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(250,252,255,.86)'); g.addColorStop(1, 'rgba(226,236,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); } return dot; };

const FPS = 1000 / 31, IDLE = 75000;
export class Winter {
  constructor(lib) {
    this.lib = lib; this.root = lib.root; this.P = []; this.raf = 0; this.last = 0; this.touched = performance.now(); this.wiped = -1e9; this.lull = 1; this.kick = this.kick.bind(this); this.tick = this.tick.bind(this);
    // Kitap, panel ve kapak uçuşu sırasında dur
    const mo = new MutationObserver(() => this.wake()); mo.observe($('#layers'), { childList: true }); mo.observe($('#reader'), { attributes: true, attributeFilter: ['class'] }); document.addEventListener('visibilitychange', () => this.wake());
    addEventListener('pointerdown', this.kick, { passive: true, capture: true }); let y = 0; lib.view.addEventListener('scroll', () => { const t = lib.view.scrollTop, d = clamp(t - y, -60, 60); y = t; if (!this.on) return; this.slide(); this.root.classList.toggle('kaydi', t > 60); this.kick(); this.air?.scroll?.(d); }, { passive: true });
    this.show = new Fireworks(this.root); this.show.onstart = () => { if (this.real) try { localStorage.setItem('yilbasi', this.show.year); } catch { /* dolu */ } this.lib.draw?.(true); }; this.bindWipe(); new ResizeObserver(() => this.on && this.build()).observe(this.root); this.apply();
  }
  apply() { // ayar değişince, gün dönünce ve açılışta
    const id = winterId(), on = !!id;
    if (id !== this.id) {
      this.stop(); for (const e of [this.back, this.sky, this.bar]) e?.remove(); this.back = this.sky = this.bar = this.surf = this.air = this.L = null; this.size = ''; this.P = []; this.id = id; this.on = on; this.t = THEMES[id]; this.dirty = false;
      const c = this.root.classList; c.toggle('kis', on); c.toggle('karli', !!this.t?.caps); c.toggle('suslu', !!this.t?.header); for (const k in WINTERS) c.toggle('t-' + k, k === id);
      if (on) { this.back = h('div.manzara', { 'aria-hidden': 'true' }, h('canvas')); this.sky = h('canvas.kar', { 'aria-hidden': 'true' }); this.bar = h('canvas.kar.cubuk', { 'aria-hidden': 'true' }); this.root.prepend(this.back); if (this.t.behind) this.back.after(this.sky); else this.lib.dockEl.before(this.sky); this.lib.dockEl.after(this.bar); }
    }
    setBack(); if (!on) return; this.build(); if (this.t.caps) this.caps(); this.wake();
  }
  build() {
    const W = this.root.clientWidth, H = this.root.clientHeight, D = this.lib.dockEl, key = [W, H, D.offsetTop].join(); if (!W || !H || !D.offsetHeight || key === this.size) return; this.size = key; this.W = W; this.H = D.offsetTop + 3; const q = this.q = Math.min(2, devicePixelRatio || 1);
    while (this.back.children.length > 1) this.back.lastChild.remove(); const info = this.t.scene(this.back.firstChild, W, H, D.offsetTop, q, still.matches) || {}; // hareket azaltılmışsa ateş, ışıklar ve vapur durağan çizilir
    for (const [x, y, rx, ry, c, a = .34] of info.glow || []) this.back.append(h('i.isp.ev', { style: { left: x - rx + 'px', top: y - ry + 'px', width: 2 * rx + 'px', height: 2 * ry + 'px', background: `radial-gradient(closest-side,rgba(${c},${a}),rgba(${c},${a * .35}) 50%,transparent)` } }));
    this.sky.width = W * q; this.sky.height = this.H * q; Object.assign(this.sky.style, { width: W + 'px', height: this.H + 'px' });
    // Alt çubuğun yüzeyi: çubuğun ve + düğmesinin ölçüsüne göre
    const up = 96, low = Math.min(26, H - D.offsetTop - D.offsetHeight), box = [...D.children].map(e => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight, r: Math.min(32, e.offsetHeight / 2) })), x0 = Math.min(...box.map(b => b.x)) - 6, x1 = Math.max(...box.map(b => b.x + b.w)) + 6; this.up = up; this.ox = x0; this.oy = D.offsetTop - 22; this.box = box.map(b => ({ ...b, x: b.x - x0, y: b.y + 22 }));
    this.surf = this.t.surface(x1 - x0, D.offsetHeight + 22 + Math.max(4, low), q, this.box);
    this.bh = Math.min(H - D.offsetTop + up, up + D.offsetHeight + 60); this.bar.width = W * q; this.bar.height = this.bh * q; Object.assign(this.bar.style, { width: W + 'px', height: this.bh + 'px', top: D.offsetTop - up + 'px' });
    this.frost(); this.air = still.matches ? null : this.t.live(this, info); if (still.matches || this.grown) { this.surf.full(); this.drawBar(); } this.kick();
  }
  // Kartların camı: manzaranın bulanık kopyası bir kez hazırlanır, kart kaydıkça ters yöne kayar. Kar her kare
  // oynadığından backdrop-filter sürekli yeniden hesaplanır ve telefonu ısıtırdı; bu duruyorken hiçbir şey harcamaz
  async frost() {
    const src = this.back.firstChild, id = this.size + this.id, mk = async (k, r, sat, br) => {
      const w = Math.round(this.W * k), h0 = Math.round(this.root.clientHeight * k); let a = src; // yarıya bölerek küçült: pürüz kalmasın
      while (a.width > w * 2.2) { const b = canvas(a.width / 2, a.height / 2); b.getContext('2d').drawImage(a, 0, 0, b.width, b.height); a = b; }
      const c = canvas(w, h0), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(a, 0, 0, w, h0); const im = x.getImageData(0, 0, w, h0); let d = Float32Array.from(im.data);
      for (let p = 0; p < 6; p++) { const o = new Float32Array(d.length), sx = p & 1 ? 0 : 1, sy = 1 - sx; for (let y = 0; y < h0; y++) for (let i = 0; i < w; i++) for (let q = 0; q < 3; q++) { let t = 0; for (let n = -r; n <= r; n++) t += d[(clamp(y + n * sy, 0, h0 - 1) * w + clamp(i + n * sx, 0, w - 1)) * 4 + q]; o[(y * w + i) * 4 + q] = t / (2 * r + 1); } d = o; }
      for (let i = 0; i < d.length; i += 4) { const l = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; for (let q = 0; q < 3; q++) im.data[i + q] = (l + (d[i + q] - l) * sat) * br; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); return blobUrl(c);
    };
    const U = [await mk(1 / 6, 2, 1.55, 1.2), await mk(1 / 3, 1, 1.7, 1.55)]; if (id !== this.size + this.id) return U.forEach(u => URL.revokeObjectURL(u)); this.cam?.forEach(u => URL.revokeObjectURL(u)); this.cam = U; this.glaze();
  }
  glaze() { // ekrandaki camları bul ve yerleştir
    this.G = []; if (!this.on || !this.cam) return; const V = this.lib.view, W = this.W, H = this.root.clientHeight;
    for (const c of V.querySelectorAll('.cam')) { let x = 0, y = 0; for (let e = c.parentElement; e && e !== V; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } const w = c.parentElement.offsetWidth, hh = c.parentElement.offsetHeight, I = c.querySelectorAll('img'); I.forEach((m, i) => { if (m.src !== this.cam[i]) m.src = this.cam[i]; m.style.width = W + 'px'; m.style.height = H + 'px'; m.style.transformOrigin = `${x + w / 2}px 0`; }); this.G.push({ I, x, y, hh }); }
    this.slide();
  }
  slide() { const t = this.lib.view.scrollTop, H = this.root.clientHeight; for (const g of this.G || []) { const y = g.y - t; if (y > H + 80 || y + g.hh < -80) continue; g.I[0].style.transform = `translate3d(${-g.x}px,${-y}px,0)`; g.I[1].style.transform = `translate3d(${-g.x}px,${-y - 14}px,0) scale(1.09,1)`; } }
  // Kitap kapaklarının ve kartların üstündeki sabit kar
  async caps() { if (this.capped) return; this.capped = true; const L = [[132, 9, 11, 5], [132, 8, 9, 83], [132, 10, 12, 140], [350, 8, 9, 33]]; for (const [i, [w, cap, drape, seed]] of L.entries()) { const s = new Snow(w, 40, 2); s.pile({ x: 0, y: 14, w, h: 26, r: i === 3 ? 20 : 6 }, { cap: cap * .8, drape: drape * .8, frost: 0, thick: 5, seed }); s.full(); this.root.style.setProperty('--kar' + i, `url(${await blobUrl(s.c)})`); } }

  // ---- ne zaman çalışır
  get free() { return this.on && !document.hidden && !$('#layers').childElementCount && !$('#reader').classList.contains('on'); }
  wake() {
    if (!document.hidden && winterId() !== this.id) { this.apply(); this.lib.draw?.(true); return; } // gün değişti
    const f = this.free; this.root.classList.toggle('uyku', !f); if (!f) { this.slept ??= performance.now(); this.P = []; this.stop(); this.show.end(); return; }
    this.midnight(); if (this.slept != null) { const away = performance.now() - this.slept; this.slept = null; if (away > 60000 && this.grown) this.grow(); this.build(); if (this.surf) this.drawBar(); } this.kick();
  }
  stop() { clearTimeout(this.to); if (this.raf > 0) cancelAnimationFrame(this.raf); this.raf = 0; }
  // Kareler arasında ekranı boşuna uyandırma: silerken her kare, yağarken 30 kare (raf -1: sırada bekliyor)
  next(fast) { this.stop(); if (fast) this.raf = requestAnimationFrame(this.tick); else { this.raf = -1; this.to = setTimeout(() => { this.raf = requestAnimationFrame(this.tick); }, Math.max(0, FPS - 4 - performance.now() + this.last)); } }
  start() { if (this.on) this.build(); this.ready = true; this.grow(); this.kick(); this.midnight(); } // açılış animasyonu bitince
  // Yılbaşı: 31 Aralık'ta son on saniyeyi bekler; kitap okurken geçtiyse ya da uygulama kapalıysa kitaplığa ilk dönüşte oynar
  midnight() {
    clearTimeout(this.ny); if (!this.free || !this.ready || this.show.on) return; const d = new Date(), y = d.getFullYear(), seen = +localStorage.getItem('yilbasi') || 0;
    if (d.getMonth() === 0 && d.getDate() <= 2 && seen < y) { this.ny = setTimeout(() => this.free && this.celebrate(0), 900); return; }
    if (d.getMonth() === 11 && d.getDate() === 31 && seen <= y) { const left = new Date(y + 1, 0, 1) - d; if (left <= 10500) { if (left > 1000) this.celebrate(Math.round(left / 1000), y + 1); } else this.ny = setTimeout(() => this.midnight(), left - 10000); }
  }
  celebrate(count, year) { const d = new Date(); if (!this.free) return; this.real = !!year || d.getMonth() === 0; this.kick(); this.show.play(year || d.getFullYear() + (d.getMonth() === 11 ? 1 : 0), count); }
  kick() { this.touched = performance.now(); if (!this.ready || !this.free) return; this.calm = false; if (!this.raf) { this.last = performance.now() - FPS; this.next(true); } else if (this.raf < 0 && this.dirty) this.next(true); }
  grow() { if (!this.surf) return; if (still.matches) { this.surf.full(); this.drawBar(); return; } this.g0 = this.surf.H.slice(); this.gt = 0; }
  gust(d) { this.air?.gust?.(d); this.kick(); }

  drawBar() {
    this.surf.flush(); const x = this.bar.getContext('2d'), q = this.q, d = softDot(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, this.bar.width, this.bar.height); x.drawImage(this.surf.c, Math.round(this.ox * q), (this.up - 22) * q); this.surf.over?.(x, q, this.ox, this.up - 22);
    for (const p of this.P) { x.globalAlpha = Math.min(1, p.l * 2.4) * p.a; const r = p.r * q; x.drawImage(p.s || d, p.x * q - r, p.y * q - r, 2 * r, 2 * r); } x.globalAlpha = 1; this.dirty = false;
  }
  tick() {
    const now = performance.now(); /* karenin kendi saati uykudan dönünce bir önceki kareyi gösterebiliyor */ this.raf = 0; if (!this.free || !this.surf) return; const el = now - this.last, busy = this.P.length || this.dirty; if (el < FPS - 5 && !busy) return this.next();
    const s = this.surf; let hot = false;
    if (el >= FPS - 5) { // hava, ışıklar ve yüzey 30 kare
      const dt = Math.min(.05, el / 1000); this.last = now; this.k = (this.k || 0) + 1; if (now - this.touched > IDLE) this.calm = true;
      this.lull = this.calm ? Math.max(0, this.lull - dt / 8) : Math.min(1, this.lull + dt / 2); // dokunulmayınca 8 saniyede diner
      if (this.air) { const x = this.sky.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, this.sky.width, this.sky.height); if (this.lull) this.air.step(x, this.q, dt, now, this.lull, this.k); }
      if (this.k % 3 === 0 && !still.matches) { this.L ||= this.root.getElementsByClassName('isp'); for (let i = 0; i < this.L.length; i++) this.L[i].style.opacity = (.8 + .13 * Math.sin(now / 900 + i * 2.4) + .07 * Math.sin(now / 310 + i * 1.7)).toFixed(2); }
      if (this.g0) { this.gt = Math.min(1, this.gt + dt / 1.7); const { H, T, G, w } = s, g0 = this.g0, sw = noise1(8); for (let i = 0; i < H.length; i++) if (T[i] > .02 || g0[i] > .02) H[i] = g0[i] + (Math.max(T[i], g0[i]) - g0[i]) * step(0, 1, this.gt * 1.7 - .35 - .3 * sw(i % w / 34 / this.q) - .05 * G[i]); s.light(); this.dirty = true; if (this.gt === 1) { this.g0 = null; this.grown = true; } }
      else if (now - this.wiped > s.rest && now - (this.re || 0) > 1100 && !this.calm) { this.re = now; const { H, T, G } = s; let any = 0; for (let i = 0; i < H.length; i++) { const d = T[i] - H[i]; if (d > .04) { H[i] += d * s.refill * G[i]; any = 1; } } if (any) { s.light(); this.dirty = true; } } // silinen yer yavaşça geri gelir
      if (hot = s.cool(dt, this)) this.dirty = true;
      this.slow = (this.slow || 0) * .95 + (el > 48) * .05; if (this.slow > .5) { this.air?.thin?.(); this.slow = 0; } // telefon zorlanıyorsa parçacıkları azalt
    }
    if (this.P.length) { const dt = Math.min(.04, (now - (this.pt || now)) / 1000); this.P = this.P.filter(p => { p.vy += p.g * dt; p.vx *= 1 - 1.6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt; return p.l > 0 && p.y < this.bh + 8; }); this.dirty = true; } this.pt = now;
    if (this.dirty) this.drawBar();
    if ((this.air && this.lull) || this.P.length || this.g0 || hot || this.dirty) this.next(this.P.length);
  }

  // ---- silme: kaplı yerden başlayan hareket yalnız siler, sekme değiştirmez; kısa dokunuş yine sekmeyi açar
  bindWipe() {
    const D = this.lib.dockEl; let id = null, lx = 0, ly = 0, dist = 0, mine = false, blockUntil = 0;
    const at = e => { const r = this.root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const rub = (x, y, dx, dy, tap) => { const [v, r] = this.surf.rub(x - this.ox, y - this.oy, dx, dy, tap); if (!still.matches && this.P.length < 110) this.P.push(...this.surf.puff(v, x, y - this.oy - 22 + this.up, dx * 9, dy * 9, r)); this.dirty = true; this.wiped = performance.now(); this.g0 = null; this.grown = true; };
    D.addEventListener('pointerdown', e => {
      if (!this.on || !this.surf || !e.isPrimary || e.button) return; [lx, ly] = at(e); id = e.pointerId; dist = 0; mine = this.surf.depth(lx - this.ox, ly - this.oy) > this.surf.constructor.grip; if (mine) { e.stopPropagation(); rub(lx, ly, 0, 0, true); this.kick(); }
      addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    }, true);
    const move = e => {
      if (e.pointerId !== id || !this.surf) return; const [x, y] = at(e), dx = x - lx, dy = y - ly, l = Math.hypot(dx, dy); if (l < 1.5) return; dist += l; if (dist < 5) return; const n = Math.min(12, Math.ceil(l / 7)); // hızlı harekette boşluk kalmasın
      for (let i = 1; i <= n; i++) rub(lx + dx * i / n, ly + dy * i / n, dx, dy); lx = x; ly = y; this.kick();
    };
    const up = e => { if (e.pointerId !== id) return; id = null; if (mine && dist > 10) blockUntil = Date.now() + 350; removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    D.addEventListener('click', e => { if (Date.now() < blockUntil) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
}
