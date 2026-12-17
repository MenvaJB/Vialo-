// Hand-drawn word pictures (shown only while a word is being learned) and el/la colouring.
import { h, svg } from './util.js';
import { lexKey } from './gate.js';

let W = null;
export async function loadPics() { if (!W) W = await (await fetch('data/wicons.json')).json(); }
// id of the drawing for a word, or null
export const pic = (es) => (W && es ? W.map[lexKey(es)] : null) || null;
export function picEl(es, cls = '') {
  const id = pic(es);
  if (!id) return null;
  const el = svg(`<svg class="wi ${cls}" viewBox="0 0 64 64" aria-hidden="true">${W.svg[id]}</svg>`);
  return el;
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
