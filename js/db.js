// IndexedDB: kitaplar, dosyalar, notlar. Her şey cihazda kalır.
let p;
const open = () => p ||= new Promise((ok, no) => {
  const r = indexedDB.open('kitaplik', 1);
  r.onupgradeneeded = () => {
    const d = r.result;
    d.createObjectStore('books', { keyPath: 'id' });
    d.createObjectStore('files');
    d.createObjectStore('texts');
    d.createObjectStore('notes', { keyPath: 'id' }).createIndex('book', 'book');
    d.createObjectStore('kv');
  };
  r.onsuccess = () => { r.result.onclose = () => { p = null; }; ok(r.result); };
  r.onerror = () => { p = null; no(r.error); };
});
async function tx(store, mode, fn) {
  const run = async () => {
    const d = await open();
    return new Promise((ok, no) => {
      const t = d.transaction(store, mode), rq = fn(t.objectStore(store));
      t.oncomplete = () => ok(rq?.result);
      t.onabort = t.onerror = () => no(t.error || rq?.error);
    });
  };
  // iOS arka plandan dönünce bağlantıyı kapatabiliyor: bir kez yeniden dene
  try { return await run(); } catch (e) { if (e?.name !== 'InvalidStateError') throw e; p = null; return run(); }
}
export const get = (s, k) => tx(s, 'readonly', o => o.get(k));
export const all = s => tx(s, 'readonly', o => o.getAll());
export const put = (s, v, k) => tx(s, 'readwrite', o => k === undefined ? o.put(v) : o.put(v, k));
export const del = (s, k) => tx(s, 'readwrite', o => o.delete(k));
export const putNote = n => { n.ed = Date.now(); return put('notes', n); }; // ed: son düzenleme, iki cihaz birleşirken yenisi kazanır
export const notesOf = id => tx('notes', 'readonly', o => o.index('book').getAll(id));
// iOS, veritabanından okunan bir Blob'u geri yazarken hata verebiliyor (WebKit 188438, 268037).
// Bu yüzden kitap kaydı düz veri olarak yazılır, kapak ayrı ve ham bayt olarak durur.
export function putBook(b) { const { cover, ...plain } = b; return put('books', plain); }
export async function putCover(id, blob) { return blob ? put('kv', { type: blob.type || 'image/jpeg', buf: await blob.arrayBuffer() }, 'kapak:' + id) : del('kv', 'kapak:' + id); }
export async function getCover(id) { const c = await get('kv', 'kapak:' + id); return c?.buf ? new Blob([c.buf], { type: c.type }) : null; }
export async function delBook(id) {
  await del('kv', 'kapak:' + id); await del('kv', 'sohbet:' + id);
  for (const n of await notesOf(id)) await del('notes', n.id);
  await del('files', id); await del('texts', id); await del('books', id);
}
