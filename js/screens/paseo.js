// El paseo: your street as a little game. Walk along the façades of your barrio, step inside shops,
// greet the neighbours, and follow the marker to today's errand. Tap the pavement to walk there.
import { h, hash, dayKey, tr } from '../util.js';
import { icon } from '../icons.js';
import { get, save } from '../store.js';
import { speak, sfx, stopSpeech } from '../audio.js';
import { picOf } from '../pics.js';
import { skyline } from '../spain.js';
import { skyClass, skyFx, skyPhase, weather, WX, wxNow } from '../world.js';
import { openPlace, PLACES } from './barrio.js';

const H = 420;                       // height of the street layer (px), ground line at the bottom
// Façade colours per city: walls, trims, shutters.
const PAL = {
  Madrid: [['#E7B97A', '#F3E2C4', '#2E6B4F'], ['#C9694A', '#F0DCC0', '#2E6B4F'], ['#EFD9B0', '#FFFFFF', '#7A3B2A'], ['#D98E5F', '#F6E7CF', '#2E4E7A']],
  Sevilla: [['#FBF6EC', '#E7B533', '#2E6B4F'], ['#F2C14E', '#FBF6EC', '#7A3B2A'], ['#FBF6EC', '#C9694A', '#2E4E7A'], ['#E9A877', '#FBF6EC', '#2E6B4F']],
  Barcelona: [['#E8CFC0', '#FFF8EE', '#3E6E73'], ['#CFD9D2', '#FFF8EE', '#7A3B2A'], ['#F0E1B9', '#FFF8EE', '#3E6E73'], ['#D9B8A6', '#FFF8EE', '#2E4E7A']],
  Valencia: [['#F4B183', '#FFF4E4', '#2E6B4F'], ['#FBEBD0', '#3A5BB0', '#2E4E7A'], ['#EFC0A0', '#FFF4E4', '#7A3B2A'], ['#F7D9A0', '#FFF4E4', '#2E6B4F']],
  Granada: [['#FBF8F2', '#C9694A', '#2E6B4F'], ['#F3EEE3', '#8B5E34', '#7A3B2A'], ['#FBF8F2', '#3A5BB0', '#2E4E7A'], ['#EDE3D1', '#C9694A', '#2E6B4F']],
};
// The street, left to right. kind: house | shop | plaza | metro.
const STREET = [
  { id: 'casa', kind: 'house', w: 250, es: 'Tu casa', npc: 'vecina' },
  { id: 'panaderia', kind: 'shop', w: 230, es: 'Panadería', pic: 'brood', k: '#C9861A' },
  { id: 'peluqueria', kind: 'shop', w: 220, es: 'Peluquería', pic: 's-kapper', k: '#7D3F78' },
  { id: 'plaza', kind: 'plaza', w: 420, es: 'La plaza', npc: 'cat' },
  { id: 'quiosco', kind: 'kiosk', w: 150, es: 'Quiosco', pic: 'krant' },
  { id: 'bar', kind: 'shop', w: 260, es: 'Bar', pic: 'bier', k: '#B0472C', terrace: true, npc: 'friend' },
  { id: 'mercado', kind: 'market', w: 300, es: 'Mercado', pic: 'fruit', k: '#2E8C72', npc: 'vendor' },
  { id: 'farmacia', kind: 'shop', w: 220, es: 'Farmacia', pic: 'apotheek', k: '#1E9461', cross: true },
  { id: 'churreria', kind: 'shop', w: 230, es: 'Churrería', pic: 'chocolade', k: '#C9861A' },
  { id: 'correos', kind: 'shop', w: 230, es: 'Correos', pic: 'doos', k: '#E3B21A' },
  { id: 'metro', kind: 'metro', w: 240, es: 'Metro', pic: 'metro', k: '#D9352B' },
];

