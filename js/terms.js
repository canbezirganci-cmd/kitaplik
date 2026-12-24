// "Bu neydi?": seçilen terimin kitapta geçtiği yerleri bulur. Türkçe ekler ve ünsüz yumuşaması hesaba katılır.
import { lower, plain, tidy } from './text.js';

const SUF = /(?:ların|lerin|ları|leri|lar|ler|ndaki|ndeki|daki|deki|taki|teki|ından|inden|undan|ünden|ında|inde|unda|ünde|ının|inin|unun|ünün|nın|nin|nun|nün|dan|den|tan|ten|yla|yle|ını|ini|unu|ünü|sını|sini|sunu|sünü|sı|si|su|sü|da|de|ta|te|ın|in|un|ün|yı|yi|yu|yü|ya|ye|la|le|na|ne|ı|i|u|ü|a|e)$/;
const VOW = /[aeıioöuüâîû]/;
export function stem(w) {
  w = w.split(/[’'`]/)[0];
  for (let i = 0; i < 3; i++) { const m = SUF.exec(w), s = m && w.slice(0, -m[0].length); if (!s || s.length < 4 || !VOW.test(s)) break; w = s; }
  return w;
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), SOFT = { k: '[kğg]', ğ: '[kğ]', g: '[kg]', p: '[pb]', b: '[pb]', t: '[td]', d: '[td]', ç: '[çc]', c: '[çc]' };
export function termRegex(text) {
  const W = lower(plain(text)).replace(/[^\p{L}\p{N}’'\- ]+/gu, ' ').trim().split(/\s+/).filter(Boolean); if (!W.length || W.length > 6) return null;
  const part = w => { const s = stem(w), end = s.at(-1); return esc(s.slice(0, -1)) + (s.length > 2 && SOFT[end] || esc(end)) + (s.length < 3 ? '' : "[\\p{L}’']{0,10}"); };
  return new RegExp(`(?<![\\p{L}\\p{N}])${W.map(part).join('[\\s\\u00a0-]+')}(?![\\p{L}\\p{N}])`, 'gu');
}
// Terimin çevresindeki cümle(ler)
export function passage(x, s, e, max = 420) {
  const stop = i => /[.!?…]/.test(x[i]) && !(/\d/.test(x[i - 1] || '') && /\d/.test(x[i + 1] || '')) && /[\s”"»’)\p{Lu}“]/u.test(x[i + 1] || ' ');
  let a = s, b = e; while (a > 0 && s - a < max / 2 && !stop(a - 1)) a--; while (b < x.length && b - e < max / 2 && !stop(b)) b++; if (b < x.length) b++;
  if (e - a < 70 && a > 1) { let c = a - 1; while (c > 0 && s - c < max / 2 && !stop(c - 1)) c--; a = c; }
  while (/\s/.test(x[a] || '')) a++; return { a, b, pre: a > 0 && !stop(a - 1) && !stop(a - 2), post: b < x.length && !stop(b - 1) };
}
const DEF = /(denir|denilen|adı ver|ad ver|adıyla|olarak bilin|anlamına|demektir|yani|tanımlan|ifade ed|kastedil)/;
export const defScore = (x, s, e) => { const p = passage(x, s, e, 300), t = lower(x.slice(p.a, p.b)), after = lower(x.slice(e, e + 60)); return (DEF.test(t) ? 2 : 0) + (/^\s*\(/.test(after) || /\(\s*$/.test(x.slice(Math.max(0, s - 2), s)) ? 1 : 0) + (/^[^.]{0,120}(dır|dir|dur|dür|tır|tir|tur|tür)[.;]/.test(lower(x.slice(e, e + 140))) ? 1 : 0); };
export const show = s => tidy(s);
