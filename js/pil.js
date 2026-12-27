// Pil bilgisi: iPhone web uygulamalarına pili göstermez, bu yüzden Kestirmeler uygulaması getirir.
// Kestirme pili okur ve uygulamayı webapp://…/kitaplik/?pil=61 adresiyle açar. (Deneme aşamasında: gelen bilgi yalnız gösterilir.)
import { toast } from './util.js';

// "61", "%61", "61,0" ya da 0,61 gelebilir
export function parse(t) { const s = String(t ?? '').replace(/[^\d.,]/g, '').replace(',', '.'); if (!s) return null; let v = parseFloat(s); if (s.includes('.') && v <= 1) v *= 100; return v >= 0 && v <= 100 ? Math.round(v) : null; }
export const lastBattery = () => { try { return JSON.parse(localStorage.getItem('pil')); } catch { return null; } };
let got;
export function receive() { // adresteki bilgiyi alır ve siler; yeniden yüklemede eski bilgi yeni sanılmaz
  const q = new URLSearchParams(location.search); if (!q.has('pil')) return; const p = parse(q.get('pil')), raw = q.get('pil'); history.replaceState(null, '', location.pathname + location.hash);
  if (p != null) try { localStorage.setItem('pil', JSON.stringify({ p, at: Date.now() })); } catch { /* dolu */ } got = p != null ? `Kestirme çalıştı: pilin %${p}` : `Kestirme açtı ama pil okunamadı (gelen: “${raw.slice(0, 30) || 'boş'}”)`;
}
export function announce() { if (got) toast(got, { label: 'Tamam', run() {} }); got = null; }
