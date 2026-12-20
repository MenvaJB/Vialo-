// La España de Vialo: every level is a Spanish city with its own skyline, and every screen opens with tiles (azulejos).
import { h, svg, dayKey, hash } from './util.js';
import { icon } from './icons.js';
import { speakBtn, speak, sfx } from './audio.js';
import { get, save } from './store.js';
import { C, getUnit } from './content.js';
import { pic, picEl, esWord, gender } from './pics.js';
import { skyClass, skyFx } from './world.js';

// Skylines on a 400×90 strip, drawn as one colour (currentColor). Back layer (b) is drawn fainter.
const S = {
  // Madrid: Puerta de Alcalá, the Metrópolis dome, the four towers.
  Madrid: {
    b: `<path d="M0 90V74h18v-6h16v6h20V64h14v26zM232 90V70h22v-8h18v28zM270 90V76h24v14z"/>`,
    f: `<path fill-rule="evenodd" d="M48 90V56h4v-6h86v6h4v34zM60 90V74a8 8 0 0 1 16 0v16zM86 90V70a9 9 0 0 1 18 0v20zM114 90V74a8 8 0 0 1 16 0v16z"/>
        <path d="M84 50l11-10 11 10z"/>
        <path d="M168 90V46h40v44zM170 46a18 14 0 0 1 36 0zM186 32h4v-8h-4zM183 24h10l-5-6z"/>
        <path d="M296 90V8h14v82zM318 90V16h13v74zM338 90V2h16v6h-3v4h3v78zM342 8h8v-6h-8zM360 90V22h12v68z"/>
        <path d="M212 90V66h20v24zM378 90V72h22v18zM0 90v-6h48v6z"/>`
  },
  // Sevilla: the Giralda, the cathedral, Torre del Oro, palm trees.
  Sevilla: {
    b: `<path d="M0 90V72h30v-6h20v24zM300 90V68h26v-6h18v28zM350 90V74h50v16z"/>`,
    f: `<path d="M72 90V24h26v66zM75 24V12h20v12zM79 12V5h12v7zM83 5l2-5 2 5z"/>
        <path d="M98 90V52h92v38zM104 52l4-10 4 10zM124 52l4-12 4 12zM144 52l4-10 4 10zM164 52l4-12 4 12zM180 52l4-9 4 9zM128 52a14 10 0 0 1 28 0z"/>
        <path d="M244 90V44h34v46zM250 44V30h22v14zM254 30l7-12 7 12zM244 44l-3-4h40l-3 4z"/>
        <path d="M212 90h4V58h-4zM214 58c-9-3-16 1-20 6 7-3 13-3 20-6zM214 58c9-3 16 1 20 6-7-3-13-3-20-6zM214 58c-5-7-12-8-18-6 7 1 12 3 18 6zM214 58c5-7 12-8 18-6-7 1-12 3-18 6z"/>
        <path d="M330 90h4V60h-4zM332 60c-9-3-16 1-20 6 7-3 13-3 20-6zM332 60c9-3 16 1 20 6-7-3-13-3-20-6zM332 60c-5-7-12-8-18-6 7 1 12 3 18 6zM332 60c5-7 12-8 18-6-7 1-12 3-18 6z"/>
        <path d="M0 90v-8h72v8zM190 90v-6h54v6zM278 90v-10h40v10z"/>`
  },
  // Barcelona: Sagrada Família, Torre Glòries, the sea.
  Barcelona: {
    b: `<path d="M0 90V70h24v-8h22v28zM196 90V66h30v24zM230 90V74h20v16z"/>`,
    f: `<path d="M56 90V48h120v42z"/>
        <path d="M66 48V20c0-6 4-12 5-16 1 4 5 10 5 16v28zM84 48V10c0-6 4-12 5-16 1 4 5 10 5 16v38zM102 48V2c0-5 3-10 4-14 1 4 4 9 4 14v46zM118 48V6c0-6 4-12 5-16 1 4 5 10 5 16v42zM136 48V14c0-6 4-12 5-16 1 4 5 10 5 16v34zM154 48V26c0-5 3-10 4-13 1 3 4 8 4 13v22z"/>
        <path d="M270 90V34c0-14 8-24 16-24s16 10 16 24v56z"/>
        <path d="M0 90v-6h56v6zM176 90v-8h20v8z"/>
        <path d="M312 86c10-6 18-6 28 0s18 6 28 0 18-6 32 0v4h-88z" opacity=".7"/>`
  },
  // Valencia: L'Hemisfèric, the Palau de les Arts, an orange tree.
  Valencia: {
    b: `<path d="M0 90V72h26v-6h18v24zM362 90V70h38v20z"/>`,
    f: `<path fill-rule="evenodd" d="M40 90c18-26 46-32 74-32s56 6 74 32zM88 82c8-10 18-14 26-14s18 4 26 14z"/>
        <path d="M200 90c4-30 26-62 76-74-30 20-42 46-40 74zM236 90c10-24 34-40 70-42-22 12-34 26-36 42z"/>
        <path d="M322 90h5V66h-5z"/><circle cx="324.5" cy="56" r="17"/>
        <path d="M0 90v-6h40v6zM306 90v-6h56v6z"/>`
  },
  // Granada: the Alhambra on its hill, Sierra Nevada behind.
  Granada: {
    b: `<path d="M0 90V58l40-30 30 18 40-34 46 32 34-22 50 36 36-20 44 28 40-26 40 32v28z"/>`,
    f: `<path d="M20 90c40-26 120-34 200-30s130 14 160 30z"/>
        <path d="M70 66V44h26v22zM70 44v-5h4v3h4v-3h4v3h4v-3h4v3h2v-3h4v5zM96 64V54h70v10zM166 62V36h20v26zM166 36v-4h4v2h4v-2h4v2h4v-2h4v4zM186 62V50h60v12zM246 62V40h18v22zM246 40v-4h4v2h4v-2h4v2h2v-2h4v4z"/>
        <path d="M110 54l4-6 4 6zM130 54l4-6 4 6zM202 50l4-6 4 6zM222 50l4-6 4 6z"/>
        <path d="M300 90h3V70h-3zM301.5 70c-6-14-2-26 0-34 2 8 6 20 0 34zM320 90h3V74h-3zM321.5 74c-5-11-2-21 0-28 2 7 5 17 0 28z"/>`
  },
};

