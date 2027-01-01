// Küçük yardımcılar: DOM, ikonlar, cam panel, bildirim.
export const $ = (s, r = document) => r.querySelector(s);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const pct = v => '%' + Math.round(clamp(v || 0, 0, 1) * 100);

export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c != null && c !== false) el.append(c);
  return el;
}

const P = {
  home: '<path d="M4 11.2 12 4.5l8 6.7V19a1.5 1.5 0 0 1-1.5 1.5H14V15h-4v5.5H5.5A1.5 1.5 0 0 1 4 19z"/>',
  books: '<rect x="4" y="4.5" width="4" height="15" rx="1.2"/><rect x="8" y="6.5" width="4" height="13" rx="1.2"/><path d="m13.6 7.5 3-.8a1 1 0 0 1 1.2.7l2.9 10.8a1 1 0 0 1-.7 1.2l-2.4.7a1 1 0 0 1-1.2-.7z"/>',
  note: '<path d="M6 4.5h12A1.5 1.5 0 0 1 19.5 6v8.5L14.5 19.5H6A1.5 1.5 0 0 1 4.5 18V6A1.5 1.5 0 0 1 6 4.5z"/><path d="M14.5 19v-4.5H19M8 9h8M8 12.5h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M14.5 5 7.5 12l7 7"/>',
  next: '<path d="m9.5 5 7 7-7 7"/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" stroke-width="2.6"/>',
  aa: '<path d="m3 17.5 3.4-8.5 3.4 8.5M4.2 14.8h4.4M11.5 17.5 16 6l4.5 11.5M13 13.8h6"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 4.5 4.5"/>',
  mark: '<path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-4.5L6 20V5.5a1 1 0 0 1 1-1z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  more: '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12"/>',
  edit: '<path d="m5 19 .8-3.6L16.2 5a1.5 1.5 0 0 1 2.1 0l.7.7a1.5 1.5 0 0 1 0 2.1L8.6 18.2z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3.5v1.8M12 18.7v1.8M3.5 12h1.8M18.7 12h1.8M6 6l1.3 1.3M16.7 16.7 18 18M18 6l-1.3 1.3M7.3 16.7 6 18"/>',
  moon: '<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z"/>',
  warm: '<path d="M12 3.5c.6 3.2 5 5 5 9.7a5 5 0 0 1-10 0c0-1.8.9-3 1.8-3.9.2 1.4.9 2.1 1.7 2.3C10 8.8 10.4 5.8 12 3.5z"/>',
  share: '<path d="M12 15V4M8 7.5 12 3.5l4 4M6.5 11H5.5v9h13v-9h-1"/>',
  grid: '<rect x="4.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="4.5" y="13.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="13.5" width="6" height="6" rx="1.5"/>',
  rows: '<path d="M4.5 7h15M4.5 12h15M4.5 17h9"/>',
  undo: '<path d="M8.5 5 4.5 9l4 4M5 9h9a5 5 0 0 1 0 10h-3"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="2.2"/><circle cx="9" cy="10" r="1.6"/><path d="m5 17 4.5-4 3 2.6 3-3.1L20 17"/>',
  star: '<path d="m12 4.2 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.6l-4.8 2.5.9-5.4L4.2 9.9l5.4-.8z"/>',
  pin: '<path d="M9 4.5h6l-.8 5.7 3.1 2.9v1.7H6.7v-1.7l3.1-2.9zM12 14.8v5"/>',
  wiki: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.3 2.3 3.4 5 3.4 8s-1.1 5.7-3.4 8c-2.3-2.3-3.4-5-3.4-8S9.7 6.3 12 4z"/>',
  ai: '<path d="M11 4.5c.7 4.2 2.3 5.8 6.5 6.5-4.2.7-5.8 2.3-6.5 6.5-.7-4.2-2.3-5.8-6.5-6.5 4.2-.7 5.8-2.3 6.5-6.5z"/><path d="M18.2 15.5c.3 1.7 1 2.4 2.7 2.7-1.7.3-2.4 1-2.7 2.7-.3-1.7-1-2.4-2.7-2.7 1.7-.3 2.4-1 2.7-2.7z"/>',
  down: '<path d="M5 5.5h14v4H5zM6.5 9.5v9a1.2 1.2 0 0 0 1.2 1.2h8.6a1.2 1.2 0 0 0 1.2-1.2v-9M12 12v4.6M9.8 14.6l2.2 2.2 2.2-2.2"/>',
  up: '<path d="M12 19V5.5M6 11l6-6 6 6"/>',
  stop: '<rect x="7.5" y="7.5" width="9" height="9" rx="2" fill="currentColor"/>',
  what: '<circle cx="12" cy="12" r="8"/><path d="M9.7 9.8a2.4 2.4 0 1 1 3.3 2.3c-.7.3-1 .8-1 1.6"/><path d="M12 16.4h.01" stroke-width="2.4"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
  page: '<path d="M7 3.5h7l4.5 4.5V19A1.5 1.5 0 0 1 17 20.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5z"/><path d="M14 3.5V8h4.5"/>',
  text: '<path d="M4.5 6h15M4.5 10h15M4.5 14h15M4.5 18h9"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
};
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = P[name] || '';
  return s;
}
export const ibtn = (name, label, onclick, cls = '') =>
  h('button.ib' + (cls ? '.' + cls : ''), { type: 'button', 'aria-label': label, onclick }, icon(name));

