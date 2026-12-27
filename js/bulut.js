// Bulut yedeği: kitaplar, kapaklar, notlar ve kaldığın yerler sana ait özel bir Cloudflare deposunda (bulut/worker.js).
// Yalnız sen açarsan çalışır. Şifre hiçbir yere yazılmaz; ondan türetilen anahtar bu telefonda durur, yedeğe girmez.
// Kitap okurken hiçbir şey gönderilmez; kitaplığa dönünce, yalnız değişen gider.
import { $, h, ask, menu, sheet, toast, uid, sleep } from './util.js';
import * as db from './db.js';
import { S, applyLight } from './settings.js';
import { toggle } from './panel.js';
import { merge, when, edited } from './backup.js';

export const URL0 = 'https://kitaplik-yedek.canbezirganci.workers.dev', PART = 16 * 1048576, DAY = 864e5;
const SAY = { net: 'İnternete ulaşılamadı. Bağlantını kontrol edip tekrar dene.', yetki: 'Şifre doğru değil.', kod: 'Kurulum kodu doğru değil.', kurulu: 'Bu yedek zaten kurulmuş. Şifrenle bağlan.', dolu: 'Yedek için ayrılan yer doldu.', buyuk: 'Notların tek seferde gönderilemeyecek kadar büyük.', yavas: 'Çok sık denendi, bir dakika sonra tekrar dene.', cakisma: 'Öbür cihazın aynı anda yedek alıyor, birazdan yeniden denenecek.', sunucu: 'Bulutta geçici bir sorun var, biraz sonra tekrar dene.' };
class BulutError extends Error { constructor(k) { super(SAY[k] || SAY.sunucu); this.kind = k; } }

// ---- durum: { key, dev, etag, sig, at, files, covers, trash, auto }
let st, running = null, line = '', bad = null; const subs = new Set(), tell = t => { line = t; subs.forEach(f => f()); };
const load = async () => st === undefined ? st = await db.get('kv', 'bulut').catch(() => null) || null : st, store = () => st ? db.put('kv', st, 'bulut') : db.del('kv', 'bulut');

