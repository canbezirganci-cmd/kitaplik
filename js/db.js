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
export const notesOf = id => tx('notes', 'readonly', o => o.index('book').getAll(id));
export async function delBook(id) {
  for (const n of await notesOf(id)) await del('notes', n.id);
  await del('files', id); await del('texts', id); await del('books', id);
}
