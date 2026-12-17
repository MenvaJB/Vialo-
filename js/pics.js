// Pictures (emoji) for concrete words, memory hooks for key words, and el/la colouring.
import { h } from './util.js';
import { lexKey } from './gate.js';
import { lexNow } from './vocab.js';

let P = null, M = null, NL = null;
export async function loadPics() {
  if (!P) [P, M] = await Promise.all([fetch('data/pics.json').then(r => r.json()), fetch('data/mnemo.json').then(r => r.json())]);
}
export const pic = (es) => (P && es ? P[lexKey(es)] : null) || null;
export const mnemo = (es) => (M && es ? M[lexKey(es)] : null) || null;
// Picture for a Dutch meaning (answer options show the picture next to the meaning).
export function picNl(nl) {
  const lex = lexNow();
  if (!P || !lex) return null;
  if (!NL) { NL = {}; for (const k in P) { const v = lex[k]; if (v && !(v[0] in NL)) NL[v[0]] = P[k]; } }
  return NL[nl] || null;
}
// A picture strong enough to test with: a thing (noun). Answer options never share a picture.
export function picStrong(es) {
  const lex = lexNow();
  if (!pic(es) || !lex) return false;
  const v = lex[lexKey(es)];
  return !!v && /^(de|het) /.test(v[0]);
}
// "el perro" → article in blue (masculine), "la casa" → red (feminine).
export function gender(es) {
  const m = String(es).match(/^(el|los|un|unos|la|las|una|unas)\s/i);
  if (!m) return null;
  return /^(el|los|un|unos)$/i.test(m[1]) ? 'm' : 'f';
}
export function esWord(es) {
  const g = gender(es);
  if (!g) return es;
  const i = es.indexOf(' ');
  return h('span', null, h('span', { class: 'art g-' + g }, es.slice(0, i)), es.slice(i));
}
