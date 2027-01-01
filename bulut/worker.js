// Kitaplık'ın bulut yedeği (Cloudflare Worker + özel R2 deposu). Tek kişiliktir.
// Bağlar: DEPO (R2), KOD (kurulum kodunun SHA-256'sı, gizli), HIZ (istek sınırı), KOKEN (izinli site), SINIR (bayt).
// Depo: sahip.json · pil/anahtar.json (her cihazın pil anahtarının özeti) ve pil/<özet>.json (o cihazın bıraktığı yüzde) · veri/son.json (kitap listesi, notlar, ayarlar) · veri/gun/GG.json (30 günlük geçmiş) · dosya/<id> · kapak/<id>
const ID = /^\/(dosya|kapak)\/([0-9a-z-]{4,64})$/;
const hash = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const hex = u => [...u].map(b => b.toString(16).padStart(2, '0')).join('');
const same = async (a, b) => crypto.subtle.timingSafeEqual(await hash(a), await hash(b));

async function list(env, prefix) {
  const out = {}; let cursor, total = 0;
  do { const r = await env.DEPO.list({ prefix, cursor }); for (const o of r.objects) { out[o.key.slice(prefix.length)] = o.size; total += o.size; } cursor = r.truncated ? r.cursor : null; } while (cursor);
  return { out, total };
}

