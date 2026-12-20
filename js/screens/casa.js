// Your Spanish home and Spanish celebrations: decorate your salón with the points you earn, scratch your Christmas
// lottery ticket, eat the twelve grapes, open your gift from the Three Kings and send a postcard from your city.
import { h, hash, dayKey, sleep } from '../util.js';
import { icon } from '../icons.js';
import { get, save } from '../store.js';
import { speak, speakBtn, sfx } from '../audio.js';
import { picOf, esWord } from '../pics.js';
import { skyline } from '../spain.js';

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
const ROOM = `<svg viewBox="0 0 360 250" preserveAspectRatio="none" class="salon-art" aria-hidden="true">
  <rect width="360" height="168" class="sw"/><rect y="150" width="360" height="18" class="sz"/>
  <path d="M0 150h360" class="sl"/>${Array.from({ length: 18 }, (_, i) => `<rect x="${i * 20 + 3}" y="153" width="14" height="12" rx="2" class="szt"/>`).join('')}
  <rect y="168" width="360" height="82" class="sf"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 45} 168 L${i * 45 - 30} 250" class="sfl"/>`).join('')}
  <path d="M0 200h360M0 228h360" class="sfl"/>
  <rect x="246" y="18" width="94" height="126" rx="4" class="win"/><rect x="252" y="24" width="82" height="114" class="sky"/>
  <path d="M252 24h82v38H252z" class="pers"/>${Array.from({ length: 6 }, (_, i) => `<path d="M252 ${30 + i * 6}h82" class="persl"/>`).join('')}
  <path d="M293 62v76M252 100h82" class="winl"/><path d="M240 144h106" class="sill"/>
  <rect x="96" y="60" width="126" height="6" rx="2" class="shelf"/>
  <path d="M112 120h96a10 10 0 0 1 10 10v26h-116v-26a10 10 0 0 1 10-10z" class="sofa"/><rect x="96" y="134" width="132" height="30" rx="10" class="sofa2"/>
  <rect x="108" y="140" width="50" height="16" rx="6" class="cush"/><rect x="166" y="140" width="50" height="16" rx="6" class="cush"/>
</svg>`;
export function salonCard() {
  const el = h('div', { class: 'salon-card' });
  const draw = () => {
    const own = owned();
    el.replaceChildren(
      h('div', { class: 'salon' }, h('div', { class: 'salon-in', html: ROOM }),
        K.shop.filter(it => own.includes(it.id)).sort((a, b) => (b.floor ? 1 : 0) - (a.floor ? 1 : 0)).map(it => h('div', { class: 'salon-it' + (it.floor ? ' floor' : ''), style: { left: it.at[0] + '%', top: it.at[1] + '%', width: it.at[2] + '%' } }, picOf(it.pic) || ''))),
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
        h('div', { class: 'grow' }, speakBtn(h('button', { class: 'shop-es' }, esWord(it.es), icon('speaker')), it.es), h('small', null, it.nl)),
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
    h('div', { class: 'dc-num' }, num), drawn ? h('div', { class: 'dc-res' }, h('b', null, P.es), h('small', null, P.nl + (P.pts ? ` · +${P.pts} punten` : ''))) : h('div', { class: 'dc-res wait' }, h('b', null, 'El sorteo es el 22 de diciembre.'), h('small', null, 'Op 22 december kras je je lot open.')),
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
    h('div', { class: 'ex-list' }, T.words.map(([es, nl]) => speakBtn(h('button', { class: 'ex' }, icon('speaker'), h('div', null, h('div', { class: 'es' }, esWord(es)), h('div', { class: 'nl' }, nl))), es)))], null, 'lot-page');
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
    big.replaceChildren(h('b', null, es), h('small', null, nl + ` (${eaten}/12)`));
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
    gift ? h('div', { class: 'gift-item' }, h('div', { class: 'ri-pic' }, picOf(gift.pic) || ''), h('div', null, h('div', { class: 'eyebrow' }, 'Para tu piso'), h('b', null, esWord(gift.es)), h('small', null, gift.nl))) : null,
    h('div', { class: 'gift-item roscon' }, h('div', { class: 'ri-pic' }, picOf('l-roscon') || ''), h('div', null, h('div', { class: 'eyebrow' }, 'El roscón de Reyes'), h('b', null, (haba ? R.haba : R.rey)[0]), h('small', null, (haba ? R.haba : R.rey)[1]))));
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
