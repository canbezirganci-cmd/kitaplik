// DeepSeek bağlantısı. Anahtar yalnızca bu cihazın veritabanında durur: koda, depoya ve yedeğe girmez.
import * as db from './db.js';

const URL0 = 'https://api.deepseek.com', KEY = 'ds-anahtar';
let cached;
export async function getKey() { if (cached === undefined) cached = await db.get('kv', KEY).catch(() => null) || null; return cached; }
export async function setKey(k) { cached = k || null; return k ? db.put('kv', k, KEY) : db.del('kv', KEY); }

export class AiError extends Error { constructor(m, kind) { super(m); this.kind = kind; } }
function fail(status, msg = '') {
  if (status === 401) return new AiError('DeepSeek anahtarın geçersiz ya da silinmiş.', 'key');
  if (status === 402) return new AiError('DeepSeek bakiyen bitmiş. platform.deepseek.com üzerinden yükleme yapabilirsin.', 'money');
  if (status === 429) return new AiError('DeepSeek şu an çok yoğun, birkaç saniye sonra tekrar dene.', 'busy');
  if (/content exists risk/i.test(msg)) return new AiError('DeepSeek bu içeriğe cevap vermeyi reddetti.', 'refuse');
  if (status === 400 && /context|maximum|too long/i.test(msg)) return new AiError('Gönderilen metin çok uzun oldu. Daha dar bir soru dene.', 'long');
  if (status >= 500) return new AiError('DeepSeek’te geçici bir sorun var, biraz sonra tekrar dene.', 'busy');
  return new AiError('DeepSeek isteği kabul etmedi' + (msg ? `: ${msg.slice(0, 160)}` : '.'), 'bad');
}
const net = e => e.name === 'AbortError' ? e : new AiError(navigator.onLine === false ? 'İnternet bağlantın yok.' : 'DeepSeek’e ulaşılamadı. Bağlantını kontrol edip tekrar dene.', 'net');
async function call(path, key, o = {}) {
  let r; try { r = await fetch(URL0 + path, { ...o, headers: { Authorization: 'Bearer ' + key, ...(o.body ? { 'Content-Type': 'application/json' } : {}) }, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }); } catch (e) { throw net(e); }
  if (!r.ok) { let m = ''; try { m = (await r.json()).error?.message || ''; } catch { /* gövde yok */ } throw fail(r.status, m); } return r;
}
// Anahtarı ücretsiz dener, kalan bakiyeyi döndürür
export async function balance(key) {
  const d = await (await call('/user/balance', key)).json(), b = (d.balance_infos || []).find(x => +x.total_balance > 0) || d.balance_infos?.[0];
  return { ok: d.is_available, text: b ? `${b.currency === 'USD' ? '$' : b.currency === 'CNY' ? '¥' : ''}${(+b.total_balance).toFixed(2)}` : '' };
}
// Cevap yazıldıkça onText çağrılır; onStep: düşünme ve web araması adımları
export async function chat({ messages, web, think, signal, onText, onStep }) {
  const key = await getKey(); if (!key) throw new AiError('Önce DeepSeek anahtarını ekle.', 'key');
  const body = { model: 'deepseek-flash', messages, stream: true, max_tokens: think ? 12000 : 4000, thinking: { type: think ? 'enabled' : 'disabled' } }; if (think) body.reasoning_effort = 'high'; if (web) body.tools = [{ type: 'deepseek_web_search' }, { type: 'deepseek_read_url' }];
  const r = await call('/chat/completions', key, { method: 'POST', body: JSON.stringify(body), signal }), rd = r.body.getReader(), td = new TextDecoder(); let buf = '', text = '', cites = [], sources = [], finish = null, done = false;
  const src = c => { for (const s of c?.sources || []) if (s.url) sources.push(s); if (c?.page?.url) sources.push(c.page); };
  const line = l => {
    if (!l.startsWith('data:')) return; const d = l.slice(5).trim(); if (!d) return; if (d === '[DONE]') { done = true; return; } let j; try { j = JSON.parse(d); } catch { return; }
    if (j.error) throw fail(500, j.error.message); const c = j.choices?.[0]; if (!c) return; const t = c.delta || {};
    if (t.reasoning_content && !text) onStep?.({ type: 'think' }); if (t.content) { text += t.content; onText?.(text); }
    const e = c.server_tool_event; if (e?.type === 'call_started') onStep?.({ type: 'web', q: e.call?.action?.queries?.[0] || e.call?.action?.url || '' }); else if (e?.type === 'call_completed') src(e.call);
    for (const s of t.server_tool_calls || []) for (const q of s.calls || []) src(q); if (t.annotations) cites = t.annotations.map(a => a.url_citation).filter(a => a?.url); if (c.finish_reason) finish = c.finish_reason;
  };
  try { while (!done) { const { value, done: end } = await rd.read(); if (end) break; buf += td.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { line(buf.slice(0, i).trim()); buf = buf.slice(i + 1); } } if (buf.trim()) line(buf.trim()); } catch (e) { rd.cancel().catch(() => {}); if (e instanceof AiError) throw e; throw net(e); }
  if (finish === 'content_filter') throw new AiError('DeepSeek bu soruya cevap vermeyi reddetti.', 'refuse');
  const by = new Map(sources.map(s => [s.url, s])), seen = new Set(), links = []; for (const c of cites) if (!seen.has(c.url)) { seen.add(c.url); links.push({ url: c.url, title: by.get(c.url)?.title || c.title || c.url }); }
  if (!text.trim()) throw new AiError('DeepSeek boş cevap verdi, tekrar dene.', 'busy'); return { text, links, cut: finish === 'length' };
}