// City per level. The Dutch level name stays the main label; the city is the world you are in.
export const CITY = { A1: 'Madrid', A2: 'Sevilla', B1: 'Barcelona', B2: 'Valencia', C1: 'Granada' };
export const CITY_LINE = {
  Madrid: 'Waar het allemaal begint', Sevilla: 'Zon, tapas en flamenco', Barcelona: 'Aan zee, tussen Gaudí',
  Valencia: 'Sinaasappels en paella', Granada: 'Onder het Alhambra',
};

// Little lit windows inside the buildings: shown at dusk and at night.
let skyN = 0;
function windows(city) {
  let out = '';
  for (let y = 10; y < 84; y += 7) for (let x = 2; x < 398; x += 6) {
    const r = hash(city + x + ':' + y) % 100;
    if (r < 22) out += `<rect x="${x}" y="${y}" width="2.4" height="3.2" rx=".6" opacity="${r < 8 ? 1 : .65}"/>`;
  }
  return out;
}
export function skyline(city, cls = '', fit = 'none') {
  const s = S[city] || S.Madrid, id = 'skc' + (++skyN);
  return svg(`<svg class="skyline ${cls}" viewBox="0 0 400 90" preserveAspectRatio="${fit}" aria-hidden="true">
    <defs><clipPath id="${id}">${s.f}</clipPath></defs>
    <g class="sk-b">${s.b}</g><g class="sk-f">${s.f}</g><g class="sk-l" clip-path="url(#${id})">${windows(city)}</g></svg>`);
}

// Blue tiled header for the tab screens: Dutch title, Spanish subtitle, optional extra on the right.
export function pageHead(title, es, right) {
  return h('header', { class: 'band band-s' },
    h('div', { class: 'band-row' },
      h('div', { class: 'grow' }, h('h1', { class: 'band-t' }, title), h('div', { class: 'band-es' }, es)),
      right || null));
}