/* ───── drawing ───── */
const win = (x, y, c, bal, flowers, open) => {
  const sh = c[2];
  return `<g transform="translate(${x} ${y})">
    <rect x="0" y="0" width="34" height="50" rx="2" class="wf"/><rect x="3" y="3" width="28" height="44" class="${open ? 'wo' : 'wg'}"/>
    ${open ? `<rect x="-13" y="0" width="13" height="50" fill="${sh}" class="sh"/><rect x="34" y="0" width="13" height="50" fill="${sh}" class="sh"/>` : `<rect x="3" y="3" width="28" height="30" fill="${sh}" class="sh"/>`}
    ${open ? '' : Array.from({ length: 5 }, (_, i) => `<path d="M3 ${8 + i * 6}h28" class="shl"/>`).join('')}
    ${bal ? `<rect x="-8" y="46" width="50" height="4" class="balc"/><path d="M-6 50v14M42 50v14M-8 64h50" class="iron"/>${Array.from({ length: 7 }, (_, i) => `<path d="M${-2 + i * 6.5} 50v14" class="iron t"/>`).join('')}` : ''}
    ${flowers ? `<rect x="-4" y="38" width="14" height="9" rx="2" class="pot"/><circle cx="0" cy="36" r="4" class="ger"/><circle cx="6" cy="34" r="4.5" class="ger"/><circle cx="3" cy="31" r="3.5" class="leaf"/>` : ''}
  </g>`;
};
function facade(b, i, city) {
  const P = (PAL[city] || PAL.Madrid)[i % 4], w = b.w, r = (s) => hash(city + b.id + s) % 100;
  const floors = 2 + (r('f') % 2), top = H - 120 - floors * 92;
  let s = `<rect x="0" y="${top}" width="${w}" height="${H - top}" fill="${P[0]}" class="wall"/>
    <rect x="-4" y="${top - 10}" width="${w + 8}" height="12" fill="${P[1]}" class="corn"/><rect x="0" y="${top + 2}" width="${w}" height="6" fill="#000" opacity=".06"/>`;
  if (r('roof') < 50) s += `<path d="M-6 ${top - 10} L${w / 2} ${top - 34} L${w + 6} ${top - 10}z" class="roof"/>`;
  const cols = Math.max(2, Math.floor((w - 40) / 70));
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const x = 28 + c * ((w - 56 - 34) / Math.max(1, cols - 1)), y = top + 30 + f * 92;
    s += win(x, y, P, f === 0 || r('b' + f + c) < 40, r('g' + f + c) < 35, r('o' + f + c) < 45);
  }
  // ground floor
  const gy = H - 112;
  s += `<rect x="0" y="${gy - 6}" width="${w}" height="6" fill="${P[1]}"/><rect x="0" y="${H - 14}" width="${w}" height="14" class="plinth"/>`;
  if (b.kind === 'house') {
    s += `<path d="M${w / 2 - 30} ${H - 14}v-74a30 30 0 0 1 60 0v74z" class="door"/><path d="M${w / 2} ${H - 14}v-100" class="doorl"/>
      <circle cx="${w / 2 - 8}" cy="${H - 52}" r="2.5" class="knob"/><circle cx="${w / 2 + 8}" cy="${H - 52}" r="2.5" class="knob"/>
      <rect x="${w / 2 - 12}" y="${gy - 34}" width="24" height="18" rx="3" class="plaque"/><text x="${w / 2}" y="${gy - 21}" class="num">14</text>
      ${win(26, gy + 10, P, false, true, false)}${win(w - 60, gy + 10, P, false, false, false)}`;
  } else if (b.kind === 'shop') {
    const dw = 46, dx = w / 2 - dw / 2;
    s += `<rect x="18" y="${gy + 14}" width="${dx - 30}" height="70" rx="3" class="vit"/><rect x="${dx + dw + 12}" y="${gy + 14}" width="${w - dx - dw - 30}" height="70" rx="3" class="vit"/>
      <rect x="${dx}" y="${gy + 6}" width="${dw}" height="92" rx="3" class="sdoor"/><rect x="${dx + 6}" y="${gy + 14}" width="${dw - 12}" height="44" class="vit"/>
      <g class="awning">${Array.from({ length: Math.ceil(w / 22) }, (_, k) => `<path d="M${k * 22} ${gy - 4}h22v26q-5.5 8-11 0q-5.5 8-11 0z" fill="${k % 2 ? '#FFF8EE' : b.k}"/>`).join('')}<path d="M0 ${gy - 4}h${w}" class="awl"/></g>
      <rect x="${w / 2 - 62}" y="${gy - 46}" width="124" height="34" rx="5" class="sign"/><text x="${w / 2}" y="${gy - 23}" class="signt">${b.es}</text>
      ${b.cross ? `<g class="cross" transform="translate(${w - 34} ${gy - 60})"><path d="M8 0h10v8h8v10h-8v8H8v-8H0V8h8z"/></g>` : ''}`;
    if (b.terrace) s += [0, 1].map(k => `<g transform="translate(${30 + k * 140} ${H - 58})"><path d="M30 -60v60" class="pole"/><path d="M0 -58q30 -22 60 0z" fill="${b.k}" class="umb"/>
      <ellipse cx="30" cy="34" rx="18" ry="4" class="tblt"/><path d="M30 34v18" class="pole"/><rect x="2" y="30" width="10" height="22" rx="3" class="chair"/><rect x="48" y="30" width="10" height="22" rx="3" class="chair"/></g>`).join('');
  } else if (b.kind === 'market') {
    s += `<path d="M10 ${gy + 100}V${gy - 10}a${w / 2 - 10} 70 0 0 1 ${w - 20} 0V${gy + 100}" class="mkt"/>
      ${Array.from({ length: 7 }, (_, k) => `<path d="M${30 + k * ((w - 60) / 6)} ${gy + 100}V${gy - 2}" class="mktb"/>`).join('')}
      <rect x="${w / 2 - 70}" y="${gy - 56}" width="140" height="30" rx="5" class="sign"/><text x="${w / 2}" y="${gy - 35}" class="signt">Mercado</text>
      ${[0, 1, 2].map(k => `<g transform="translate(${36 + k * 84} ${H - 60})"><rect width="64" height="10" rx="2" class="stall"/><circle cx="12" cy="-3" r="7" class="fr1"/><circle cx="28" cy="-4" r="7" class="fr2"/><circle cx="44" cy="-3" r="7" class="fr3"/><path d="M4 10v36M60 10v36" class="pole"/></g>`).join('')}`;
  } else if (b.kind === 'kiosk') {
    // a green newspaper kiosk on the edge of the plaza; no building behind it
    return `<svg class="bld" viewBox="0 -40 ${w} ${H + 40}" width="${w}" height="${H + 40}" style="left:${b.x}px" aria-hidden="true">
      <rect x="0" y="${H - 150}" width="${w}" height="150" class="plz"/><path d="M0 ${H - 150}h${w}" class="plzl"/>
      <g transform="translate(${w / 2 - 55} ${H - 190})">
        <path d="M-8 26L55 0l63 26z" class="kroof"/><rect x="-8" y="26" width="126" height="10" class="ktrim"/>
        <rect x="0" y="36" width="110" height="140" class="kbody"/>
        <rect x="10" y="48" width="90" height="56" rx="2" class="vit"/>
        ${[0, 1, 2, 3].map(k => `<rect x="${16 + k * 21}" y="54" width="16" height="22" class="mag m${k}"/>`).join('')}
        ${[0, 1, 2, 3].map(k => `<rect x="${16 + k * 21}" y="80" width="16" height="20" class="mag m${3 - k}"/>`).join('')}
        <rect x="6" y="112" width="98" height="10" class="ktrim"/>
        ${[0, 1, 2].map(k => `<rect x="${12 + k * 32}" y="124" width="24" height="16" class="paper"/><path d="M${15 + k * 32} 129h18M${15 + k * 32} 134h12" class="pline"/>`).join('')}
        <rect x="30" y="2" width="50" height="16" rx="3" class="ksign"/><text x="55" y="14" class="ksignt">PRENSA</text>
      </g></svg>`;
  } else if (b.kind === 'metro') {
    s += `<rect x="20" y="${gy + 10}" width="${w - 120}" height="86" rx="3" class="vit"/>
      <g transform="translate(${w - 76} ${gy - 60})"><path d="M20 0v150" class="pole t"/><path d="M20 -20l26 22-26 22-26-22z" class="msign"/><text x="20" y="7" class="mtext">Metro</text></g>
      <path d="M${w - 110} ${H}v-40h60v40" class="stairs"/>${[0, 1, 2, 3].map(k => `<path d="M${w - 106} ${H - 32 + k * 8}h52" class="step"/>`).join('')}`;
  }
  return `<svg class="bld" viewBox="0 -40 ${w} ${H + 40}" width="${w}" height="${H + 40}" style="left:${b.x}px" aria-hidden="true">${s}</svg>`;
}
function plazaSVG(b, city) {
  const w = b.w;
  return `<svg class="bld plaza" viewBox="0 -40 ${w} ${H + 40}" width="${w}" height="${H + 40}" style="left:${b.x}px" aria-hidden="true">
    <rect x="0" y="${H - 150}" width="${w}" height="150" class="plz"/>
    <path d="M0 ${H - 150}h${w}" class="plzl"/>
    ${[40, w - 90].map(x => `<g transform="translate(${x} ${H - 220})"><path d="M25 70v130" class="trunk"/><circle cx="25" cy="50" r="44" class="crown"/><circle cx="5" cy="40" r="5" class="orng"/><circle cx="38" cy="30" r="5" class="orng"/><circle cx="30" cy="62" r="5" class="orng"/><circle cx="12" cy="66" r="5" class="orng"/></g>`).join('')}
    <g transform="translate(${w / 2 - 70} ${H - 92})"><ellipse cx="70" cy="70" rx="76" ry="18" class="fbase"/><path d="M0 70v-20h140v20" class="fbowl"/><ellipse cx="70" cy="50" rx="70" ry="12" class="fwater"/>
      <rect x="62" y="0" width="16" height="50" class="fcol"/><ellipse cx="70" cy="0" rx="26" ry="7" class="fbowl2"/><path d="M70 -4q-14 -26 -30 4M70 -4q14 -26 30 4" class="spray"/></g>
    <g transform="translate(${w - 150} ${H - 52})"><rect width="70" height="8" rx="2" class="bench"/><path d="M6 8v18M64 8v18M0 -14h70" class="benchl"/></g></svg>`;
}

