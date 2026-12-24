// Metinde geçen "Şekil 3.2", "Tablo 1" gibi adları bulur ve resim altyazılarıyla eşleştirir.
import { lower } from './text.js';
import { textBetween } from './select.js';

const KIND = { şekil: 'ş', figür: 'ş', figure: 'ş', fig: 'ş', resim: 'r', foto: 'r', fotoğraf: 'r', görsel: 'r', plate: 'r', levha: 'r', tablo: 't', çizelge: 't', table: 't', grafik: 'g', harita: 'h', şema: 'm', çizim: 'ç' };
const N = '(\\d+(?:[.\\-–]\\d+)*\\s?[a-z]?)(?![\\p{L}\\d])', RE = () => new RegExp(`(?<![\\p{L}])(${Object.keys(KIND).join('|')})\\.?\\s*${N}`, 'giu');
const key = (k, n) => KIND[k] + n.replace(/\s|[a-z]$/gi, '').replace(/[–-]/g, '.');
export function refKey(cap) { const m = RE().exec(lower(cap || '').slice(0, 60)); return m && m.index < 4 ? key(m[1], m[2]) : null; }
export function figRefs(ix) {
  textBetween(ix, 0, 0); const t = lower(ix.text), out = []; if (t.length !== ix.text.length) return out; let c = 0;
  for (const m of t.matchAll(RE())) { while (c + 1 < ix.at.length && ix.at[c + 1] <= m.index) c++; if (ix.nodes[c]?.parentElement?.closest('.cap,figcaption,h1,h2,h3,a')) continue; out.push({ s: m.index, e: m.index + m[0].trimEnd().length, key: key(m[1], m[2]) }); }
  return out;
}