// City guides: a short postcard and local phrases you would actually hear there.
export const GUIDE = {
  Madrid: {
    slang: [['¡Mola mazo!', 'Het is supertof!', 'Jongerentaal uit Madrid.'], ['ir de cañas', 'biertjes gaan drinken', 'Na het werk ga je ‘de cañas’.'], ['el foro', 'Madrid zelf', 'Zo noemen Spanjaarden de hoofdstad soms.'], ['¡Qué chulo!', 'Wat gaaf!', 'Chulo is ook een stoere Madrileen.'], ['un chulapo', 'een traditionele Madrileen', 'Met pet en vest op het feest van San Isidro.']],
    hi: '¡Bienvenido a Madrid!',
    text: 'De hoofdstad van Spanje. Madrileños eten laat, wandelen door het Retiro-park en drinken overal een caña.',
    say: [['una caña, por favor', 'een klein biertje, alstublieft'], ['un bocadillo de calamares', 'een broodje met gefrituurde inktvis'],
      ['el chocolate con churros', 'warme chocolade met churros'], ['vamos al Retiro', 'we gaan naar het Retiro-park'],
      ['¿Dónde está la Puerta del Sol?', 'Waar is de Puerta del Sol?'], ['¡Mola mucho!', 'Het is supertof!']],
  },
  Sevilla: {
    slang: [['¡Qué arte!', 'Wat een klasse!', 'Een groot compliment in Andalusië.'], ['¡Illo!', 'Hé, jij!', 'Van ‘chiquillo’; je hoort het overal in Sevilla.'], ['¡Miarma!', 'Lieverd!', 'Van ‘mi alma’ (mijn ziel).'], ['estar canino', 'uitgehongerd zijn', 'Na een lange dag ben je ‘canino’.'], ['una bulla', 'een grote drukte', 'Vooral tijdens de Semana Santa.']],
    hi: '¡Bienvenido a Sevilla!',
    text: 'Hét zuiden: zon, flamenco en sinaasappelbomen in de straten. In de lente is de hele stad één groot feest.',
    say: [['vamos a tapear', 'we gaan tapas eten'], ['unas tapas, por favor', 'een paar tapas, alstublieft'],
      ['hace mucho calor', 'het is erg warm'], ['el flamenco', 'de flamenco'],
      ['la Feria de Abril', 'het aprilfeest'], ['¡Olé!', 'Olé! (bravo!)']],
  },
  Barcelona: {
    slang: [['Bon dia', 'Goedemorgen', 'Catalaans: dat hoor je hier overal.'], ['Si us plau', 'Alsjeblieft', 'Catalaans voor por favor.'], ['Moltes gràcies', 'Hartelijk bedankt', 'Catalaans voor muchas gracias.'], ['¡Ostras!', 'Jeetje!', 'Een nette manier om je te verbazen.'], ['hacer un vermut', 'een aperitief nemen', 'Op zondag rond het middaguur.']],
    hi: '¡Bienvenido a Barcelona!',
    text: 'Een stad aan zee, vol gebouwen van Gaudí. Naast Spaans spreken veel mensen er ook Catalaans.',
    say: [['vamos a la playa', 'we gaan naar het strand'], ['un paseo por las Ramblas', 'een wandeling over de Ramblas'],
      ['el pan con tomate', 'brood met tomaat'], ['la Sagrada Familia', 'de Sagrada Família'],
      ['¿Hablas catalán?', 'Spreek je Catalaans?'], ['el mar Mediterráneo', 'de Middellandse Zee']],
  },
  Valencia: {
    slang: [['¡Che!', 'Hé!', 'Het bekendste woordje van Valencia.'], ['el esmorzaret', 'het tweede ontbijt', 'Een broodje rond elf uur, heilig in Valencia.'], ['Bon profit', 'Eet smakelijk', 'Valenciaans voor buen provecho.'], ['la mascletà', 'het knalvuurwerk', 'Elke middag om twee uur tijdens de Fallas.'], ['¡Che, qué bueno!', 'Hé, wat lekker!', 'In het Valenciaans schrijf je: ¡Xe, que bo!']],
    hi: '¡Bienvenido a Valencia!',
    text: 'De stad van de paella en de sinaasappels. In maart draait alles om Las Fallas, met vuurwerk en enorme beelden.',
    say: [['una paella valenciana', 'een Valenciaanse paella'], ['un zumo de naranja', 'een glas sinaasappelsap'],
      ['una horchata, por favor', 'een horchata (zoet drankje), alstublieft'], ['las Fallas', 'het Fallas-feest'],
      ['los fuegos artificiales', 'het vuurwerk'], ['en bici por el Turia', 'met de fiets door het Turia-park']],
  },
  Granada: {
    slang: [['la malafollá', 'het nurkse humeur van Granada', 'Granadinos zijn er stiekem trots op.'], ['¿Me pones una tapita?', 'Mag ik een tapaatje?', 'Bij elk drankje gratis.'], ['estar a gusto', 'het naar je zin hebben', 'Op een terras met uitzicht op het Alhambra.'], ['ir de tapeo', 'tapas gaan eten', 'Van bar naar bar, met bij elk drankje een tapa.'], ['¡Hasta luego, Lucas!', 'Tot later!', 'Een grappige, rijmende manier van gedag zeggen.']],
    hi: '¡Bienvenido a Granada!',
    text: 'Onder de besneeuwde Sierra Nevada ligt het Alhambra, een Moors paleis. Bij een drankje krijg je hier vaak gratis tapas.',
    say: [['la tapa es gratis', 'de tapa is gratis'], ['la Alhambra', 'het Alhambra'],
      ['el barrio del Albaicín', 'de wijk Albaicín'], ['las vistas son preciosas', 'het uitzicht is prachtig'],
      ['esquiar por la mañana', '\'s ochtends skiën'], ['la Sierra Nevada', 'de Sierra Nevada']],
  },
};