/* ───── characters ───── */
const personSVG = (shirt, hair, skirt) => `<svg viewBox="0 0 40 80" class="person" aria-hidden="true">
  <g class="legs"><path class="leg l1" d="M16 52v24"/><path class="leg l2" d="M24 52v24"/></g>
  ${skirt ? `<path d="M11 44h18l4 16H7z" fill="${shirt}" class="ol"/>` : ''}<rect x="11" y="26" width="18" height="${skirt ? 22 : 28}" rx="7" fill="${shirt}" class="ol"/>
  <g class="arms"><path class="arm a1" d="M12 30l-4 18"/><path class="arm a2" d="M28 30l4 18"/></g>
  <circle cx="20" cy="15" r="10" class="skin ol"/><path d="M10 14c0-9 20-9 20 0c-4-4-14-5-20 0z" fill="${hair}" class="ol"/>
  <circle cx="17" cy="16" r="1.2" class="eye"/><circle cx="23" cy="16" r="1.2" class="eye"/></svg>`;
const catSVG = `<svg viewBox="0 0 60 34" class="pcat" aria-hidden="true"><ellipse cx="32" cy="22" rx="22" ry="11" class="catb"/><circle cx="12" cy="14" r="9" class="catb"/>
  <path d="M5 8l2-9 6 6zM16 6l4-8 3 8z" class="catb"/><path d="M8 14h3M14 14h3" class="cateye"/><path d="M52 24c8 2 8-10 2-10" class="cattail"/></svg>`;

