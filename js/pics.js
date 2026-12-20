// Hand-drawn word pictures (shown only while a word is being learned) and el/la colouring.
import { h, svg } from './util.js';
import { lexKey } from './gate.js';
import { get } from './store.js';

let W = null;
export async function loadPics() { if (!W) W = await (await fetch('data/wicons.json')).json(); }
// id of the drawing for a word, or null
export const pic = (es) => (W && es ? W.map[lexKey(es)] : null) || null;
// Drawing by its own id (for things that are not a lexicon word, like the parts of the day).
export function picOf(id, cls = '') {
  if (!W || !W.svg[id]) return null;
  return svg(`<svg class="wi ${cls}" viewBox="0 0 64 64" aria-hidden="true">${W.svg[id]}</svg>`);
}
export function picEl(es, cls = '') {
  const id = pic(es);
  if (!id) return null;
  const el = svg(`<svg class="wi ${cls}" viewBox="0 0 64 64" aria-hidden="true">${W.svg[id]}</svg>`);
  return el;
}
// "el perro" → article in blue (masculine), "la casa" → red (feminine).
// Pictures stay with a word while it is being learned and disappear once it is really known:
// when the memory model says you will still remember it three weeks from now.
export const MASTER_DAYS = 21;
export function learning(es) {
  const c = get().cards['w:' + es];
  return !c || c.c.s < MASTER_DAYS;
}
// Small picture for a word that is still being learned (null otherwise).
export function helpPic(es, cls = 'mpic') {
  if (!es || !learning(es)) return null;
  const p = picEl(es); return p ? h('span', { class: cls }, p) : null;
}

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
