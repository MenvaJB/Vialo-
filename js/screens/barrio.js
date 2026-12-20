// Mi barrio: a drawn map of your neighbourhood with places to go — the bakery, the market, the bar with the match
// of the week, the kiosk with the local paper, the radio at home and a recipe book.
import { h, hash, dayKey, sleep } from '../util.js';
import { icon } from '../icons.js';
import { get, save } from '../store.js';
import { speak, speakBtn, stopSpeech, sfx } from '../audio.js';
import { picOf, esWord } from '../pics.js';
import { weather, WX, wxNow } from '../world.js';

let B = null;
export async function loadBarrio() { if (!B) B = await (await fetch('data/barrio.json')).json(); return B; }
const band = (lvl) => (lvl === 'A1' || lvl === 'A2') ? 'A' : (lvl === 'B1' || lvl === 'B2') ? 'B' : 'C';
const week = (d = new Date()) => Math.floor((d - new Date(2024, 0, 1)) / (7 * 864e5));

// Full-screen page in the app's tiled style.
function page(kicker, title, sub, body, foot, cls = '') {
  const root = document.getElementById('app');
  const close = () => { stopSpeech(); sfx('tap'); el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  const el = h('div', { class: 'screen guide ' + cls },
    h('div', { class: 'scroll' },
      h('header', { class: 'band guide-band page-band' },
        h('button', { class: 'guide-x', 'aria-label': 'Sluiten', onclick: close }, icon('close')),
        h('div', { class: 'guide-kicker' }, kicker), h('h1', { class: 'band-t' }, title), sub ? h('div', { class: 'band-es' }, sub) : null),
      h('div', { class: 'pad guide-body' }, body)),
    foot ? h('div', { class: 'dock' }, foot(close)) : null);
  root.append(el);
  return { el, close };
}

/* ───── the map ───── */
const PLACES = [
  { id: 'casa', es: 'Tu casa', nl: 'je huis', pic: 'huis', x: 16, y: 26 },
  { id: 'panaderia', es: 'La panadería', nl: 'de bakker', pic: 'brood', x: 47, y: 13, dow: 5 },
  { id: 'quiosco', es: 'El quiosco', nl: 'de kiosk', pic: 'krant', x: 80, y: 20 },
  { id: 'bar', es: 'El bar', nl: 'de bar', pic: 'bier', x: 74, y: 49 },
  { id: 'plaza', es: 'La plaza', nl: 'het plein', pic: 'plein', x: 45, y: 50 },
  { id: 'mercado', es: 'El mercado', nl: 'de markt', pic: 'fruit', x: 16, y: 63, dow: 1 },
  { id: 'farmacia', es: 'La farmacia', nl: 'de apotheek', pic: 'apotheek', x: 43, y: 83, dow: 2 },
  { id: 'churreria', es: 'La churrería', nl: 'de churrería', pic: 'chocolade', x: 84, y: 79, dow: 0 },
  { id: 'correos', es: 'Correos', nl: 'het postkantoor', pic: 'doos', x: 15, y: 90, dow: 3 },
  { id: 'peluqueria', es: 'La peluquería', nl: 'de kapper', pic: 's-kapper', x: 63, y: 70, dow: 4 },
  { id: 'metro', es: 'El metro', nl: 'de metro', pic: 'metro', x: 92, y: 96 },
];
const STREETS = { Madrid: ['Calle de las Huertas', 'Calle del Prado', 'Plaza de Santa Ana'], Sevilla: ['Calle Betis', 'Calle Pureza', 'Plaza del Altozano'],
  Barcelona: ['Calle Verdi', 'Calle Torrijos', 'Plaza del Sol'], Valencia: ['Calle de Cádiz', 'Calle Sueca', 'Plaza del Barón de Cortes'], Granada: ['Calle Pagés', 'Cuesta del Chapiz', 'Plaza Larga'] };

function mapArt(city) {
  const water = city === 'Barcelona' ? '<path d="M0 262 Q90 250 180 262 T360 258 V300 H0z" fill="#8FB0F2" opacity=".55"/><path d="M20 276 q10-5 20 0 M90 284 q10-5 20 0 M200 280 q10-5 20 0 M290 286 q10-5 20 0" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>'
    : city === 'Sevilla' ? '<path d="M-10 270 C80 250 160 300 370 262 V300 H-10z" fill="#8FB0F2" opacity=".5"/>'
    : city === 'Valencia' ? '<path d="M-10 236 C100 222 230 262 370 240 V262 C230 284 100 246 -10 258z" fill="#79C08E" opacity=".45"/>'
    : city === 'Granada' ? '<path d="M180 0 L230 26 L270 8 L320 30 L370 14 V0z" fill="#CFC6B8" opacity=".6"/>' : '';
  const blocks = [[6, 6, 84, 60], [112, 6, 100, 40], [232, 6, 122, 56], [6, 96, 84, 80], [214, 84, 140, 50], [112, 172, 86, 70], [6, 200, 84, 52], [214, 156, 140, 66]]
    .map(([x, y, w, hh]) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="10" class="mb"/>`).join('');
  const trees = [[140, 130], [196, 128], [168, 112], [252, 240], [40, 180], [330, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#79C08E" stroke="#2A2420" stroke-width="1.6"/>`).join('');
  return `<svg viewBox="0 0 360 300" preserveAspectRatio="none" class="map-art" aria-hidden="true">
    <rect width="360" height="300" class="mg"/>${water}${blocks}
    <circle cx="168" cy="150" r="40" class="mp"/><circle cx="168" cy="150" r="12" fill="#8FB0F2" stroke="#2A2420" stroke-width="1.6"/>${trees}
</svg>`;
}

export function barrioMap(city, lvl, ctx) {
  const done = get().life?.recado === dayKey() ? new Date().getDay() : -1;
  return h('div', { class: 'map' }, h('div', { class: 'map-in', html: mapArt(city) }),
    h('div', { class: 'street-sign' }, (STREETS[city] || STREETS.Madrid)[0]),
    PLACES.map(p => h('button', { class: 'pin' + (p.dow === new Date().getDay() && done !== p.dow ? ' today' : ''), style: { left: p.x + '%', top: p.y + '%' }, 'aria-label': p.es,
      onclick: () => openPlace(p, city, lvl, ctx) }, h('span', { class: 'pin-pic' }, picOf(p.pic) || ''), h('span', { class: 'pin-l' }, p.es))));
}

function openPlace(p, city, lvl, ctx) {
  sfx('tap');
  const recado = ctx.recados?.find(r => r.dow === p.dow);
  const acts = [];
  if (p.id === 'casa') { acts.push(['sound', 'Radio Vialo', 'Het nieuws van vandaag, voorgelezen', () => radio(city, lvl)]); acts.push(['home', 'Mi piso', 'Je kamers en spullen', () => ctx.rooms()]); }
  if (p.id === 'quiosco') acts.push(['book', 'La Gaceta', 'De krant van je wijk, deze week', () => gaceta(city, lvl, ctx.barrio)]);
  if (p.id === 'bar') acts.push(['games', 'El partido', 'De wedstrijd van de week, met de buurt', () => partido(city, ctx)]);
  if (p.id === 'mercado') acts.push(['book', 'El recetario', 'Koken als een Spanjaard', () => recetario()]);
  if (p.id === 'plaza') acts.push(['chat', 'Stadsavontuur', 'Een gesprek op het plein', () => ctx.trip()]);
  if (p.id === 'correos') acts.push(['upload', 'Una postal', 'Stuur een ansichtkaart uit ' + city, () => import('./casa.js').then(m => m.postal(city))]);
  if (p.id === 'metro') acts.push(['next', 'Stadsgids', 'Alles over ' + city, () => ctx.guide()]);
  if (recado) acts.push(['chat', recado.es, recado.nl, () => ctx.chat(recado)]);
  if (p.id === 'bar') { const v = ctx.recados?.find(r => r.dow === 6); if (v) acts.push(['chat', v.es, v.nl, () => ctx.chat(v)]); }
  const root = document.getElementById('app');
  const close = () => { sheet.classList.add('closing'); back.remove(); setTimeout(() => sheet.remove(), 250); };
  const back = h('div', { class: 'sheet-backdrop', onclick: close });
  const sheet = h('div', { class: 'sheet place-sheet' }, h('div', { class: 'grab' }),
    h('div', { class: 'room-head' }, h('div', { class: 'room-pic' }, picOf(p.pic) || ''),
      h('div', null, speakBtn(h('button', { class: 'place-t' }, esWord(p.es), icon('speaker')), p.es), h('small', null, p.nl))),
    h('div', { class: 'place-acts' }, acts.map(([ic, t, s, fn]) => h('button', { class: 'li', onclick: () => { close(); fn(); } },
      h('span', { class: 'lic' }, icon(ic)), h('div', { class: 'grow' }, t, h('small', null, s)), icon('next')))));
  root.append(back, sheet);
}

/* ───── Radio Vialo ───── */
function jingle() {
  try {
    const A = window.AudioContext || window.webkitAudioContext, ac = new A(), t = ac.currentTime + 0.05;
    [[523, 0], [659, .14], [784, .28], [1047, .46]].forEach(([f, d]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.12, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.5); o.start(t + d); o.stop(t + d + 0.6); });
    setTimeout(() => ac.close(), 1500);
  } catch {}
}
export async function radio(city, lvl) {
  await loadBarrio();
  const b = band(lvl), R = B.radio[b], ed = B.news[b][week() % B.news[b].length];
  const W = WX[wxNow(city)];
  const lines = [[R.hi, ''], ...ed.items.flatMap(it => [[it.h + '.', ''], ...it.p]), ['El tiempo en ' + city + '.', ''], [W.es, W.nl], [R.bye, '']];
  let playing = false, idx = 0, showT = true, showNl = b === 'A';
  const list = h('div', { class: 'radio-lines' });
  const draw = () => list.replaceChildren(...lines.map(([es, nl], i) => h('p', { class: 'rl' + (i === idx && playing ? ' on' : '') + (i < idx ? ' done' : '') },
    showT ? es : '· · ·', showT && showNl && nl ? h('small', null, nl) : null)));
  const dial = h('div', { class: 'radio-dial' }, h('div', { class: 'rd-face' }, h('b', null, '96.4'), h('span', null, 'FM · Radio Vialo')), h('div', { class: 'rd-wave' }, Array.from({ length: 24 }, (_, i) => h('i', { style: { animationDelay: (i % 6) * 0.12 + 's' } }))));
  const playBtn = h('button', { class: 'btn block terra' });
  const setBtn = () => playBtn.replaceChildren(icon(playing ? 'stop' : 'play2'), playing ? 'Pauze' : idx ? 'Verder luisteren' : 'Aanzetten');
  async function run() {
    if (playing) { playing = false; stopSpeech(); dial.classList.remove('live'); setBtn(); draw(); return; }
    playing = true; dial.classList.add('live'); setBtn();
    if (idx === 0) { jingle(); await sleep(900); }
    while (playing && idx < lines.length) { draw(); list.children[idx]?.scrollIntoView({ block: 'center', behavior: 'smooth' }); await speak(lines[idx][0]); if (!playing) return; await sleep(350); idx++; }
    if (idx >= lines.length) { playing = false; idx = 0; dial.classList.remove('live'); setBtn(); draw(); }
  }
  playBtn.onclick = () => { sfx('tap'); run(); };
  const tgl = (label, get_, set_) => { const b2 = h('button', { class: 'chip-t' + (get_() ? ' on' : ''), onclick: () => { set_(!get_()); b2.classList.toggle('on', get_()); draw(); } }, label); return b2; };
  setBtn(); draw();
  page('Radio Vialo', ed.title, 'Het nieuws van deze week · niveau ' + lvl,
    [dial, h('div', { class: 'radio-tgl' }, tgl('Tekst', () => showT, v => showT = v), tgl('Vertaling', () => showNl, v => showNl = v)), list],
    () => playBtn, 'radio-page');
}

