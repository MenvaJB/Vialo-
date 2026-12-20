// Your Spanish home and Spanish celebrations: decorate your salón with the points you earn, scratch your Christmas
// lottery ticket, eat the twelve grapes, open your gift from the Three Kings and send a postcard from your city.
import { h, hash, dayKey, sleep, tr } from '../util.js';
import { icon } from '../icons.js';
import { get, save } from '../store.js';
import { speak, speakBtn, sfx } from '../audio.js';
import { picOf, esWord } from '../pics.js';
import { skyline } from '../spain.js';
import { skyPhase } from '../world.js';

let K = null;
export async function loadCasa() { if (!K) K = await (await fetch('data/casa.json')).json(); return K; }
const life = () => { const S = get(); S.life ||= {}; return S.life; };
export const points = () => Math.max(0, (get().xp || 0) + (life().bonus || 0) - (life().spent || 0));
const owned = () => life().owned || [];

function page(kicker, title, sub, body, foot, cls = '') {
  const root = document.getElementById('app');
  const close = () => { sfx('tap'); el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  const el = h('div', { class: 'screen guide ' + cls },
    h('div', { class: 'scroll' }, h('header', { class: 'band guide-band page-band' },
      h('button', { class: 'guide-x', 'aria-label': 'Sluiten', onclick: close }, icon('close')),
      h('div', { class: 'guide-kicker' }, kicker), h('h1', { class: 'band-t' }, title), sub ? h('div', { class: 'band-es' }, sub) : null),
      h('div', { class: 'pad guide-body' }, body)),
    foot ? h('div', { class: 'dock' }, foot(close)) : null);
  root.append(el); return { el, close };
}

/* ───── Mi salón ───── */
// The salón, drawn with care: plaster walls, an azulejo dado, barro floor tiles, curtains, a balcony window onto
// your city (sunlight by day, stars by night), a side table and the sofa. Bought things are placed on top.
function roomSVG(night, city) {
  const tiles = Array.from({ length: 18 }, (_, i) => { const x = i * 20;
    return `<rect x="${x + 1}" y="151" width="18" height="16" rx="1.5" class="az"/><path d="M${x + 10} 153l2.4 4.6 4.6 1.4-4.6 1.4-2.4 4.6-2.4-4.6-4.6-1.4 4.6-1.4z" class="azs"/><circle cx="${x + 10}" cy="159" r="1.6" class="azc"/>`; }).join('');
  const floor = [];
  for (let r = 0; r < 4; r++) for (let c = -2; c < 12; c++) { const y0 = 168 + r * 20.5, y1 = y0 + 20.5, k0 = 1 + r * .18, k1 = 1 + (r + 1) * .18;
    const x = (cx, k) => 180 + (cx * 36 - 180) * k; floor.push(`<path d="M${x(c, k0)} ${y0}L${x(c + 1, k0)} ${y0}L${x(c + 1, k1)} ${y1}L${x(c, k1)} ${y1}z" class="${(r + c) % 2 ? 'ft1' : 'ft2'}"/>`); }
  const stars = night ? Array.from({ length: 9 }, (_, i) => `<circle cx="${256 + (i * 37) % 76}" cy="${30 + (i * 23) % 60}" r="1.1" class="wst"/>`).join('') : '';
  return `<svg viewBox="0 0 360 250" preserveAspectRatio="none" class="salon-art${night ? ' night' : ''}" aria-hidden="true">
  <defs><pattern id="plaster" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r=".7" class="pl"/><circle cx="7" cy="7" r=".5" class="pl"/></pattern>
    <linearGradient id="wsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="wsk1"/><stop offset="1" class="wsk2"/></linearGradient>
    <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE8A8" stop-opacity=".55"/><stop offset="1" stop-color="#FFE8A8" stop-opacity="0"/></linearGradient>
    <radialGradient id="lampglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFD98A" stop-opacity=".55"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient></defs>
  <rect width="360" height="168" class="sw"/><rect width="360" height="168" fill="url(#plaster)"/>
  <rect width="360" height="7" class="cornice"/><path d="M0 7h360" class="corl"/><rect width="360" height="34" y="7" class="ceilshade"/>
  <rect y="148" width="360" height="3" class="dadotop"/>${tiles}<rect y="166" width="360" height="3" class="skirt"/>
  ${floor.join('')}
  <g class="window"><rect x="246" y="18" width="94" height="126" rx="3" class="win"/><rect x="252" y="24" width="82" height="114" fill="url(#wsky)"/>${stars}
    ${night ? '<circle cx="316" cy="44" r="8" class="wmoon"/>' : '<circle cx="314" cy="46" r="9" class="wsun"/>'}
    <g class="wcity">${(city || '').length ? '<path d="M252 120h10v-14h8v8h6v-20h6l3-8 3 8h6v18h8v-10h10v12h8v-6h10v26h-82z"/>' : ''}</g>
    <path d="M252 116h82M258 116v22M270 116v22M282 116v22M294 116v22M306 116v22M318 116v22M330 116v22" class="wrail"/>
    <path d="M252 24h82v30H252z" class="pers"/>${Array.from({ length: 5 }, (_, i) => `<path d="M252 ${29 + i * 6}h82" class="persl"/>`).join('')}
    <path d="M293 54v84M252 98h82" class="winl"/><path d="M240 144h106" class="sill"/>
    <path d="M238 14h110" class="rod"/><path d="M240 14c6 30 2 70 8 128h-14c4-50 2-90 6-128z" class="curt"/><path d="M346 14c-6 30-2 70-8 128h14c-4-50-2-90-6-128z" class="curt"/>
    <path d="M241 40c2 30 1 60 3 100M345 40c-2 30-1 60-3 100" class="curtl"/></g>
  ${night ? '' : '<path d="M252 144 L334 144 L300 250 L190 250z" fill="url(#ray)"/>'}
  <rect x="96" y="60" width="126" height="6" rx="2" class="shelf"/><path d="M104 66v8M214 66v8" class="shelfb"/>
  <g class="side"><rect x="72" y="138" width="22" height="4" rx="1.5" class="tbl"/><path d="M75 142v26M91 142v26" class="tbll"/>
    <path d="M77 130h8v8h-8z" class="mug"/><path d="M85 132a3 3 0 0 1 0 5" class="mugh"/><rect x="86" y="134" width="7" height="4" class="bk"/></g>
  <path d="M112 120h96a10 10 0 0 1 10 10v26h-116v-26a10 10 0 0 1 10-10z" class="sofa"/><rect x="96" y="134" width="132" height="30" rx="10" class="sofa2"/>
  <rect x="90" y="128" width="16" height="34" rx="7" class="sofa"/><rect x="218" y="128" width="16" height="34" rx="7" class="sofa"/>
  <rect x="108" y="140" width="50" height="16" rx="6" class="cush"/><rect x="166" y="140" width="50" height="16" rx="6" class="cush"/>
  <path d="M188 134c6 8 2 24 10 28h18c-4-8-2-20-8-28z" class="throw"/><path d="M104 164v5M220 164v5" class="tbll"/>
  ${night ? '<circle cx="160" cy="60" r="70" fill="url(#lampglow)"/><rect width="360" height="250" class="nightshade"/>' : ''}
</svg>`;
}
// Things stand on something: the shelf, the sill or the floor (with a soft shadow), or hang on the wall.
// The scene is 360×250, so an item w% wide is 1.44·w% tall; drawings fill ~88% of their box.
function placed(it) {
  const [x, y, w, mode] = it.at, hgt = w * 1.44, top = mode === 'hang' || mode === 'floor' ? y : y - hgt * 0.9;
  const pic = h('div', { class: 'salon-it ' + mode, style: { left: x + '%', top: top + '%', width: w + '%' } }, picOf(it.pic) || '');
  if (mode === 'stand' || mode === 'lean') return [h('i', { class: 'salon-sh', style: { left: (x + w * .12) + '%', top: (y - 1.6) + '%', width: (w * .76) + '%' } }), pic];
  return pic;
}
export function salonCard() {
  const el = h('div', { class: 'salon-card' });
  const draw = () => {
    const own = owned();
    el.replaceChildren(
      h('div', { class: 'salon' }, h('div', { class: 'salon-in', html: roomSVG(['night', 'dusk'].includes(skyPhase()), 'x') }),
        K.shop.filter(it => own.includes(it.id)).sort((a, b) => (a.at[3] === 'floor' ? -1 : 0) - (b.at[3] === 'floor' ? -1 : 0) || a.at[1] - b.at[1]).map(placed)),
      h('div', { class: 'salon-bar' }, h('div', { class: 'grow' }, h('b', null, own.length ? `${own.length} van ${K.shop.length} spullen` : 'Je salón is nog leeg'), h('small', null, 'Je verdient punten met elke les')),
        h('span', { class: 'pts' }, icon('star'), points()), h('button', { class: 'btn small terra', onclick: () => shop(draw) }, 'Decorar')));
  };
  loadCasa().then(draw).catch(() => {});
  return el;
}
function shop(redraw) {
  sfx('tap');
  const root = document.getElementById('app');
  const close = () => { sheet.classList.add('closing'); back.remove(); setTimeout(() => sheet.remove(), 250); redraw(); };
  const back = h('div', { class: 'sheet-backdrop', onclick: close });
  const list = h('div', { class: 'shop' });
  const head = h('div', { class: 'shop-head' });
  const draw = () => {
    head.replaceChildren(h('div', null, h('h3', { class: 'display' }, 'La tienda'), h('small', null, 'Spullen voor je piso')), h('span', { class: 'pts big' }, icon('star'), points()));
    list.replaceChildren(...K.shop.map(it => {
      const have = owned().includes(it.id), can = points() >= it.price;
      return h('div', { class: 'shop-it' + (have ? ' have' : '') }, h('div', { class: 'ri-pic' }, picOf(it.pic) || ''),
        h('div', { class: 'grow' }, speakBtn(h('button', { class: 'shop-es' }, esWord(it.es), icon('speaker')), it.es), tr(it.nl)),
        have ? h('span', { class: 'shop-have' }, icon('check'), 'Gekocht') : h('button', { class: 'shop-buy' + (can ? '' : ' off'), disabled: !can, onclick: () => buy(it) }, icon('star'), it.price));
    }));
  };
  const buy = async (it) => {
    const L = life(); L.spent = (L.spent || 0) + it.price; L.owned = [...owned(), it.id]; save(); sfx('done'); draw();
    await speak(it.es);
    const [es] = K.react[hash(it.id + dayKey()) % K.react.length]; speak(es, { alt: true });
  };
  const sheet = h('div', { class: 'sheet room-sheet' }, h('div', { class: 'grab' }), head, h('div', { class: 'scroll' }, list), h('button', { class: 'btn block', style: { marginTop: '14px' }, onclick: close }, 'Klaar'));
  draw(); root.append(back, sheet);
}

/* ───── La Lotería de Navidad: scratch your décimo ───── */
export async function loteria() {
  await loadCasa();
  const now = new Date(), T = K.loteria, y = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear(), L = life(); L.loteria ||= {};
  const drawn = now >= new Date(y, 11, 22, 9);
  const num = String(10000 + hash('dec' + y) % 89999).replace(/(\d{2})(\d{3})/, '$1.$2');
  const r = hash('lot' + y + (get().profile?.name || '')) % 100;
  const kind = r < 4 ? 'gordo' : r < 30 ? 'pedrea' : r < 85 ? 'reintegro' : 'nada';
  const P = T.prizes[kind];
  const done = !!L.loteria[y] || !drawn;
  const ticket = h('div', { class: 'decimo' },
    h('div', { class: 'dc-top' }, h('span', null, 'Lotería Nacional'), h('span', null, 'Sorteo de Navidad ' + y)),
    h('div', { class: 'dc-num' }, num), drawn ? h('div', { class: 'dc-res' }, h('b', null, P.es), tr(P.nl + (P.pts ? ` · +${P.pts} punten` : ''))) : h('div', { class: 'dc-res wait' }, h('b', null, 'El sorteo es el 22 de diciembre.'), h('small', null, 'Op 22 december kras je je lot open.')),
    h('div', { class: 'dc-foot' }, h('span', null, '20 €'), h('span', null, 'el décimo')));
  const canvas = h('canvas', { class: 'scratch' });
  const wrap = h('div', { class: 'dc-wrap' }, ticket, done ? null : canvas);
  const reveal = async () => {
    if (L.loteria[y]) return; L.loteria[y] = kind; L.bonus = (L.bonus || 0) + P.pts; save();
    canvas.classList.add('gone'); sfx(kind === 'nada' ? 'tap' : 'done'); await sleep(300); speak(P.es);
  };
  page('Fiestas · 22 de diciembre', 'La Lotería', 'Rasca tu décimo de Navidad', [
    h('p', { class: 'guide-text' }, T.how), wrap,
    h('div', { class: 'section-t', style: { padding: '22px 0 8px' } }, h('h2', null, 'Loterijwoorden')),
    h('div', { class: 'ex-list' }, T.words.map(([es, nl]) => speakBtn(h('button', { class: 'ex' }, icon('speaker'), h('div', null, h('div', { class: 'es' }, esWord(es)), h('div', { class: 'nl tr' }, nl))), es)))], null, 'lot-page');
  speak(T.intro[0]);
  if (done) return;
  requestAnimationFrame(() => {
    const rect = ticket.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    canvas.width = rect.width * dpr; canvas.height = rect.height * dpr;
    const g = canvas.getContext('2d'); g.scale(dpr, dpr);
    const grad = g.createLinearGradient(0, 0, rect.width, rect.height); grad.addColorStop(0, '#C9CCD3'); grad.addColorStop(.5, '#EEF0F4'); grad.addColorStop(1, '#AEB3BD');
    g.fillStyle = grad; g.fillRect(0, 0, rect.width, rect.height);
    g.fillStyle = '#7A808C'; g.font = '700 20px Bricolage, sans-serif'; g.textAlign = 'center'; g.fillText('¡Rasca aquí!', rect.width / 2, rect.height / 2 + 7);
    g.globalCompositeOperation = 'destination-out';
    let n = 0;
    const scratch = (e) => {
      const b = canvas.getBoundingClientRect(), pt = e.touches ? e.touches[0] : e;
      g.beginPath(); g.arc(pt.clientX - b.left, pt.clientY - b.top, 22, 0, Math.PI * 2); g.fill();
      if (++n % 10 === 0) { const d = g.getImageData(0, 0, canvas.width, canvas.height).data; let c = 0; for (let i = 3; i < d.length; i += 64) if (d[i] === 0) c++; if (c / (d.length / 64) > 0.5) reveal(); }
    };
    let down = false;
    canvas.addEventListener('pointerdown', (e) => { down = true; canvas.setPointerCapture?.(e.pointerId); scratch(e); });
    canvas.addEventListener('pointermove', (e) => { if (down) scratch(e); });
    canvas.addEventListener('pointerup', () => { down = false; });
  });
}

/* ───── Nochevieja: the twelve grapes ───── */
function bell(ac, t, f = 392, v = 0.25) {
  [[1, 1], [2, .5], [2.76, .35], [5.4, .15]].forEach(([r, a]) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * r; o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2 / r); o.start(t); o.stop(t + 2.4); });
}
export async function uvas() {
  await loadCasa();
  const U = K.uvas;
  const grapes = h('div', { class: 'grapes' }, U.nums.map(() => h('i')));
  const big = h('div', { class: 'uva-big' }, '¿Preparado?');
  const btn = h('button', { class: 'uva-btn', disabled: true }, picOf('druiven') || '', h('span', null, 'Tik!'));
  const clock = h('div', { class: 'uva-clock' }, h('div', { class: 'uc-face' }, h('i', { class: 'uc-h' }), h('i', { class: 'uc-m' })), h('span', null, 'Puerta del Sol'));
  let eaten = 0, slot = -1, took = -1, running = false;
  btn.onclick = () => { if (slot < 0 || took === slot) return; took = slot; eaten++; grapes.children[slot].classList.add('eaten'); btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); };
  const go = async () => {
    if (running) return; running = true; eaten = 0; took = -1; [...grapes.children].forEach(g => g.classList.remove('eaten', 'missed', 'now'));
    const A = window.AudioContext || window.webkitAudioContext, ac = A ? new A() : null;
    speak(U.intro[0]); await sleep(2600);
    big.textContent = 'Los cuartos…';
    for (let q = 0; q < 4; q++) { if (ac) { bell(ac, ac.currentTime, 659, .12); bell(ac, ac.currentTime + .35, 523, .12); } await sleep(900); }
    btn.disabled = false;
    for (let i = 0; i < 12; i++) {
      slot = i; big.textContent = U.nums[i]; grapes.children[i].classList.add('now'); if (ac) bell(ac, ac.currentTime);
      await sleep(2100);
      grapes.children[i].classList.remove('now'); if (took !== i) grapes.children[i].classList.add('missed');
    }
    slot = -1; btn.disabled = true;
    const win = eaten === 12, [es, nl] = win ? U.win : U.lose;
    big.replaceChildren(h('b', null, es), h('small', null, h('span', { class: 'tr' }, nl), ` (${eaten}/12)`));
    sfx('done'); speak(es); fx(); running = false; startB.replaceChildren(icon('replay'), 'Nog een keer');
    const L = life(); L.uvas ||= {}; L.uvas[new Date().getFullYear()] = Math.max(L.uvas[new Date().getFullYear()] || 0, eaten); save();
    setTimeout(() => ac?.close(), 3000);
  };
  const fx = () => { const box = document.querySelector('.uvas-page .guide-body'); for (let i = 0; i < 40; i++) box?.append(h('i', { class: 'confetti', style: { left: (i * 37 % 100) + '%', background: ['#F6C24C', '#EE7458', '#8FB0F2', '#79C08E'][i % 4], animationDelay: (i % 10) * .08 + 's' } })); };
  const startB = h('button', { class: 'btn block terra' }, icon('play2'), 'Empezar');
  startB.onclick = () => { sfx('tap'); go(); };
  page('Fiestas · 31 de diciembre', 'Las doce uvas', 'Nochevieja en la Puerta del Sol', [h('p', { class: 'guide-text' }, U.how), clock, big, grapes, btn], () => startB, 'uvas-page');
}

