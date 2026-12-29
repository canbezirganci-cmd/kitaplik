import * as db from './db.js';
import { Zip, ZipWriter } from './zip.js';
import { S, save, DEF } from './settings.js';
import { today } from './util.js';

const toB = b => b ? new Uint8Array(b) : null;
export async function makeBackup(onP) {
  const z = new ZipWriter(), books = await db.all('books'); const list = [];
  for (let i = 0; i < books.length; i++) {
    const { cover: _, ...b } = books[i], cover = await db.getCover(b.id); onP?.(i / books.length); const f = await db.get('files', b.id); if (!f) continue;
    z.add(`kitaplar/${b.id}.${b.type}`, f); if (cover) z.add(`kapaklar/${b.id}`, toB(await cover.arrayBuffer())); list.push({ ...b, coverType: cover?.type });
  }
  z.add('kitaplik.json', JSON.stringify({ v: 1, books: list, notes: await db.all('notes'), stats: await db.get('kv', 'stats'), settings: S }));
  return new File([z.blob()], `kitaplik-yedek-${today()}.zip`, { type: 'application/zip' });
}
export async function restore(buf, onP) {
  const z = new Zip(buf), t = await z.text('kitaplik.json'); if (!t) throw new Error('Bu zip bir Kitaplık yedeği değil');
  return merge(JSON.parse(t), { file: async b => (await z.bytes(`kitaplar/${b.id}.${b.type}`))?.slice().buffer, cover: id => z.bytes('kapaklar/' + id) }, onP);
}
// Yedeği telefondakiyle birleştirir (zip ve bulut ortak kullanır). src: file(kitap) → ArrayBuffer, cover(id) → bayt
// ikinci cihazla birleşirken (o.keep): telefondaki not ve ayarlar kalır, burada silinenler (o.gone) geri gelmez
export const when = b => Math.max(b.opened || 0, b.read || 0, b.ch || 0), edited = n => n.ed || n.at || 0;
export async function merge(d, src, onP, o = {}) {
  const gone = new Set(o.gone); let fresh = 0;
  const have = new Map((await db.all('books')).map(b => [b.id, b])); let n = 0;
  for (const { coverType, ...b } of d.books) {
    onP?.(n++ / d.books.length); const old = have.get(b.id); if (!old && gone.has(b.id)) continue;
    if (!old) { const f = await src.file(b); if (!f) continue; await db.put('files', f, b.id); }
    if (!old || when(b) > when(old)) { fresh++; const c = await src.cover(b.id); if (c) await db.putCover(b.id, new Blob([c], { type: coverType || 'image/jpeg' })); await db.putBook(b); }
  }
  const mine = o.keep ? new Map((await db.all('notes')).map(x => [x.id, x])) : null; for (const x of d.notes || []) if (!mine || (mine.has(x.id) ? edited(x) > edited(mine.get(x.id)) : !gone.has(x.id))) { await db.put('notes', x); fresh++; }
  const s = await db.get('kv', 'stats') || {}; for (const [k, v] of Object.entries(d.stats || {})) s[k] = Math.max(s[k] || 0, v); await db.put('kv', s, 'stats');
  if (o.keep) return fresh;
  for (const k of Object.keys(DEF)) if (d.settings && k in d.settings) S[k] = d.settings[k]; save();
  return d.books.length;
}
export async function shareFile(file) {
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