/* ───── La Gaceta ───── */
export async function gaceta(city, lvl, barrio) {
  await loadBarrio();
  const b = band(lvl), n = week(), ed = B.news[b][n % B.news[b].length];
  const date = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const art = (it, i) => {
    const tr = h('div', { class: 'g-tr', hidden: true }, it.p.map(p => h('p', null, p[1])));
    return h('article', { class: 'g-art' + (i === 0 ? ' lead' : '') },
      h('h3', null, it.h),
      ...it.p.map(([es]) => speakBtn(h('p', { class: 'g-p' }, es, h('span', { class: 'g-spk' }, icon('speaker'))), es)),
      h('button', { class: 'g-show', onclick: (e) => { tr.hidden = !tr.hidden; e.currentTarget.textContent = tr.hidden ? 'Toon vertaling' : 'Verberg vertaling'; } }, 'Toon vertaling'), tr);
  };
  page('El quiosco', 'La Gaceta', barrio, h('div', { class: 'gaceta' },
    h('div', { class: 'g-mast' }, h('div', { class: 'g-name' }, 'La Gaceta de ' + city), h('div', { class: 'g-meta' }, h('span', null, date), h('span', null, 'N.º ' + (1200 + n)), h('span', null, '1,20 €'))),
    h('h2', { class: 'g-head' }, ed.title),
    ...ed.items.map(art)), null, 'gaceta-page');
}