// iPhone arka plana geçen uygulamayı dondurur ve yoldaki istek çoğu zaman hiç sonuçlanmaz: dönünce iptal edilip yeniden denenir
const live = new Set(); let hidAt = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) hidAt = Date.now(); else if (Date.now() - hidAt > 4000) for (const c of live) { c.frozen = true; c.abort(); } });
async function call(path, o = {}, key = st?.key) {
  for (let n = 0; ; n++) {
    const c = new AbortController(), tm = setTimeout(() => c.abort(), 240000); live.add(c);
    let r; try { r = await fetch(URL0 + path, { ...o, signal: c.signal, headers: { ...(key ? { Authorization: 'Bearer ' + key } : {}), ...o.headers }, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }); r = new Response(r.status === 204 ? null : await r.arrayBuffer(), { status: r.status, headers: r.headers }); } catch { if (c.frozen && n < 9) { await sleep(800); continue; } if (n < 2 && navigator.onLine !== false) { await sleep(1500 * (n + 1)); continue; } throw new BulutError('net'); } finally { clearTimeout(tm); live.delete(c); }
    if (r.ok) return r; const k = (await r.json().catch(() => ({}))).hata || 'sunucu'; if ((k === 'yavas' || r.status >= 500 && k === 'sunucu') && n < 3) { await sleep(k === 'yavas' ? 20000 : 2000 * (n + 1)); continue; } throw new BulutError(k);
  }
}
const json = async (...a) => (await call(...a)).json(), hexOf = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function derive(pw) { const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits']); return hexOf(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('kitaplik-bulut-v1'), iterations: 400000 }, k, 256)); }

// ---- gönderme
const reading = () => $('#reader').classList.contains('on'), size = b => { const m = b / 1048576; return m < 10 ? m.toFixed(1).replace('.', ',') + ' MB' : m < 1024 ? Math.round(m) + ' MB' : (m / 1024).toFixed(1).replace('.', ',') + ' GB'; };
async function sendFile(id, buf, onP) { // büyük kitap parça parça gider: kesilirse yalnız o parça yinelenir
  if (buf.byteLength <= PART) { await call('/dosya/' + id, { method: 'PUT', body: buf }); return; }
  const { yukleme } = await json(`/dosya/${id}?basla=${buf.byteLength}`, { method: 'POST' }), L = [], u = encodeURIComponent(yukleme);
  for (let i = 0; i * PART < buf.byteLength; i++) { onP?.(i * PART / buf.byteLength); L.push(await json(`/dosya/${id}?parca=${i + 1}&yukleme=${u}`, { method: 'PUT', body: buf.slice(i * PART, (i + 1) * PART) })); }
  await call(`/dosya/${id}?bitir=${u}`, { method: 'POST', body: JSON.stringify(L) });
}
export function sync(o = {}) { return running ||= run(o).catch(e => { bad = e; tell(''); if (!(e instanceof BulutError)) console.error(e); throw e; }).finally(() => { running = null; lock?.release?.().catch(() => {}); lock = null; tell(line); }); }
let lock = null, hold = false; // lock: kitaplar giderken ekran kapanmasın, hold: bağlanırken ve geri yüklerken otomatik yedek bekler
const awake = async () => { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch { /* olmasa da olur */ } };
async function run({ manual, depth = 0, base }) {
  if (!await load()) return; const books = await db.all('books'); if (!books.length) return; // boş telefon dolu yedeği ezmesin
  const covers = {}, plain = []; for (const { cover: _, ...b } of books) { const c = await db.get('kv', 'kapak:' + b.id).catch(() => null); if (c?.buf) covers[b.id] = { type: c.type, size: c.buf.byteLength }; plain.push({ ...b, coverType: c?.type }); }
  const data = { v: 1, books: plain, notes: await db.all('notes'), stats: await db.get('kv', 'stats') || {}, settings: S }, text = JSON.stringify(data), sig = hexOf(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  // Bu cihazda silinenler (gone): öbür cihazda dursa bile buraya geri gelmez
  const now = new Set([...books.map(b => b.id), ...data.notes.map(x => x.id)]); st.gone = [...new Set([...(st.gone || []), ...(st.ids || [])])].filter(x => !now.has(x)).slice(-2000); st.ids = [...now];
  const join = async () => { tell('Öbür cihazınla birleştiriliyor…'); const p = await call('/veri'), etag = p.headers.get('x-surum'), d = await p.json(), n = await merge(d, source(), null, { keep: true, gone: st.gone }); st.etag = etag; st.sig = ''; st.files = null; await store(); if (n) { const lib = window.kitaplik?.lib; lib?.covers.clear(); await lib?.refresh(); if (depth === 0) toast('Öbür cihazındaki değişiklikler geldi'); } return run({ manual, depth: depth + 1, base: d }); };
  let L = null; if (st.etag && depth < 3 && (manual || Date.now() - (st.look || 0) > 6e5)) { L = await json('/liste'); st.look = Date.now(); if (L.veri && L.veri.etag !== st.etag && L.veri.cihaz !== st.dev) return join(); } // öbür cihaz yazmış mı
  if (base) { // birleştikten sonra buluttan ilerideysek yaz; yoksa iki cihaz birbirine boş yere yazıp durur
    const B = new Map(base.books.map(b => [b.id, b])), N = new Map((base.notes || []).map(x => [x.id, x])), T = base.stats || {}; if (!(books.some(b => !B.has(b.id) || when(b) > when(B.get(b.id))) || data.notes.some(x => !N.has(x.id) || edited(x) > edited(N.get(x.id))) || Object.entries(data.stats).some(([k, v]) => v > (T[k] || 0)))) { st.sig = sig; await store(); }
  }
  // Önce notlar ve kaldığın yerler: küçük ve en değerlisi onlar
  if (sig !== st.sig) { tell('Notlar gönderiliyor…'); const put = () => json('/veri', { method: 'PUT', body: text, headers: { 'Content-Type': 'application/json', 'x-kitap': String(books.length), 'x-cihaz': st.dev, ...(st.etag ? { 'x-onceki': st.etag } : {}) } });
    let r; try { r = await put(); } catch (e) {
      if (e.kind !== 'cakisma' || depth > 2) throw e; const v = (await json('/liste')).veri;
      if (v?.cihaz === st.dev) { st.etag = v.etag; r = await put(); } // kendi yazdığımızın cevabı yolda kaybolmuş
      else return join();
    }
    st.etag = r.etag; st.sig = sig; await store(); }
  if (manual || !st.files || Date.now() - (st.listed || 0) > DAY) { L ||= await json('/liste'); st.files = L.dosya; st.covers = L.kapak; st.listed = Date.now(); }
  const need = books.filter(b => !(b.id in st.files) || (b.size && st.files[b.id] !== b.size)); let n = 0, err = null; if (need.length) { st.left = need.length; await store(); }
  for (const b of need) {
    if (reading()) { tell(''); return; } // kitap kapanınca kaldığı yerden sürer
    const say = p => tell(`Kitaplar gönderiliyor ${n + 1} / ${need.length}${p ? `, %${Math.round(p * 100)}` : ''}. Uygulamadan çıkarsan durur, dönünce sürer.`); say(); awake(); const f = await db.get('files', b.id); n++; if (!f) continue; try { await sendFile(b.id, f, say); } catch (e) { if (e.kind !== 'sunucu') throw e; console.warn('kitap gönderilemedi', b.id); err = e; continue; } // bir kitap takılırsa ötekiler beklemesin
    st.files[b.id] = f.byteLength; st.left--; await store();
  }
  for (const [id, c] of Object.entries(covers)) if (st.covers[id] !== c.size) { if (reading()) { tell(''); return; } const x = await db.get('kv', 'kapak:' + id); await call('/kapak/' + id, { method: 'PUT', body: x.buf, headers: { 'Content-Type': c.type || 'image/jpeg' } }); st.covers[id] = c.size; }
  // Telefondan silinen kitap bulutta 30 gün daha durur
  const have = new Set(books.map(b => b.id)), T = st.trash ||= {}; for (const id of Object.keys(T)) if (have.has(id)) delete T[id];
  for (const id of new Set([...Object.keys(st.files), ...Object.keys(st.covers)])) if (!have.has(id)) { T[id] ||= Date.now(); if (Date.now() - T[id] > 30 * DAY) { await call('/dosya/' + id, { method: 'DELETE' }); await call('/kapak/' + id, { method: 'DELETE' }); delete st.files[id]; delete st.covers[id]; delete T[id]; } }
  if (err) throw err;
  st.at = Date.now(); st.left = 0; bad = null; await store(); tell('');
}

// ---- geri yükleme: telefondakinin üstüne ekler, daha yeni olan kalır
const source = lost => ({ file: async b => { try { const u = await (await call('/dosya/' + b.id)).arrayBuffer(); if (hexOf((await crypto.subtle.digest('SHA-256', u)).slice(0, 12)) !== b.id) throw new Error('kitap bozuk indi'); return u; } catch (e) { if (e.kind === 'net') throw e; console.warn(b.title, e); lost?.(); return null; } }, cover: async id => { try { return new Uint8Array(await (await call('/kapak/' + id)).arrayBuffer()); } catch { return null; } } });
async function pull(onP) {
  const r = await call('/veri'), etag = r.headers.get('x-surum'), d = await r.json(); let lost = 0; const n = await merge(d, source(() => lost++), onP);
  st.etag = etag; st.sig = ''; st.files = null; await store(); return { n, lost };
}

// ---- kendiliğinden yedek: kitaplıkta boş bir anda, en sık iki dakikada bir
// Okuma pili için: bağlıysa pil anahtarını verir (yoksa üretir)
export const api = (...a) => call(...a);
export const linked = async () => await load() && { pil: st.pil, batteryKey: async () => { if (!st.pil) { st.pil = (await json('/pil', { method: 'POST' })).anahtar; await store(); } return st.pil; } };
export let nudge = () => {}; // kitap eklenince çağrılır
export function autoSync(lib) {
  // Yarım kalan ya da internet yüzünden olmayan yedek iki dakikayı beklemez, birkaç saniye içinde sürer
  let last = 0, t, fails = 0; const go = async () => { if (!await load() || st.auto === false && !st.left || hold || running || reading() || document.hidden || navigator.onLine === false) return; const w = (st.left || fails ? 4000 : 12e4) - Date.now() + last; if (w > 0) { clearTimeout(t); t = setTimeout(go, w + 50); return; } last = Date.now(); sync().then(() => { fails = 0; }, e => { if (e.kind === 'net' && fails++ < 6) { clearTimeout(t); t = setTimeout(go, 15000 * fails); } }); };
  const soon = () => { clearTimeout(t); t = setTimeout(go, st?.left ? 1500 : 6000); }; nudge = () => { last = 0; soon(); }; addEventListener('online', soon); new MutationObserver(soon).observe($('#reader'), { attributes: true, attributeFilter: ['class'] }); document.addEventListener('visibilitychange', () => document.hidden || soon()); setInterval(go, 15 * 6e4); soon();
  setTimeout(async () => { if (await load() && st.at && Date.now() - st.at > 7 * DAY && !reading()) toast(`Bulut yedeği ${Math.floor((Date.now() - st.at) / DAY)} gündür alınamadı`, { label: 'Bak', run: () => lib.settings() }); }, 20000);
}

// ---- Ayarlar'daki bölüm
const ago = t => { const m = Math.floor((Date.now() - t) / 6e4); return m < 1 ? 'az önce' : m < 60 ? `${m} dakika önce` : m < 1440 ? `${Math.floor(m / 60)} saat önce` : m < 2880 ? 'dün' : `${Math.floor(m / 1440)} gün önce`; };
export function cloudSettings(lib) {
  const box = h('div.bulut'), act = (l, run, cls = '') => h('button.btn' + cls, { type: 'button', onclick: run }, l);
  const fresh = async () => { applyLight(); lib.kis.apply(); lib.covers.clear(); await lib.refresh(); };
  const restore = async () => { hold = true; const s = sheet([h('h3.mt', 'Yedek indiriliyor'), h('p.mp', 'Uygulamayı açık tut.')]), p = s.body.lastChild; try { const { n, lost } = await pull(x => { p.textContent = `Uygulamayı açık tut. %${Math.round(x * 100)}`; }); await fresh(); toast(lost ? `${n - lost} kitap geldi, ${lost} kitabın dosyası bulutta yoktu` : `Yedekten ${n} kitap yüklendi`); draw(); } catch (e) { toast(e.message); } hold = false; s.close(); };
  const now = async () => { try { await sync({ manual: true }); toast(bad ? bad.message : 'Yedek güncel'); } catch (e) { if (e.kind === 'yetki') { st = null; await store(); toast('Şifren değişmiş, yeniden bağlan'); } else toast(e.message); } draw(); };
  async function connect() {
    let info; try { info = await json('/durum', {}, null); } catch (e) { return toast(e.message); }
    const first = !info.kurulu, inp = (id, type, ph, ac) => h('input', { id, type, placeholder: ph, 'aria-label': ph, autocomplete: ac, autocapitalize: 'off', spellcheck: 'false' }), usr = h('input', { type: 'text', autocomplete: 'username', value: 'kitaplik', tabindex: '-1', 'aria-hidden': 'true' }), kod = first && inp('bulut-kod', 'text', 'Kurulum kodu', 'off'), pw = inp('bulut-sifre', 'password', first ? 'Yeni şifre belirle' : 'Yedek şifren', first ? 'new-password' : 'current-password'), pw2 = first && inp('bulut-sifre2', 'password', 'Şifreyi tekrar yaz', 'new-password'), msg = h('p.hint'), btn = h('button.btn.pri.wide', { type: 'submit' }, first ? 'Kur ve yedekle' : 'Bağlan'); usr.hidden = true;
    const f = h('form.aikey', { onsubmit: async e => {
      e.preventDefault(); const p = pw.value; if (first && !kod.value.trim()) { msg.textContent = 'Kurulum kodunu yaz.'; return; } if (p.length < 8) { msg.textContent = 'Şifre en az 8 karakter olsun.'; return; } if (first && p !== pw2.value) { msg.textContent = 'İki şifre aynı değil.'; return; } btn.disabled = true; msg.textContent = 'Bağlanıyor…'; hold = true;
      try {
        const key = await derive(p); if (first) await call('/kur', { method: 'POST', body: JSON.stringify({ kod: kod.value.trim().toUpperCase(), anahtar: key }) }, null); const L = await json('/liste', {}, key); st = { key, dev: uid(), auto: true, trash: {}, files: L.dosya, covers: L.kapak, listed: Date.now() }; s.close();
        if (L.veri) { // doluysa önce geri yükle: yeni telefon eski yedeği ezmesin
          if (await ask('Yedeğin bulundu', `${L.veri.kitap} kitap, ${size(L.toplam)}. Son yedek ${ago(+L.veri.at)}. Bu telefona yükleyeyim mi?`, 'Yükle')) { await store(); await restore(); } else { st = null; hold = false; await store(); draw(); return toast('Bağlanmadı, yedeğine dokunulmadı'); }
        }
        await store(); hold = false; draw(); now();
      } catch (x) { hold = false; msg.textContent = x.message || 'Olmadı'; btn.disabled = false; }
    } }, h('h3.mt', first ? 'Bulut yedeğini kur' : 'Yedeğine bağlan'), h('p.mp', first ? 'Bir şifre belirle ve unutma: telefonun değişirse kitaplarını bununla geri alırsın.' : 'Yedeği kurarken belirlediğin şifreyi yaz.'), usr, kod, pw, pw2, btn, msg), s = sheet(f);
  }
  const more = () => menu('Bulut yedeği', [{ icon: 'undo', label: 'Buluttan geri yükle', sub: 'Telefondakinin üstüne ekler, bir şey silmez', run: restore }, { icon: 'close', label: 'Bu telefonun bağlantısını kes', sub: 'Buluttaki yedek durur', run: async () => { st = null; await store(); draw(); } }]);
  async function draw() {
    await load(); if (!st) { box.replaceChildren(h('p.hint', 'Kitapların, notların ve kaldığın yerler sana ait özel bir depoya kendiliğinden kopyalansın. Telefonun kaybolsa da geri gelir.'), h('div.acts', act('Bulut yedeğini aç', connect, '.pri'))); return; }
    const total = Object.values(st.files || {}).reduce((a, b) => a + b, 0), info = h('p.hint'), btn = act('Şimdi yedekle', now, '.pri'), say = () => { btn.disabled = !!running; info.textContent = running && line ? line : (st.at ? `Son yedek ${ago(st.at)}. ${Object.keys(st.files || {}).length} kitap, ${size(total)}.${st.left ? ` ${st.left} kitap yarım kaldı, kendiliğinden sürecek.` : ''}` : 'Henüz yedek alınmadı.') + (bad ? ' Son deneme olmadı: ' + bad.message : ''); };
    box.replaceChildren(info, toggle('bulut-oto', 'Kendiliğinden yedekle', 'Kitap okurken beklemeye geçer', st.auto !== false, v => { st.auto = v; store(); }), h('div.acts', act('Seçenekler', more), btn)); say(); subs.clear(); subs.add(() => box.isConnected && (running ? say() : draw()));
  }
  draw(); return [h('h4', 'Bulut yedeği'), box];
}