export function paseo(city, lvl, ctx) {
  stopSpeech();
  const g = get().profile?.g, today = new Date().getDay(), errand = ctx.recados?.find(r => r.dow === today);
  const errandId = errand ? { 1: 'mercado', 2: 'farmacia', 3: 'correos', 4: 'peluqueria', 5: 'panaderia', 0: 'churreria', 6: 'bar' }[today] : null;
  const done = get().life?.recado === dayKey();
  let x = 0; const S = STREET.map(b => ({ ...b, x: (x += b.w) - b.w })); const W = x;
  const doorX = (b) => b.x + b.w / 2;
  const W1 = WX[wxNow(city)];
  // who stands where, and what they say (all recorded lines)
  const NPC = {
    vecina: { name: (ctx.neighbour || 'Lucía'), shirt: '#C8553D', hair: '#3B2A1E', skirt: true, line: [W1.say, W1.sayNl] },
    friend: { name: ctx.friend || 'Pablo', shirt: '#3A5BB0', hair: '#2A2420', line: ['¿Quedamos esta tarde para tomar algo?', 'Spreken we vanmiddag af om iets te drinken?'] },
    vendor: { name: 'Frutera', shirt: '#2E8C72', hair: '#8B5E34', skirt: true, line: ['¡Hola, cariño! ¿Qué te pongo hoy?', 'Hoi schat! Wat mag het vandaag zijn?'] },
  };

  const world = h('div', { class: 'pw-world', style: { width: W + 'px' } });
  const back = h('div', { class: 'pw-back' }, skyline(city, 'pw-sky'));
  let html = '';
  S.forEach((b, i) => { html += b.kind === 'plaza' ? plazaSVG(b, city) : facade(b, i, city); });
  world.innerHTML = `<div class="pw-pave"></div><div class="pw-road"></div>` + html
    + S.filter((b, i) => i % 2 === 1).map(b => `<svg class="lamp" style="left:${b.x - 8}px" viewBox="0 0 24 210"><path d="M12 210V40" class="lp"/><path d="M12 40c0-14 10-16 10-26" class="lp"/><path d="M14 10h16l-3 14h-10z" class="lh"/><circle cx="22" cy="20" r="${['night', 'dusk'].includes(skyPhase()) ? 14 : 0}" class="lglow"/></svg>`).join('');
  // doors, npcs, errand marker
  const doors = S.filter(b => b.kind !== 'plaza').map(b => {
    const el = h('button', { class: 'pw-door', style: { left: doorX(b) - 34 + 'px' }, onclick: (e) => { e.stopPropagation(); walkTo(doorX(b), () => enter(b)); } },
      h('span', { class: 'pw-enter' }, b.kind === 'house' ? 'Entrar en casa' : 'Entrar'));
    world.append(el); return [b, el];
  });
  if (errandId && !done) { const b = S.find(s => s.id === errandId); world.append(h('div', { class: 'pw-quest', style: { left: doorX(b) - 14 + 'px' } }, '!')); }
  const npcEls = [];
  S.forEach(b => {
    if (!b.npc) return;
    if (b.npc === 'cat') { const c = h('button', { class: 'pw-npc cat', style: { left: b.x + b.w - 136 + 'px' }, onclick: (e) => { e.stopPropagation(); say(c, ['¡Miau!', 'Miauw!'], true); } }); c.innerHTML = catSVG; world.append(c); return; }
    const n = NPC[b.npc]; const off = b.kind === 'house' ? b.w / 2 + 48 : b.kind === 'market' ? 40 : b.w - 70;
    const el = h('button', { class: 'pw-npc', style: { left: b.x + off + 'px' }, onclick: (e) => { e.stopPropagation(); walkTo(b.x + off - 40, () => say(el, n.line)); } });
    el.innerHTML = personSVG(n.shirt, n.hair, n.skirt); el.append(h('span', { class: 'pw-name' }, n.name)); world.append(el); npcEls.push(el);
  });
  const me = h('div', { class: 'pw-me' }); me.innerHTML = personSVG(g === 'f' ? '#F0AE2E' : '#1F3C88', '#5A3E2A', g === 'f');
  world.append(me);

  // bubbles
  let bubble = null;
  function say(el, [es, nl], noVoice) {
    bubble?.remove();
    bubble = h('div', { class: 'pw-bubble', style: { left: (parseFloat(el.style.left) + 20) + 'px' } }, h('b', null, es), tr(nl));
    world.append(bubble); sfx('tap'); if (!noVoice) speak(es, { alt: true });
    const mine = bubble; setTimeout(() => { if (bubble === mine) { mine.classList.add('out'); setTimeout(() => mine.remove(), 300); } }, 6500);
  }

  // walking
  let pos = doorX(S[0]) + 40, target = pos, onArrive = null, last = 0, raf = 0;
  const view = h('div', { class: 'pw-view', onclick: (e) => { const r = view.getBoundingClientRect(); walkTo(e.clientX - r.left - camX()); } }, back, world);
  const camX = () => -Math.max(0, Math.min(W - view.clientWidth, pos - view.clientWidth * 0.45));
  view.addEventListener('mousedown', (e) => e.preventDefault());
  function walkTo(tx, cb) { target = Math.max(20, Math.min(W - 20, tx)); onArrive = cb || null; if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } }
  function step(t) {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    const d = target - pos, v = 190 * dt;
    if (Math.abs(d) <= v) { pos = target; me.classList.remove('walking'); raf = 0; place(); const cb = onArrive; onArrive = null; cb?.(); return; }
    pos += Math.sign(d) * v; me.classList.add('walking'); me.classList.toggle('left', d < 0); place();
    raf = requestAnimationFrame(step);
  }
  view.addEventListener('scroll', () => { view.scrollLeft = 0; view.scrollTop = 0; });
  function place() {
    const cx = camX();
    world.style.transform = `translateX(${cx}px)`; back.style.transform = `translateX(${cx * 0.25}px)`;
    me.style.left = pos - 20 + 'px';
    for (const [b, el] of doors) el.classList.toggle('near', Math.abs(pos - doorX(b)) < 46);
    sign.textContent = (S.find(b => pos >= b.x && pos < b.x + b.w) || S[0]).kind === 'plaza' ? ctx.streets?.[2] || 'La plaza' : ctx.streets?.[0] || '';
  }
  function enter(b) { sfx('tap'); openPlace(PLACES.find(p => p.id === b.id), city, lvl, ctx); }

  const sign = h('div', { class: 'pw-sign' });
  const root = document.getElementById('app');
  const close = () => { cancelAnimationFrame(raf); raf = 0; sfx('tap'); el.classList.add('out'); setTimeout(() => { el.remove(); ctx.onClose?.(); }, 250); };
  const el = h('div', { class: 'screen paseo ' + skyClass(city) }, skyFx(city), view,
    h('div', { class: 'pw-hud' }, h('button', { class: 'pw-x', 'aria-label': 'Terug', onclick: close }, icon('back')), sign,
      h('div', { class: 'pw-wx' }, h('span', { class: 'wx-ic' }, picOf(W1.pic) || ''), weather(city).now + '°')),
    get().life?.paseoHint ? null : h('div', { class: 'pw-hint' }, 'Tik op de stoep om te lopen'));
  root.append(el);
  if (!get().life?.paseoHint) { const S = get(); S.life ||= {}; S.life.paseoHint = 1; save(); setTimeout(() => el.querySelector('.pw-hint')?.remove(), 5000); }
  requestAnimationFrame(place);
  return close;
}

// A still of the first houses of your street, for the Mi vida tile.
export function streetThumb(city) {
  let x = 0; const S = STREET.slice(0, 3).map(b => ({ ...b, x: (x += b.w) - b.w }));
  const inner = S.map((b, i) => facade(b, i, city).replace(/style="left:(\d+)px"/, 'x="$1" y="0"')).join('');
  return `<svg viewBox="0 190 ${x} ${H - 150}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${inner}<rect x="0" y="${H - 6}" width="${x}" height="6" class="tpave"/></svg>`;
}