/* ───── El partido ───── */
function matchOf(city) {
  const [home, away] = B.football.teams[city] || B.football.teams.Madrid, w = week();
  const r = (s) => (hash(w + city + s) % 1000) / 1000;
  const hg = r('h') < .25 ? 0 : r('h') < .6 ? 1 : r('h') < .85 ? 2 : 3, ag = r('a') < .35 ? 0 : r('a') < .75 ? 1 : 2;
  const ev = [];
  const goals = [...Array(hg)].map((_, i) => ['goal', 'home', 5 + Math.floor(r('hm' + i) * 84)]).concat([...Array(ag)].map((_, i) => ['goal', 'away', 5 + Math.floor(r('am' + i) * 84)]));
  const extra = ['save', 'post', 'yellow', 'offside', 'corner', 'save', 'yellow'].map((k, i) => [k, r('s' + i) < .5 ? 'home' : 'away', 3 + Math.floor(r('m' + i) * 86)]);
  if (r('pen') < .3) extra.push(['penalty', r('ps') < .6 ? 'home' : 'away', 20 + Math.floor(r('pm') * 60)]);
  ev.push(['start', null, 0], ...goals, ...extra.slice(0, 5), ['half', null, 45], ['second', null, 46], ['end', null, 90]);
  ev.sort((a, b) => a[2] - b[2] || (a[0] === 'half' ? -1 : 0));
  return { home, away, ev, hg, ag };
}
export async function partido(city, ctx) {
  await loadBarrio();
  const F = B.football, M = matchOf(city), S = get(); S.life ||= {};
  const wk = 'w' + week() + city;
  const friend = ctx.friend || 'Manolo';
  const score = h('div', { class: 'score' });
  let hs = 0, as = 0, guess = S.life.quiniela?.[wk];
  const drawScore = (min) => score.replaceChildren(
    h('div', { class: 'team', style: { '--a': M.home[1], '--b': M.home[2] } }, h('i'), M.home[0]),
    h('div', { class: 'sc' }, h('b', null, hs + ' – ' + as), h('small', null, min == null ? 'Vandaag' : min >= 90 ? 'Final' : min + "'")),
    h('div', { class: 'team', style: { '--a': M.away[1], '--b': M.away[2] } }, h('i'), M.away[0]));
  drawScore(null);
  const feed = h('div', { class: 'feed' });
  const body = h('div', null, score, h('div', { class: 'quiniela' }), feed,
    h('div', { class: 'section-t', style: { padding: '18px 0 8px' } }, h('h2', null, 'Voetbalwoorden')),
    h('div', { class: 'ex-list' }, F.words.map(([es, nl]) => speakBtn(h('button', { class: 'ex' }, icon('speaker'), h('div', null, h('div', { class: 'es' }, esWord(es)), h('div', { class: 'nl' }, nl))), es))));
  const q = body.querySelector('.quiniela');
  const drawQ = () => q.replaceChildren(h('div', { class: 'eyebrow' }, 'La quiniela · wie wint er?'),
    h('div', { class: 'q-opts' }, [['1', M.home[0]], ['X', 'gelijk'], ['2', M.away[0]]].map(([k, l]) => h('button', { class: 'q-o' + (guess === k ? ' on' : ''), disabled: !!playingNow,
      onclick: () => { guess = k; S.life.quiniela = { ...(S.life.quiniela || {}), [wk]: k }; save(); sfx('tap'); drawQ(); } }, h('b', null, k), h('small', null, l)))));
  let playingNow = false;
  drawQ();
  const btn = h('button', { class: 'btn block verde' }, icon('play2'), 'Kijk de wedstrijd');
  btn.onclick = async () => {
    if (playingNow) return; playingNow = true; drawQ(); btn.disabled = true; hs = as = 0; feed.replaceChildren();
    for (const [k, side, min] of M.ev) {
      const E = F.events[k], team = side === 'home' ? M.home[0] : side === 'away' ? M.away[0] : '';
      if (k === 'goal') side === 'home' ? hs++ : as++;
      drawScore(min);
      const row = h('div', { class: 'ev ev-' + k + (side ? ' ' + side : '') }, h('span', { class: 'min' }, min + "'"),
        h('div', { class: 'grow' }, h('b', null, E.es), team ? h('span', { class: 'ev-team' }, ' · ' + team) : null, h('small', null, E.nl)));
      feed.prepend(row); sfx(k === 'goal' ? 'done' : 'tap');
      await speak(E.es);
      const kind = k === 'goal' ? (side === 'home' ? 'goal' : 'against') : k === 'yellow' || k === 'offside' ? 'ref' : k === 'post' || k === 'save' ? 'near' : null;
      if (kind && (k === 'goal' || hash(min + k) % 2)) {
        const [es, nl] = F.crowd[kind][hash(wk + min) % F.crowd[kind].length];
        feed.prepend(h('div', { class: 'ev crowd' }, h('span', { class: 'msg-av' }, friend[0]), h('div', { class: 'grow' }, h('b', null, '«' + es + '»'), h('small', null, friend + ': ' + nl))));
        await speak(es, { alt: true });
      }
      await sleep(700);
    }
    const res = hs > as ? '1' : hs === as ? 'X' : '2';
    feed.prepend(h('div', { class: 'ev result' + (guess === res ? ' win' : '') }, guess ? (guess === res ? '¡Has acertado la quiniela! Je voorspelling klopte.' : 'Esta vez no. Je voorspelling klopte niet.') : 'Volgende week weer een wedstrijd.'));
    if (guess === res) sfx('done');
    playingNow = false; btn.disabled = false; btn.replaceChildren(icon('replay'), 'Nog eens kijken');
  };
  page('El bar · con ' + friend, 'El partido', M.home[0] + ' – ' + M.away[0], body, () => btn, 'match-page');
}