// ¡Bienvenido! or ¡Bienvenida!, depending on how you want to be addressed.
const hi = (g) => get().profile?.g === 'f' ? g.hi.replace('Bienvenido', 'Bienvenida') : g.hi;

// Full-screen city guide. `arrival` = you just reached this city by finishing the level before it.
export function cityGuide(city, arrival = false) {
  const g = GUIDE[city]; if (!g) return;
  const root = document.getElementById('app');
  const close = () => { sfx('tap'); el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  const el = h('div', { class: 'screen guide' + (arrival ? ' arrival' : '') },
    h('div', { class: 'scroll' },
      h('header', { class: 'band guide-band ' + skyClass(city) }, skyFx(city),
        h('button', { class: 'guide-x', 'aria-label': 'Sluiten', onclick: close }, icon('close')),
        h('div', { class: 'guide-kicker' }, arrival ? 'Verhuisd · nieuwe stad' : 'Stadsgids'),
        h('h1', { class: 'band-t' }, arrival ? hi(g) : city),
        h('div', { class: 'band-es' }, CITY_LINE[city]),
        h('div', { class: 'guide-sky' }, skyline(city))),
      h('div', { class: 'pad guide-body stagger' },
        arrival ? movedCard(city) : null,
        h('p', { class: 'guide-text' }, g.text),
        tripCard(city),
        h('button', { class: 'trip postal-btn', onclick: () => import('./screens/casa.js').then(m => m.postal(city)) },
          h('div', { class: 'trip-ic' }, icon('upload')), h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, 'Correos'), h('b', null, 'Una postal desde ' + city), h('small', null, 'Maak een ansichtkaart en stuur hem naar vrienden')), icon('next')),
        h('div', { class: 'section-t', style: { padding: '22px 0 0' } }, h('h2', null, 'Wat je hier hoort')),
        h('div', { class: 'ex-list' }, g.say.map(([es, nl]) => speakBtn(h('button', { class: 'ex' }, icon('speaker'),
          h('div', null, h('div', { class: 'es' }, es), h('div', { class: 'nl' }, nl))), es))),
        g.slang ? h('div', { class: 'section-t', style: { padding: '22px 0 0' } }, h('h2', null, 'Así se habla aquí')) : null,
        g.slang ? h('div', { class: 'ex-list' }, g.slang.map(([es, nl, note]) => speakBtn(h('button', { class: 'ex slang' }, icon('speaker'),
          h('div', null, h('div', { class: 'es' }, es), h('div', { class: 'nl' }, nl), h('small', null, note))), es))) : null)),
    h('div', { class: 'dock' }, h('button', { class: 'btn block terra', onclick: close }, arrival ? '¡Vamos!' : 'Terug')));
  root.append(el);
  if (arrival) { sfx('done'); setTimeout(() => speak(hi(g)), 500); }
}