async function handle(req, env) {
  const url = new URL(req.url), p = url.pathname, m = req.method, q = url.searchParams, J = (o, status = 200) => Response.json(o, { status }), no = (hata, status) => J({ hata }, status);
  if (!(await env.HIZ.limit({ key: req.headers.get('cf-connecting-ip') || '-' })).success) return no('yavas', 429);
  const bat = /^\/pil\/([0-9a-f]{32})\/([^/]{1,20})$/.exec(p); // Kestirmeler: bu anahtar yalnız pil yazabilir
  if (bat && m === 'GET') { const k = await env.DEPO.get('pil/anahtar.json').then(o => o?.json()), a = hex(await hash(bat[1])); let ok = false; for (const x of [].concat(k?.h || [])) if (await same(a, x)) ok = true; if (!ok) return no('yetki', 401); const v = Math.round(parseFloat(bat[2].replace(/%25|%(?!\d)/g, '').replace(',', '.'))); if (!(v >= 0 && v <= 100)) return no('istek', 400); await env.DEPO.put(`pil/${a.slice(0, 16)}.json`, JSON.stringify({ p: v, at: Date.now() })); return J({ pil: v }); }
  const owner = await env.DEPO.get('sahip.json').then(o => o?.json());

  if (p === '/durum' && m === 'GET') return J({ kurulu: !!owner });
  if (p === '/kur' && m === 'POST') { // yalnız bir kez, kurulum koduyla
    if (owner) return no('kurulu', 409); if (+req.headers.get('content-length') > 2000) return no('istek', 400);
    const { kod, anahtar } = await req.json().catch(() => ({})); if (typeof kod !== 'string' || !/^[0-9a-f]{64}$/.test(anahtar || '')) return no('istek', 400);
    if (!await same(hex(await hash(kod)), env.KOD)) return no('kod', 403);
    const ok = await env.DEPO.put('sahip.json', JSON.stringify({ h: hex(await hash(anahtar)), at: Date.now() }), { onlyIf: new Headers({ 'if-none-match': '*' }) }); return ok ? J({ tamam: true }) : no('kurulu', 409);
  }
  const key = (req.headers.get('authorization') || '').replace(/^Bearer /, ''); if (!owner || !key || !await same(hex(await hash(key)), owner.h)) return no('yetki', 401);

  if (p === '/pil' && m === 'GET') { const o = await env.DEPO.get(`pil/${hex(await hash(q.get('a') || '')).slice(0, 16)}.json`).then(o => o?.json()); return J(o ? { ...o, yas: Date.now() - o.at } : {}); }
  if (p === '/pil' && m === 'POST') { const a = hex(crypto.getRandomValues(new Uint8Array(16))); const k = await env.DEPO.get('pil/anahtar.json').then(o => o?.json()); await env.DEPO.put('pil/anahtar.json', JSON.stringify({ h: [...[].concat(k?.h || []), hex(await hash(a))].slice(-8) })); return J({ anahtar: a }); }
  if (p === '/liste' && m === 'GET') { const [d, k, v] = await Promise.all([list(env, 'dosya/'), list(env, 'kapak/'), env.DEPO.head('veri/son.json')]); return J({ dosya: d.out, kapak: k.out, toplam: d.total + k.total, sinir: +env.SINIR, veri: v && { etag: v.etag, ...v.customMetadata } }); }
  if (p === '/veri' && m === 'GET') { const o = await env.DEPO.get('veri/son.json'); return o ? new Response(o.body, { headers: { 'content-type': 'application/json', 'x-surum': o.etag } }) : no('yok', 404); }
  if (p === '/veri' && m === 'PUT') { // x-onceki: telefonun bildiği son sürüm. Arada başkası yazdıysa ezilmez.
    if (!(+req.headers.get('content-length') <= 25e6)) return no('buyuk', 413); const prev = req.headers.get('x-onceki'), body = await req.arrayBuffer(); if (body.byteLength < 20) return no('istek', 400);
    const meta = { at: String(Date.now()), kitap: String(+req.headers.get('x-kitap') || 0), cihaz: (req.headers.get('x-cihaz') || '').slice(0, 40) };
    const o = await env.DEPO.put('veri/son.json', body, { onlyIf: new Headers(prev ? { 'if-match': `"${prev.replace(/[^0-9a-f-]/g, '')}"` } : { 'if-none-match': '*' }), customMetadata: meta, httpMetadata: { contentType: 'application/json' } }); if (!o) return no('cakisma', 409);
    await env.DEPO.put(`veri/gun/${new Date().toISOString().slice(0, 10)}.json`, body); return J({ etag: o.etag, at: +meta.at });
  }

  const t = ID.exec(p); if (!t) return no('yok', 404); const k = `${t[1]}/${t[2]}`;
  if (m === 'GET') { const o = await env.DEPO.get(k); return o ? new Response(o.body, { headers: { 'content-type': o.httpMetadata?.contentType || 'application/octet-stream', 'content-length': String(o.size) } }) : no('yok', 404); }
  if (m === 'DELETE') { await env.DEPO.delete(k); return J({ tamam: true }); }
  const n = +req.headers.get('content-length'), room = async size => (await Promise.all([list(env, 'dosya/'), list(env, 'kapak/')])).reduce((a, x) => a + x.total, 0) + size <= +env.SINIR;
  if (m === 'POST' && q.has('basla')) { if (!await room(+q.get('basla') || 0)) return no('dolu', 507); return J({ yukleme: (await env.DEPO.createMultipartUpload(k)).uploadId }); }
  if (m === 'POST' && q.has('bitir')) { const L = await req.json(); const o = await env.DEPO.resumeMultipartUpload(k, q.get('bitir')).complete(L); return J({ boy: o.size }); }
  if (m === 'PUT' && q.has('parca')) { if (!n || !req.body) return no('istek', 400); return J(await env.DEPO.resumeMultipartUpload(k, q.get('yukleme')).uploadPart(+q.get('parca'), req.body)); }
  if (m === 'PUT') { if (!n || !req.body) return no('istek', 400); if (!await room(n)) return no('dolu', 507); const o = await env.DEPO.put(k, req.body, { httpMetadata: { contentType: req.headers.get('content-type') || 'application/octet-stream' } }); return J({ boy: o.size }); }
  return no('yok', 404);
}

export default {
  async fetch(req, env) {
    const cors = { 'access-control-allow-origin': env.KOKEN, 'access-control-allow-methods': 'GET,PUT,POST,DELETE', 'access-control-allow-headers': 'authorization,content-type,x-onceki,x-kitap,x-cihaz', 'access-control-expose-headers': 'x-surum', 'access-control-max-age': '86400', 'cache-control': 'no-store', vary: 'origin' };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    let r; try { r = await handle(req, env); } catch (e) { console.error(JSON.stringify({ yol: new URL(req.url).pathname, yontem: req.method, hata: String(e?.message || e) })); r = Response.json({ hata: 'sunucu' }, { status: 500 }); }
    r = new Response(r.body, r); for (const [a, b] of Object.entries(cors)) r.headers.set(a, b); return r;
  },
};
