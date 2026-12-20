// DOM + small helpers shared by every screen.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}
export const svg = (markup) => { const t = document.createElement('template'); t.innerHTML = markup.trim(); return t.content.firstChild; };

export const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const pick = (a) => a[Math.random() * a.length | 0];
export const sample = (a, n) => shuffle(a).slice(0, n);
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const sleep = (ms) => new Promise(r => setTimeout(r, ms));
export const uniq = (a, key = x => x) => { const s = new Set(); return a.filter(x => { const k = key(x); if (s.has(k)) return false; s.add(k); return true; }); };

// Lenient compare: case, punctuation and spacing never count; accents count unless `loose`.
export function norm(s, loose = false) {
  let t = String(s).toLowerCase().replace(/[¿?¡!.,;:«»"“”'’()…\-–—]/g, ' ').replace(/\s+/g, ' ').trim();
  if (loose) t = t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ñ/g, 'n');
  return t;
}
export const tokens = (s) => norm(s).split(' ').filter(Boolean);

export function dayKey(d = new Date()) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4);
  return z.toISOString().slice(0, 10);
}
export const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);

// Seeded PRNG so a unit's mosaic tile always looks the same.
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; }; }
export const hash = (str) => { let x = 2166136261; for (const c of str) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; };

export function toast(msg, ms = 2200) {
  const t = h('div', { class: 'toast' }, msg);
  document.getElementById('app').append(t);
  setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, ms);
}

// iOS 18+ gives a light haptic tick when a native switch toggles; elsewhere vibrate() if present.
export function haptic(kind = 'light') {
  try {
    if (navigator.vibrate) { navigator.vibrate(kind === 'heavy' ? [12, 40, 18] : 10); return; }
    const l = document.getElementById('haptic-label');
    if (l) { l.click(); if (kind === 'heavy') setTimeout(() => l.click(), 90); }
  } catch {}
}

// A Dutch translation that stays hidden until you tap the Spanish it belongs to.
export const tr = (text, tag = 'small', cls = '') => h(tag, { class: 'tr ' + cls }, text);
document.addEventListener('click', (e) => {
  let n = e.target;
  for (let i = 0; i < 5 && n && n !== document.body; i++, n = n.parentElement) {
    if (n.classList?.contains('tr')) { n.classList.add('on'); return; }
    const t = n.querySelector?.(':scope > .tr, :scope > * > .tr');
    if (t) { n.querySelectorAll('.tr').forEach(x => x.classList.add('on')); return; }
  }
}, true);