/* ───── Día de Reyes: your gift and the roscón ───── */
export async function reyes() {
  await loadCasa();
  const R = K.reyes, y = new Date().getFullYear(), L = life(); L.reyes ||= {};
  const free = K.shop.filter(it => !owned().includes(it.id));
  const gift = L.reyes[y] ? K.shop.find(it => it.id === L.reyes[y].item) : free[hash('rey' + y) % Math.max(1, free.length)];
  const haba = (L.reyes[y]?.haba ?? (hash('haba' + y) % 2 === 0));
  const box = h('button', { class: 'gift' + (L.reyes[y] ? ' open' : '') }, h('div', { class: 'gift-box' }, picOf('l-regalo') || ''), h('span', null, L.reyes[y] ? '' : 'Tik om open te maken'));
  const out = h('div', { class: 'gift-out' });
  const show = () => out.replaceChildren(
    gift ? h('div', { class: 'gift-item' }, h('div', { class: 'ri-pic' }, picOf(gift.pic) || ''), h('div', null, h('div', { class: 'eyebrow' }, 'Para tu piso'), h('b', null, esWord(gift.es)), tr(gift.nl))) : null,
    h('div', { class: 'gift-item roscon' }, h('div', { class: 'ri-pic' }, picOf('l-roscon') || ''), h('div', null, h('div', { class: 'eyebrow' }, 'El roscón de Reyes'), h('b', null, (haba ? R.haba : R.rey)[0]), tr((haba ? R.haba : R.rey)[1]))));
  box.onclick = async () => {
    if (L.reyes[y]) return;
    L.reyes[y] = { item: gift?.id, haba }; if (gift) L.owned = [...owned(), gift.id]; save();
    box.classList.add('open'); box.lastChild.textContent = ''; sfx('done'); show();
    await speak(R.intro[0]); if (gift) await speak(gift.es); speak((haba ? R.haba : R.rey)[0], { alt: true });
  };
  if (L.reyes[y]) show();
  page('Fiestas · 6 de enero', 'Día de Reyes', 'Los Reyes Magos han pasado por tu casa', [h('p', { class: 'guide-text' }, 'In Spanje brengen de Drie Koningen in de nacht van 5 op 6 januari de cadeaus. Bij het ontbijt eet je de roscón de Reyes: wie de boon vindt, betaalt volgend jaar.'), box, out], null, 'reyes-page');
}

