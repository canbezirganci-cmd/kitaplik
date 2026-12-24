// Vikipedi: yalnızca sen istediğinde, sadece seçtiğin kelime gönderilir.
import { h, icon, sheet, toast } from './util.js';
import { stem } from './terms.js';
import { lower } from './text.js';

async function ask(lang, q) {
  const u = `https://${lang}.wikipedia.org/w/api.php?` + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', generator: 'search', gsrsearch: q, gsrlimit: '5', gsrnamespace: '0', prop: 'extracts|pageimages|info|pageprops', exintro: '1', explaintext: '1', exlimit: 'max', piprop: 'thumbnail', pithumbsize: '500', inprop: 'url', ppprop: 'disambiguation', redirects: '1' });
  const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
  try { const r = await fetch(u, { signal: c.signal, referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw new Error('HTTP ' + r.status); return ((await r.json()).query?.pages || []).filter(p => p.extract?.trim()).sort((a, b) => ('disambiguation' in (a.pageprops || {})) - ('disambiguation' in (b.pageprops || {})) || a.index - b.index); } finally { clearTimeout(t); }
}
const clean = s => s.replace(/\s*\(\s*[;,]?\s*\)/g, '').replace(/\n{2,}/g, '\n').trim();
const safe = (u, re) => { try { const x = new URL(u); return x.protocol === 'https:' && re.test(x.hostname) ? x.href : null; } catch { return null; } };

export function openWiki(term) {
  const q0 = term.replace(/\s+/g, ' ').trim().split(' ').map((w, i, a) => i === a.length - 1 ? w.split(/[’'`]/)[0] : w).join(' '); if (q0.length < 2 || q0.split(' ').length > 8) return toast('Vikipedi için bir ya da birkaç kelime seç');
  const out = h('div.scroll'); let tok = 0, open = true; const s = sheet([h('h3.mt', '“' + q0 + '”'), out], { cls: 'tall wiki', onclose: () => { open = false; } });
  const page = (p, lang, rest) => {
    const img = p.thumbnail && safe(p.thumbnail.source, /(^|\.)wikimedia\.org$/), url = safe(p.fullurl, /(^|\.)wikipedia\.org$/), text = clean(p.extract), P = text.split('\n').filter(Boolean), short = []; let n = 0; for (const x of P) { if (n > 0 && n + x.length > 1100) break; short.push(x); n += x.length; }
    const body = h('div.wtext', short.map(x => h('p', x))), more = short.length < P.length && h('button.btn.wide', { type: 'button', onclick: e => { body.replaceChildren(...P.map(x => h('p', x))); e.currentTarget.remove(); } }, 'Devamını göster');
    out.replaceChildren(...[h('h4.wt', p.title), img && h('img.wimg', { src: img, alt: '', referrerpolicy: 'no-referrer' }), body, more, h('div.acts', h('button.btn', { type: 'button', onclick: () => load(lang === 'tr' ? 'en' : 'tr') }, lang === 'tr' ? 'İngilizcesi' : 'Türkçesi'), url && h('button.btn', { type: 'button', onclick: () => window.open(url, '_blank', 'noopener') }, 'Maddeyi aç')),
      rest.length && h('h4', 'Bunu mu arıyordun?'), rest.length && h('div', rest.map(r => h('button.row.nt', { type: 'button', onclick: () => { page(r, lang, [p, ...rest.filter(z => z !== r)]); out.scrollTop = 0; } }, h('span', h('b', r.title), ' ', clean(r.extract).slice(0, 90) + '…')))), h('p.hint', 'Kaynak: Vikipedi, CC BY-SA 4.0')].filter(Boolean));
  };
  async function load(lang) {
    const me = ++tok; out.replaceChildren(h('p.empty', 'Vikipedi’ye bakılıyor…'));
    try {
      let L = await ask(lang, q0), used = lang; const w = q0.split(' '), z = stem(lower(w[w.length - 1])), q1 = [...w.slice(0, -1), z].join(' '); if (!L.length && lang === 'tr' && z.length > 4 && lower(q1) !== lower(q0)) L = await ask(lang, q1);
      if (!L.length && lang === 'tr') { L = await ask('en', q0); used = 'en'; } if (!open || me !== tok) return; const same = p => { const t = lower(p.title); return t === lower(q0) || t === lower(q1) ? 0 : 1; }; L.sort((a, b) => same(a) - same(b)); // adı birebir tutan madde öne
      if (L.length) page(L[0], used, L.slice(1)); else out.replaceChildren(h('p.empty', 'Vikipedi’de bir şey bulunamadı.'));
    } catch (e) { console.warn(e); if (open && me === tok) out.replaceChildren(h('p.empty', navigator.onLine === false ? 'İnternet bağlantın yok. Vikipedi için internet gerekiyor.' : 'Vikipedi’ye ulaşılamadı.'), h('button.btn.wide', { type: 'button', onclick: () => load(lang) }, 'Tekrar dene')); }
  }
  load('tr'); return s;
}