// ---- alttan açılan cam panel
const stack = [];
// grow: tutamaç yukarı çekilince panel tam boya uzar, aşağı çekilince önce eski boyuna döner
export function sheet(content, { dim = true, cls = '', onclose, grow } = {}) {
  const panel = h('div.panel.glass' + (cls ? '.' + cls : ''), { role: 'dialog', 'aria-modal': 'true' }, h('div.grab'), h('div.pbody', content));
  const wrap = h('div.sheet' + (dim ? '.dim' : ''), panel);
  let done = false;
  const api = {
    el: wrap, panel, body: panel.lastChild,
    close() {
      if (done) return; done = true;
      stack.splice(stack.indexOf(api), 1);
      if (vv) { vv.removeEventListener('resize', kb); vv.removeEventListener('scroll', kb); }
      wrap.classList.remove('on'); panel.style.transform = '';
      setTimeout(() => wrap.remove(), 340);
      onclose?.();
    },
    morph(fn) { // içerik değişince panel yeni boyuna yaylanarak uzar
      const a = panel.offsetHeight; fn(); const b = panel.offsetHeight; if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
      if (Math.abs(a - b) > 2) panel.animate([{ height: a + 'px' }, { height: b + 'px' }], { duration: 420, easing: 'cubic-bezier(.3,1.25,.4,1)' });
      panel.lastChild.lastElementChild?.animate([{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
    },
  };
  wrap.addEventListener('click', e => { if (e.target === wrap) api.close(); });
  // Tutamaç: aşağı çekince kapanır, yukarı çekince (grow) uzar
  let y0 = null, dy = 0, h0 = 0, full = false; const smooth = !matchMedia('(prefers-reduced-motion:reduce)').matches;
  const grab = panel.firstChild, soft = d => 14 * (1 - 1 / (d / 60 + 1));
  const size = on => { const a = panel.offsetHeight; full = on; panel.style.height = ''; panel.classList.toggle('tall', on); panel.classList.toggle('grown', on); const b = panel.offsetHeight; if (smooth && a !== b) panel.animate([{ height: a + 'px' }, { height: b + 'px' }], { duration: 460, easing: 'cubic-bezier(.3,1.25,.4,1)' }); };
  grab.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; dy = 0; h0 = panel.offsetHeight; panel.style.transition = 'none'; }, { passive: true });
  grab.addEventListener('touchmove', e => {
    e.preventDefault(); dy = e.touches[0].clientY - y0;
    if (grow && !full && dy < 0) { const M = wrap.clientHeight - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--st')) || 0) - 26, H = h0 - dy; panel.style.maxHeight = 'none'; panel.style.height = (H > M ? M + soft(H - M) : H) + 'px'; return; }
    if (full && dy > 0) { panel.style.height = Math.max(140, h0 - dy) + 'px'; return; }
    panel.style.transform = dy > 0 ? `translateY(${dy}px)` : `translateY(${-soft(-dy)}px) scaleY(${1 + .03 * (1 - 1 / (-dy / 90 + 1))})`;
  }, { passive: false });
  const end = () => {
    panel.style.transition = ''; panel.style.maxHeight = ''; panel.style.transform = '';
    if (grow && !full && dy < 0) return size(dy < -45); if (full && dy > 0) return dy > h0 * .62 ? api.close() : size(dy < 45); if (dy > 70) api.close();
  };
  grab.addEventListener('touchend', end); grab.addEventListener('touchcancel', end); if (grow) grab.addEventListener('click', () => size(!full));
  // Klavye açılınca panel üstüne çıksın
  const vv = window.visualViewport, kb = () => { const k = Math.max(0, innerHeight - vv.height - vv.offsetTop); wrap.style.paddingBottom = k > 60 ? k + 'px' : ''; if (k > 60) scrollTo(0, 0); api.onkb?.(); };
  if (vv) { vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb); }
  $('#toast').classList.remove('on');
  $('#layers').append(wrap);
  stack.push(api);
  wrap.offsetWidth; wrap.classList.add('on');
  return api;
}
export const topSheet = () => stack[stack.length - 1];
export const closeSheets = () => [...stack].forEach(s => s.close());

export function menu(title, items) {
  const s = sheet([title && h('h3.mt', title), h('div.menu', items.filter(Boolean).map(i =>
    h('button', { type: 'button', class: i.danger ? 'danger' : null, onclick: () => { s.close(); i.run(); } }, icon(i.icon), h('span', i.label, i.sub && h('small', i.sub)))))]);
  return s;
}
export const ask = (title, text, yes, danger) => new Promise(res => {
  let v = false;
  const s = sheet([h('h3.mt', title), text && h('p.mp', text), h('div.acts',
    h('button.btn', { type: 'button', onclick: () => s.close() }, 'Vazgeç'),
    h('button.btn.' + (danger ? 'red' : 'pri'), { type: 'button', onclick: () => { v = true; s.close(); } }, yes))], { onclose: () => res(v) });
});

let tt;
export function toast(msg, action) {
  const t = $('#toast');
  t.replaceChildren(h('span', msg), action ? h('button', { type: 'button', onclick: () => { t.classList.remove('on'); action.run(); } }, action.label) : '');
  t.classList.add('on'); clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove('on'), action ? 7000 : 2600);
}
export function busy(msg) {
  const b = $('#busy');
  if (msg == null) { b.classList.remove('on'); return; }
  $('span', b).textContent = msg; b.classList.add('on');
}

export function dur(min) {
  if (min < 1) return '1 dk’dan az';
  if (min < 60) return Math.round(min) + ' dk';
  const s = Math.floor(min / 60), d = Math.round(min % 60);
  return s + ' sa' + (d ? ' ' + d + ' dk' : '');
}
export function cleanTitle(t) {
  t = String(t || '');
  try { t = decodeURIComponent(t); } catch { /* % işareti gerçek metin */ }
  return t.normalize('NFC').replace(/\.(epub|pdf)$/i, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–.,]+|[\s\-–,]+$/g, '') || 'Adsız kitap';
}