/* ───── Una postal: a postcard from your city ───── */
export async function postal(city) {
  await loadCasa();
  const name = get().profile?.name || '';
  let line = 0;
  const canvas = h('canvas', { class: 'postal-c', width: 1200, height: 800 });
  const sk = skyline(city).cloneNode(true);
  sk.querySelectorAll('.sk-b').forEach(g => { g.setAttribute('fill', '#5677CF'); g.setAttribute('opacity', '.55'); });
  sk.querySelectorAll('.sk-f').forEach(g => g.setAttribute('fill', '#5677CF'));
  sk.querySelectorAll('.sk-l').forEach(g => g.setAttribute('opacity', '0'));
  sk.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); sk.setAttribute('width', '1200'); sk.setAttribute('height', '270');
  const skImg = new Image(); skImg.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(sk));
  const tile = new Image(); tile.src = getComputedStyle(document.documentElement).getPropertyValue('--azulejo').trim().replace(/^url\(["']?/, '').replace(/["']?\)$/, '');
  const text = (i) => K.postal.lines[i].map(s => s.replace('{c}', city));
  const draw = async () => {
    await Promise.all([skImg, tile].map(im => im.complete ? 0 : new Promise(r => { im.onload = r; im.onerror = r; })));
    await document.fonts?.ready;
    const g = canvas.getContext('2d');
    g.fillStyle = '#1F3C88'; g.fillRect(0, 0, 1200, 800);
    if (tile.naturalWidth) { g.globalAlpha = 1; const p = g.createPattern(tile, 'repeat'); g.save(); g.scale(2, 2); g.fillStyle = p; g.fillRect(0, 0, 600, 400); g.restore(); }
    g.drawImage(skImg, 0, 420, 1200, 270);
    g.fillStyle = '#FFFDF8'; g.fillRect(0, 690, 1200, 110);
    for (let x = 0; x < 1200; x += 48) { g.fillStyle = (x / 48) % 2 ? '#C8553D' : '#F0AE2E'; g.fillRect(x, 676, 48, 14); }
    g.fillStyle = '#FFFDF8'; g.textAlign = 'left';
    g.font = 'italic 600 54px Fraunces, Georgia, serif'; g.fillText('Saludos desde', 70, 140);
    g.font = '700 150px Fraunces, Georgia, serif'; g.fillText(city, 62, 290);
    g.fillStyle = '#1B1813'; g.font = 'italic 600 46px Fraunces, Georgia, serif'; g.fillText('«' + text(line)[0] + '»', 70, 758);
    if (name) { g.textAlign = 'right'; g.font = '600 34px Bricolage, sans-serif'; g.fillStyle = '#5C5449'; g.fillText('— ' + name, 1140, 758); }
    g.save(); g.translate(1060, 90); g.rotate(.08); g.fillStyle = '#FFFDF8'; g.fillRect(-60, -60, 120, 140); g.fillStyle = '#C8553D'; g.fillRect(-48, -48, 96, 116);
    g.fillStyle = '#FFFDF8'; g.font = '700 26px Bricolage, sans-serif'; g.textAlign = 'center'; g.fillText('ESPAÑA', 0, 10); g.font = '600 20px Bricolage'; g.fillText('0,70 €', 0, 44); g.restore();
  };
  const chips = h('div', { class: 'postal-lines' });
  const drawChips = () => chips.replaceChildren(...K.postal.lines.map((_, i) => h('button', { class: 'chip-t' + (i === line ? ' on' : ''), onclick: () => { line = i; sfx('tap'); drawChips(); draw(); speak(text(i)[0]); } }, text(i)[0])));
  drawChips(); draw();
  const share = async () => {
    sfx('tap');
    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9));
    const file = new File([blob], `postal-${city.toLowerCase()}.jpg`, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Saludos desde ' + city, text: text(line)[0] }); return; } catch {} }
    const a = h('a', { href: URL.createObjectURL(blob), download: file.name }); document.body.append(a); a.click(); a.remove();
  };
  page('Correos', 'Una postal', 'Stuur een kaartje uit ' + city, [canvas, h('div', { class: 'eyebrow', style: { margin: '16px 0 8px' } }, 'Kies je zin'), chips,
    h('p', { class: 'guide-text', style: { marginTop: '12px', fontSize: '14.5px' } }, 'Deel de kaart via WhatsApp, mail of sla hem op.')],
    () => h('button', { class: 'btn block terra', onclick: share }, icon('upload'), 'Versturen'), 'postal-page');
}

/* ───── Mi piso: the floor plan of your flat; tap a room ───── */
// Rooms: [es, x, y, w, h, floor pattern]. Coordinates on a 360×300 plan.
const PLAN = [['el salón', 0, 0, 200, 158, 'wood'], ['la cocina', 200, 0, 160, 104, 'check'], ['el baño', 200, 104, 92, 82, 'blue'],
  ['la entrada', 292, 104, 68, 82, 'barro'], ['el dormitorio', 0, 158, 168, 142, 'wood2'], ['el balcón', 168, 236, 192, 64, 'balc']];
const FURN = {
  'el salón': `<rect x="22" y="22" width="110" height="30" rx="8" class="fu sofa"/><rect x="22" y="22" width="110" height="9" rx="4" class="fu sofa2"/>
    <rect x="40" y="68" width="76" height="46" rx="6" class="fu rug"/><rect x="58" y="80" width="40" height="22" rx="4" class="fu wood"/>
    <rect x="150" y="20" width="30" height="64" rx="4" class="fu wood"/><circle cx="165" cy="120" r="12" class="fu plant"/><path d="M140 140h40" class="fu tv"/>`,
  'la cocina': `<rect x="206" y="6" width="148" height="20" class="fu counter"/><circle cx="234" cy="16" r="5" class="fu stove"/><circle cx="250" cy="16" r="5" class="fu stove"/>
    <rect x="280" y="8" width="26" height="16" rx="3" class="fu sink"/><rect x="322" y="6" width="32" height="30" rx="3" class="fu fridge"/>
    <circle cx="262" cy="66" r="18" class="fu wood"/><circle cx="240" cy="66" r="6" class="fu chair"/><circle cx="284" cy="66" r="6" class="fu chair"/>`,
  'el baño': `<rect x="206" y="110" width="40" height="70" rx="14" class="fu tub"/><ellipse cx="274" cy="166" rx="9" ry="11" class="fu sink"/><rect x="264" y="112" width="22" height="14" rx="5" class="fu sink"/>`,
  'la entrada': `<circle cx="340" cy="124" r="7" class="fu wood"/><path d="M300 176h50" class="fu mat"/>`,
  'el dormitorio': `<rect x="20" y="180" width="80" height="96" rx="6" class="fu bed"/><rect x="26" y="184" width="68" height="18" rx="5" class="fu pillow"/>
    <rect x="20" y="226" width="80" height="50" rx="4" class="fu blanket"/><rect x="118" y="168" width="40" height="22" rx="3" class="fu wood"/><rect x="116" y="246" width="36" height="34" rx="3" class="fu wood"/>`,
  'el balcón': `<circle cx="200" cy="268" r="11" class="fu plant"/><circle cx="330" cy="268" r="11" class="fu plant"/><rect x="236" y="256" width="34" height="24" rx="12" class="fu wood"/>
    <circle cx="290" cy="268" r="9" class="fu chair"/>`,
};
export function floorPlan(onRoom) {
  const pats = `<defs>
    <pattern id="pw" width="12" height="40" patternUnits="userSpaceOnUse"><rect width="12" height="40" fill="#E2C19A"/><path d="M0 0v40M12 0v40" stroke="#C9A57A" stroke-width="1"/><path d="M0 18h12" stroke="#C9A57A" stroke-width=".8"/></pattern>
    <pattern id="pw2" width="40" height="12" patternUnits="userSpaceOnUse"><rect width="40" height="12" fill="#DDB98F"/><path d="M0 0h40M0 12h40" stroke="#C49D70" stroke-width="1"/><path d="M22 0v12" stroke="#C49D70" stroke-width=".8"/></pattern>
    <pattern id="pc" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#F6EEDD"/><rect width="8" height="8" fill="#3A5BB0" opacity=".85"/><rect x="8" y="8" width="8" height="8" fill="#3A5BB0" opacity=".85"/></pattern>
    <pattern id="pb" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#BFD6F2"/><path d="M0 0h10v10" fill="none" stroke="#fff" stroke-width="1.2"/></pattern>
    <pattern id="pt" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#C8714B"/><path d="M0 0h18v18" fill="none" stroke="#A85B3A" stroke-width="1.2"/></pattern>
    <pattern id="pk" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#E9DCC5"/><path d="M7 2l1.6 3.4 3.4 1.6-3.4 1.6L7 12l-1.6-3.4L2 7l3.4-1.6z" fill="#C8553D" opacity=".5"/></pattern></defs>`;
  const fill = { wood: 'url(#pw)', wood2: 'url(#pw2)', check: 'url(#pc)', blue: 'url(#pb)', barro: 'url(#pt)', balc: 'url(#pk)' };
  const rooms = PLAN.map(([es, x, y, w, hh, f]) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${fill[f]}"/>`).join('');
  const walls = `<g class="walls"><rect x="3" y="3" width="354" height="${236 - 3}" fill="none"/><path d="M168 236v61h189v-61"/>
    <path d="M200 3v46M200 74v84M200 104h20M246 104h46M292 104v20M292 150v36M200 186h40M266 186h94M0 158h70M100 158h100M168 158v40M168 222v14M292 104h68"/></g>
    <g class="doors"><path d="M200 49a25 25 0 0 1 0 25"/><path d="M220 104a26 26 0 0 0 26 0"/><path d="M292 124a26 26 0 0 1 0 26"/><path d="M70 158a30 30 0 0 0 30 0"/><path d="M168 198a24 24 0 0 1 0 24"/><path d="M240 186a26 26 0 0 0 26 0"/></g>
    <path d="M171 297h183" class="rail"/>${Array.from({ length: 23 }, (_, i) => `<path d="M${172 + i * 8} 289v8" class="railb"/>`).join('')}
    <path d="M357 140v26" class="door-out"/>`;
  const furn = Object.values(FURN).join('');
  const el = h('div', { class: 'plan' }, h('div', { class: 'plan-in', html: `<svg viewBox="0 0 360 300" class="plan-art" aria-hidden="true">${pats}${rooms}${furn}${walls}</svg>` }),
    PLAN.map(([es, x, y, w, hh]) => h('button', { class: 'plan-room', style: { left: x / 3.6 + '%', top: y / 3 + '%', width: w / 3.6 + '%', height: hh / 3 + '%' }, 'aria-label': es, onclick: () => onRoom(es) },
      h('span', { class: 'plan-l' }, esWord(es)))),
    h('div', { class: 'plan-compass' }, 'N'));
  return el;
}
