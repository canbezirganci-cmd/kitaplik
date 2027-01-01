// Kar yağışı ve karlı alt çubuk (Kar Gecesi ve İstanbul'da Kar ortak kullanır).
import { clamp } from '../util.js';
import { canvas, Snow } from './ortak.js';

function sprites() {
  const soft = (r, core) => { const c = canvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(core, 'rgba(250,252,255,.86)'); g.addColorStop(1, 'rgba(226,236,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; };
  const crystal = kind => { const c = canvas(64, 64), x = c.getContext('2d'); x.translate(32, 32); x.strokeStyle = 'rgba(244,249,255,.95)'; x.lineCap = 'round'; for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.lineWidth = 3.4; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -28); x.lineWidth = 3; for (const [p, l] of kind ? [[-12, 7], [-20, 6]] : [[-17, 9]]) { x.moveTo(-l, p - l * .8); x.lineTo(0, p); x.lineTo(l, p - l * .8); } x.stroke(); } return c; };
  return { soft: [soft(31, .35), soft(31, .12)], cry: [crystal(0), crystal(1)] };
}
let sp;
export const snowBar = (w, h, q, box) => { const s = new Snow(w, h, q); box.forEach((b, i) => s.pile(b, { cap: i ? 10 : 8.5, drape: i ? 25 : 27, seed: 21 + i * 40 })); return s; };

export class Snowfall {
  constructor(e, n) { this.e = e; this.F = []; this.gustV = 0; sp ||= sprites(); n ||= Math.round(clamp(e.W * e.H / 4700, 40, 100)); while (this.F.length < n) this.F.push(this.flake({}, Math.random() * e.H)); }
  flake(f, y) { const d = f.d = Math.random() ** 1.7; f.x = Math.random() * (this.e.W + 80) - 40; f.y = y; f.v = 15 + d * 33 + Math.random() * 7; f.p = Math.random() * 6.28; f.w = .5 + Math.random() * .7; f.s = 4 + d * 11; f.c = d > .42 && Math.random() < .2 ? 1 + (Math.random() * 2 | 0) : 0; f.r = f.c ? 2.8 + d * 2.4 : 1.05 + d * 2.9; f.a = f.c ? .62 : d > .8 ? .6 : .5 + .4 * d; f.t = Math.random() * 6.28; return f; }
  scroll(d) { for (const f of this.F) f.y -= d * (.08 + .3 * f.d); }
  gust(d) { this.gustV = clamp(this.gustV - d * 130, -200, 200); }
  thin() { if (this.F.length > 20) this.F.length = Math.round(this.F.length * .7); }
  // Tane çubuğun üstüne denk geldiyse oradaki kara karışır
  hit(f) { const e = this.e; if (f.d < .2 || !e.grown) return false; const u = f.x - e.ox; for (const b of e.box) { if (u < b.x + 9 || u > b.x + b.w - 9) continue; const k = u - b.x, n = k < b.r ? (b.r - k) / b.r : k > b.w - b.r ? (k - b.w + b.r) / b.r : 0, yt = b.y + b.r - b.r * Math.sqrt(1 - n * n), y = f.y - e.oy; if (y < yt - 7) return false; e.surf.land(u, yt - 1 - Math.random() * 4, 2.4 + f.d * 2, .5 + f.d * .5); e.dirty = true; return true; } return false; }
  step(x, q, dt, now, lull) {
    const { W, H } = this.e; this.gustV *= Math.exp(-dt * 1.5); const wind = 7 * Math.sin(now / 6100) + 4 * Math.sin(now / 2300) + this.gustV;
    for (const f of this.F) {
      f.y += f.v * dt; f.p += f.w * dt; f.x += (wind * (.3 + f.d) + Math.cos(f.p) * f.s * f.w) * dt;
      if (f.x < -44) f.x += W + 86; else if (f.x > W + 44) f.x -= W + 86; if (f.y < -H * .85) f.y += H * 1.8;
      if (f.y > H + 6 || (f.y > H - 34 && this.hit(f))) { this.flake(f, -8 - Math.random() * 24); continue; } if (f.y < -9) continue;
      x.globalAlpha = lull * f.a * clamp((H + 6 - f.y) / 34, 0, 1); const r = f.r * q;
      if (f.c) { f.t += f.w * dt * .5; const c = Math.cos(f.t) * r, s = Math.sin(f.t) * r; x.setTransform(c / 32, s / 32, -s / 32, c / 32, f.x * q, f.y * q); x.drawImage(sp.cry[f.c - 1], -32, -32); } else { x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(sp.soft[f.d > .8 ? 1 : 0], f.x * q - r, f.y * q - r, 2 * r, 2 * r); }
    }
  }
}