/* ───── El recetario ───── */
const ING_PIC = { huevo: 'ei', patata: 'aardappel', cebolla: 'ui', aceite: 'olijfolie', sal: 'zout', tomate: 'tomaat', pimiento: 'paprika', ajo: 'knoflook', arroz: 'rijst', pollo: 'kip', pan: 'brood', harina: 'bloem', agua: 'water', chocolate: 'chocolade' };
const ingPic = (es) => { const k = Object.keys(ING_PIC).find(k => es.includes(k)); return k ? picOf(ING_PIC[k]) : null; };
export async function recetario() {
  await loadBarrio();
  page('El mercado', 'El recetario', 'Koken als een Spanjaard', h('div', { class: 'recipes' }, B.recipes.map(r => h('button', { class: 'recipe', onclick: () => receta(r) },
    h('div', { class: 'rc-pic' }, picOf(r.pic) || ''), h('div', { class: 'grow' }, h('b', null, r.es), h('small', null, r.nl + ' · van ' + r.who)), icon('next')))), null);
}
function receta(r) {
  sfx('tap');
  let i = -1;
  const stage = h('div', { class: 'cook' });
  const dots = h('div', { class: 'cook-dots' });
  const draw = () => {
    dots.replaceChildren(...r.steps.map((_, k) => h('i', { class: k === i ? 'on' : k < i ? 'd' : '' })));
    if (i < 0) stage.replaceChildren(h('p', { class: 'cook-tip' }, '«' + r.tip + '» — ' + r.who),
      h('div', { class: 'section-t', style: { padding: '14px 0 8px' } }, h('h2', null, 'Ingredientes')),
      h('div', { class: 'room-items' }, r.ing.map(([es, nl]) => speakBtn(h('button', { class: 'ritem' }, h('div', { class: 'ri-pic' }, ingPic(es) || h('div', { class: 'ri-none' }, es[0].toUpperCase())), h('div', { class: 'ri-es' }, es), h('div', { class: 'ri-nl' }, nl)), es))));
    else if (i < r.steps.length) { const [es, nl] = r.steps[i]; stage.replaceChildren(h('div', { class: 'step-card' }, h('div', { class: 'eyebrow' }, `Paso ${i + 1} de ${r.steps.length}`),
      speakBtn(h('button', { class: 'step-es' }, es, icon('speaker')), es), h('p', null, nl))); speak(es); }
    else { stage.replaceChildren(h('div', { class: 'step-card done' }, h('div', { class: 'eyebrow' }, '¡Listo!'), h('div', { class: 'step-es' }, '¡Que aproveche!'), h('p', null, 'Eet smakelijk! Zo maak je ' + r.nl.toLowerCase() + '.'))); speak('¡Que aproveche!'); sfx('done'); }
    nextB.replaceChildren(i < 0 ? 'Begin met koken' : i < r.steps.length - 1 ? 'Volgende stap' : i === r.steps.length - 1 ? 'Klaar!' : 'Terug naar het receptenboek');
  };
  const nextB = h('button', { class: 'btn block terra' });
  const p = page('Receta de ' + r.who, r.es, r.nl, [h('div', { class: 'rc-hero' }, picOf(r.pic) || ''), dots, stage], (close) => { nextB.onclick = () => { sfx('tap'); if (i >= r.steps.length) close(); else { i++; draw(); } }; return nextB; }, 'recipe-page');
  draw();
}