// Remember which cities you have been welcomed in; show the welcome once when you arrive somewhere new.
export function maybeArrive(city) {
  const S = get(); S.cities ||= [];
  if (S.cities.includes(city)) return;
  const first = !S.cities.length;
  S.cities.push(city); save();
  if (!first && city !== 'Madrid') setTimeout(() => cityGuide(city, true), 600);
}

// Palabra del día: one word with a drawing from the units you have reached, the same all day.
export function wordOfDay(lvl, upto) {
  const card = h('div', { class: 'wod', hidden: true });
  (async () => {
    const plan = C().plan; const ids = plan.map((p, i) => [p, i]).filter(([p, i]) => p.lvl === lvl && i <= upto + 2).map(([p]) => p.id);
    const words = [];
    for (const id of ids) { try { const u = await getUnit(id); for (const l of u.lessons || []) for (const w of l.words || []) if (pic(w[0])) words.push(w); } catch {} }
    if (!words.length) return;
    const nouns = words.filter(w => gender(w[0])); const pool = nouns.length >= 3 ? nouns : words;
    const [es, nl] = pool[hash(dayKey() + lvl) % pool.length];
    card.replaceChildren(
      h('div', { class: 'wod-pic' }, picEl(es)),
      h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, 'Palabra del día'), h('div', { class: 'wod-es' }, esWord(es)), h('div', { class: 'wod-nl' }, nl)),
      speakBtn(h('button', { class: 'wod-spk', 'aria-label': 'Luister' }, icon('speaker')), es));
    card.onclick = () => card.querySelector('.wod-spk').click();
    card.hidden = false;
  })();
  return card;
}

// Passport on the Ik screen: a stamp for every city you have reached; tap one to open its guide.
export function passport(curLvl) {
  const lv = Object.keys(CITY), at = lv.indexOf(curLvl);
  return h('div', { class: 'passport' }, lv.map((l, i) => {
    const city = CITY[l], been = i <= at;
    return h('button', { class: 'stamp' + (been ? ' been' : '') + (i === at ? ' here' : ''), disabled: !been, 'aria-label': city,
      onclick: () => { sfx('tap'); cityGuide(city); } },
      h('div', { class: 'stamp-in' }, skyline(city, '', 'xMidYMax slice')), h('span', null, city), h('small', null, l));
  }));
}

// Stadsavontuur: one conversation per city that really happens there, at that city's level.
let TRIPS = null;
export async function loadTrips() { if (!TRIPS) TRIPS = await (await fetch('data/trips.json')).json(); return TRIPS; }
function tripCard(city) {
  const card = h('div', { class: 'trip', hidden: true });
  loadTrips().then(T => {
    const t = T[city]; if (!t) return;
    const done = (get().trips || []).includes(city);
    card.replaceChildren(
      h('div', { class: 'trip-ic' }, icon(done ? 'check' : 'chat')),
      h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, 'Stadsavontuur · ' + t.lvl), h('b', null, t.title), h('small', null, t.scene)),
      icon('next'));
    card.onclick = () => startTrip(city);
    card.hidden = false;
  }).catch(() => {});
  return card;
}
export async function startTrip(city) {
  const T = await loadTrips(); const t = T[city]; if (!t) return;
  sfx('tap');
  const [{ runSession }, { tab }] = await Promise.all([import('./screens/run.js'), import('./app.js')]);
  document.querySelectorAll('.guide').forEach(g => g.remove());
  runSession(document.getElementById('app'), {
    kind: 'game', queue: [{ type: 'chat', d: t, lvl: t.lvl }],
    onDone: () => { const S = get(); S.trips ||= []; if (!S.trips.includes(city)) S.trips.push(city); save(); },
    onExit: () => tab('home'),
  });
}

// When you move: the boxes arrive at your new address.
function movedCard(city) {
  const el = h('div', { class: 'moved', hidden: true });
  import('./screens/life.js').then(m => m.loadLife()).then(L => {
    const a = L.home?.[city]; if (!a) return;
    el.replaceChildren(h('div', { class: 'boxes' }, h('i'), h('i'), h('i')),
      h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, 'Je nieuwe adres'), h('b', null, a.addr), h('small', null, a.barrio + ' · de verhuisdozen staan al binnen')));
    el.hidden = false;
  }).catch(() => {});
  return el;
}
