// Mi vida: living in Spain. The real clock sets the Spanish day, neighbours and friends message you,
// you have a flat with rooms to explore, and the calendar follows Spanish holidays.
import { h, dayKey, daysBetween } from '../util.js';
import { icon } from '../icons.js';
import { get, save } from '../store.js';
import { speakBtn, sfx } from '../audio.js';
import { C } from '../content.js';
import { picEl, picOf, esWord, loadPics } from '../pics.js';
import { CITY } from '../spain.js';
import { currentUnit } from './home.js';
import { skyClass, skyFx, weather, WX, wxNow } from '../world.js';
import { startAmbient, stopAmbient, ambientOn } from '../ambient.js';
import { barrioMap, loadBarrio, radio, partido } from './barrio.js';
import { salonCard, loteria, uvas, reyes, loadCasa } from './casa.js';
import { cityGuide, startTrip } from '../spain.js';

let L = null;
export async function loadLife() { if (!L) L = await (await fetch('data/life.json')).json(); return L; }
export const lifeReady = () => !!L;

const cityNow = () => { const lvl = C().plan[currentUnit()]?.lvl || 'A1'; return { lvl, city: CITY[lvl] }; };

// "Son las tres y cuarto de la tarde"
const HOURS = ['doce', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once'];
const MINS = { 0: '', 5: ' y cinco', 10: ' y diez', 15: ' y cuarto', 20: ' y veinte', 25: ' y veinticinco', 30: ' y media', 35: ' menos veinticinco', 40: ' menos veinte', 45: ' menos cuarto', 50: ' menos diez', 55: ' menos cinco' };
export function horaES(d = new Date()) {
  let m = Math.round(d.getMinutes() / 5) * 5, hr = d.getHours();
  if (m === 60) { m = 0; hr++; }
  const shown = (m > 30 ? hr + 1 : hr) % 24;
  const w = HOURS[shown % 12];
  const part = shown < 6 ? ' de la madrugada' : shown < 13 ? ' de la mañana' : shown < 21 ? ' de la tarde' : ' de la noche';
  return (w === 'una' ? 'Es la una' : 'Son las ' + w) + MINS[m] + (m === 0 && (shown === 0 || shown === 12) ? (shown === 0 ? ' (medianoche)' : ' (mediodía)') : part);
}

// Easter Sunday (anonymous Gregorian algorithm).
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const hh = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - hh - k) % 7, m = Math.floor((a + 11 * hh + 22 * l) / 451);
  const mo = Math.floor((hh + l - 7 * m + 114) / 31), da = ((hh + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mo - 1, da);
}
const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
function span(f, y) {
  if (f.easter != null) { const s = addD(easter(y), f.easter); return [s, addD(s, f.len - 1)]; }
  if (f.tomatina) { let d = new Date(y, 7, 31); while (d.getDay() !== 3) d = addD(d, -1); return [d, d]; }
  return [new Date(y, f.m - 1, f.d), new Date(y, f.m - 1, f.to || f.d)];
}
// Today's fiesta (if any) and the next ones, from the real calendar.
export function fiestas(now = new Date()) {
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const all = [];
  for (const y of [t.getFullYear(), t.getFullYear() + 1]) for (const f of L.fiestas) { const [s, e] = span(f, y); if (e >= t) all.push({ f, s, e, days: Math.round((s - t) / 864e5) }); }
  all.sort((a, b) => a.s - b.s);
  return { today: all.find(x => x.s <= t && x.e >= t) || null, next: all.filter(x => x.s > t).slice(0, 4) };
}

// Messages unlock one per day after you moved in; the first two are there right away.
export function threads() {
  if (!L) return [];
  const S = get(), { city } = cityNow();
  S.life ||= {}; S.life.since ||= {};
  if (!S.life.since[city]) { S.life.since[city] = dayKey(); save(); }
  const read = S.life.read || [], at = S.life.readAt || {}, today = dayKey();
  // one new conversation a day; follow-ups come the day after the conversation they refer to
  const base = (L.msgs[city] || []).filter(m => !m.after);
  const open = 2 + Math.max(0, daysBetween(S.life.since[city], today));
  const list = base.slice(0, open);
  for (const m of L.msgs[city] || []) if (m.after && at[m.after] && daysBetween(at[m.after], today) >= 1) list.push(m);
  if (L.farewell?.[city]) list.unshift(L.farewell[city]);
  return list.map(m => ({ ...m, read: read.includes(m.id) }));
}
export const unread = () => threads().filter(t => !t.read).length;

// Recado de hoy: one small errand per weekday (Sunday churros, Saturday vermú…), played as a chat.
export const recado = () => L?.recados?.find(r => r.dow === new Date().getDay());
export const recadoDone = () => get().life?.recado === dayKey();
function recadoCard(lvl) {
  const r = recado(); if (!r) return null;
  const done = recadoDone();
  return h('button', { class: 'recado' + (done ? ' done' : ''), onclick: () => openThread({ id: null, who: r.who, scene: r.scene, lines: r.lines, recado: true }, lvl) },
    h('div', { class: 'rec-pic' }, picOf(r.pic) || ''),
    h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, done ? '¡Hecho! · recado de hoy' : 'Recado de hoy'), h('b', null, r.es), h('small', null, r.nl)),
    icon(done ? 'check' : 'next'));
}

const FRIEND = { Madrid: 'Pablo', Sevilla: 'Manolo', Barcelona: 'Marc', Valencia: 'Toni', Granada: 'Don Rafael' };
function openThread(t, lvl) {
  sfx('tap'); stopAmbient();
  import('./run.js').then(({ runSession }) => import('../app.js').then(({ tab }) => runSession(document.getElementById('app'), {
    kind: 'game', queue: [{ type: 'chat', d: { who: t.who, scene: t.scene, lines: t.lines, voice: t.voice }, lvl }],
    onDone: () => {
      const S = get(); S.life ||= {};
      if (t.recado) S.life.recado = dayKey();
      else if (t.job) S.life.job = dayKey();
      else if (t.id) {
        S.life.read ||= []; S.life.readAt ||= {};
        if (!S.life.read.includes(t.id)) { S.life.read.push(t.id); S.life.readAt[t.id] = dayKey(); if (t.cita) addCita(t); }
      }
      save();
    },
    onExit: () => tab('vida'),
  })));
}

function roomSheet(r) {
  sfx('tap');
  const root = document.getElementById('app');
  const close = () => { sheet.classList.add('closing'); back.remove(); setTimeout(() => sheet.remove(), 250); };
  const back = h('div', { class: 'sheet-backdrop', onclick: close });
  const sheet = h('div', { class: 'sheet room-sheet' }, h('div', { class: 'grab' }),
    h('div', { class: 'room-head' }, h('div', { class: 'room-pic' }, picEl(r.es, '') || ''), h('div', null, h('h3', { class: 'display' }, esWord(r.es)), h('small', null, r.nl))),
    h('div', { class: 'scroll' }, h('div', { class: 'room-items' }, r.items.map(([es, nl, pid]) => speakBtn(h('button', { class: 'ritem' },
      h('div', { class: 'ri-pic' }, pidEl(pid, es)), h('div', { class: 'ri-es' }, esWord(es)), h('div', { class: 'ri-nl' }, nl)), es)))),
    h('button', { class: 'btn block', style: { marginTop: '14px' }, onclick: close }, 'Klaar'));
  root.append(back, sheet);
}
const pidEl = (pid, es) => (pid ? picById(pid) : picEl(es)) || h('div', { class: 'ri-none' }, es.split(' ').pop()[0].toUpperCase());
const picById = (id) => picOf(id);

export function lifeScreen() {
  const scr = h('div', { class: 'screen enter' });
  const draw = () => {
    const { lvl, city } = cityNow();
    const now = new Date(), hr = now.getHours() + now.getMinutes() / 60;
    const phase = L.day.find(p => hr >= p.from && hr < p.to) || L.day[0];
    const home = L.home[city];
    const F = fiestas(now);
    const T = threads();
    const wx = weather(city, now), W = WX[wxNow(city, now)];
    const sndOn = get().settings.ambient !== false;
    const snd = h('button', { class: 'amb-btn' + (sndOn ? ' on' : ''), 'aria-label': 'Straatgeluiden', onclick: () => {
      const S = get(); S.settings.ambient = !(S.settings.ambient !== false); save();
      if (S.settings.ambient) startAmbient(city); else stopAmbient();
      snd.classList.toggle('on', S.settings.ambient); snd.lastChild.textContent = S.settings.ambient ? 'geluid aan' : 'geluid uit'; } }, icon('sound'), sndOn ? 'geluid aan' : 'geluid uit');
    const clock = h('div', { class: 'life-right' }, h('div', { class: 'life-clock' }, now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })),
      h('div', { class: 'wx-chip' }, h('span', { class: 'wx-ic' }, picOf(W.pic) || ''), wx.now + '°'));
    const wxCard = h('div', { class: 'wx-card' },
      h('div', { class: 'wx-top' }, h('div', { class: 'wx-pic' }, picOf(W.pic) || ''),
        h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, 'El tiempo en ' + city), speakBtn(h('button', { class: 'wx-es' }, W.es, icon('speaker')), W.es), h('small', null, W.nl)),
        h('div', { class: 'wx-temp' }, h('b', null, wx.now + '°'), h('small', null, 'máx. ' + wx.hi + '°'))),
      speakBtn(h('button', { class: 'wx-say' }, h('span', { class: 'msg-av' }, (L.msgs[city]?.[0]?.who || 'V')[0]), h('div', null, h('div', { class: 'es' }, '«' + W.say + '»'), h('div', { class: 'nl' }, W.sayNl))), W.say));

    const nowCard = h('div', { class: 'now-card' },
      h('div', { class: 'now-top' }, h('div', { class: 'now-pic' }, phaseEl(phase)),
        h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, 'Ahora en ' + city), h('div', { class: 'now-t' }, phase.es), h('div', { class: 'now-h' }, horaES(now)))),
      speakBtn(h('button', { class: 'ex now-say' }, icon('speaker'), h('div', null, h('div', { class: 'es' }, phase.say.es), h('div', { class: 'nl' }, phase.say.nl))), phase.say.es),
      h('p', { class: 'now-note' }, phase.note));

    const fiestaCard = (x, big) => h('div', { class: 'fiesta' + (big ? ' today' : '') },
      h('div', { class: 'fi-date' }, h('b', null, x.s.getDate()), h('span', null, x.s.toLocaleDateString('es-ES', { month: 'short' }).replace('.', ''))),
      h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, x.days <= 0 ? '¡Hoy!' : x.days === 1 ? 'Mañana' : `Dentro de ${x.days} días`),
        h('b', null, x.f.es), h('small', null, x.f.nl),
        big ? h('p', null, x.f.note) : null,
        big ? speakBtn(h('button', { class: 'fi-say' }, icon('speaker'), x.f.say[0], h('em', null, x.f.say[1])), x.f.say[0]) : null,
        fiestaGame(x)),
      !big ? speakBtn(h('button', { class: 'fi-spk', 'aria-label': 'Luister' }, icon('speaker')), x.f.say[0]) : null);
    const nextBig = !F.today && F.next[0] && F.next[0].days <= 7 ? F.next[0] : null;

    const msgs = h('div', { class: 'list msgs' }, T.length ? T.slice().reverse().map(t => h('button', { class: 'li msg' + (t.read ? '' : ' new'), onclick: () => openThread(t, lvl) },
      h('span', { class: 'msg-av' }, t.who.replace(/^Do(ña|n) /, '')[0]),
      h('div', { class: 'grow' }, h('div', { class: 'msg-top' }, h('b', null, t.who), h('small', null, t.read ? 'gelezen' : 'nieuw')),
        h('div', { class: 'msg-role' }, t.role), h('div', { class: 'msg-prev' }, t.lines[0].npc)),
      t.read ? icon('check') : h('i', { class: 'dot' }))) : h('div', { class: 'li' }, 'Nog geen berichtjes.'));

    const rooms = h('div', { class: 'rooms' }, L.rooms.map(r => h('button', { class: 'room', onclick: () => roomSheet(r) },
      h('div', { class: 'room-pic' }, picEl(r.es) || ''), h('b', null, esWord(r.es)), h('small', null, r.nl))));

    scr.replaceChildren(h('div', { class: 'scroll' },
      h('header', { class: 'band band-s band-life ' + skyClass(city) }, skyFx(city), h('div', { class: 'band-row' },
        h('div', { class: 'grow' }, h('h1', { class: 'band-t' }, 'Mi vida'), h('div', { class: 'band-es' }, 'en ' + city + ' · ' + home.barrio), snd), clock)),
      h('div', { class: 'pad' }, nowCard, wxCard, agendaCard(lvl, city), jobCard(lvl, city), recadoCard(lvl)),
      h('div', { class: 'section-t' }, h('h2', null, 'Mensajes'), h('span', { class: 'eyebrow' }, T.filter(t => !t.read).length ? T.filter(t => !t.read).length + ' nieuw' : 'alles gelezen')),
      msgs,
      h('div', { class: 'section-t' }, h('h2', null, 'Mi barrio'), h('span', { class: 'eyebrow' }, 'tik op een plek')),
      barrioMap(city, lvl, { recados: L.recados, barrio: home.barrio, friend: FRIEND[city],
        rooms: () => scr.querySelector('.rooms')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
        trip: () => startTrip(city), guide: () => cityGuide(city),
        chat: (r) => openThread({ id: null, who: r.who, scene: r.scene, lines: r.lines, recado: r.dow === new Date().getDay() }, lvl) }),
      h('div', { class: 'section-t' }, h('h2', null, 'Mi salón'), h('span', { class: 'eyebrow' }, 'jouw woonkamer')),
      h('div', { class: 'pad' }, salonCard()),
      h('div', { class: 'section-t' }, h('h2', null, 'Mi piso'), h('span', { class: 'eyebrow' }, home.addr)),
      rooms,
      h('div', { class: 'section-t' }, h('h2', null, 'Fiestas'), h('span', { class: 'eyebrow' }, 'de Spaanse kalender')),
      h('div', { class: 'pad fiestas' }, F.today ? fiestaCard(F.today, true) : null, nextBig ? fiestaCard(nextBig, true) : null,
        ...F.next.filter(x => x !== nextBig).slice(0, 3).map(x => fiestaCard(x, false)))));
  };
  const go = () => { draw(); if (get().settings.ambient !== false) startAmbient(cityNow().city); };
  if (L && picOf('bed')) go(); else { scr.append(h('div', { class: 'empty', style: { paddingTop: '40vh' } }, '…')); Promise.all([loadLife(), loadPics(), loadBarrio(), loadCasa()]).then(go); }
  return scr;
}
function phaseEl(p) { return picById(p.pic); }

// A small "life" strip on the Leren screen: what Spain is doing right now, and who wrote to you.
export function lifeStrip() {
  const el = h('button', { class: 'life-strip', hidden: true, onclick: () => { sfx('tap'); import('../app.js').then(({ tab }) => tab('vida')); } });
  const fill = () => {
    const now = new Date(), hr = now.getHours() + now.getMinutes() / 60;
    const phase = L.day.find(p => hr >= p.from && hr < p.to) || L.day[0];
    const T = threads(), un = T.filter(t => !t.read);
    const r = recado(), rd = recadoDone();
    el.replaceChildren(h('div', { class: 'ls-pic' }, picOf(phase.pic) || ''),
      h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, 'Ahora · ' + now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) + ' · ' + weather(cityNow().city, now).now + '°'), h('b', null, phase.es),
        h('small', null, un.length ? `${un[0].who} te ha escrito${un.length > 1 ? ` (+${un.length - 1})` : ''}` : nextCita() ? 'Hoy a las ' + nextCita().t + ': ' + nextCita().es : r && !rd ? 'Recado de hoy: ' + r.es.toLowerCase() : 'Mi vida en ' + cityNow().city)),
      un.length ? h('span', { class: 'ls-badge' }, un.length) : icon('next'));
    el.hidden = false;
  };
  Promise.all([loadLife(), loadPics()]).then(fill).catch(() => {});
  return el;
}

/* ───── Mi agenda: appointments from your chats, the weekly match, the radio, your errand and your shift ───── */
const DOW = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
function addCita(t) {
  const S = get(), d = new Date();
  let add = typeof t.cita.dd === 'number' ? t.cita.dd : ((DOW[t.cita.dd] - d.getDay() + 7) % 7 || 7);
  const when = new Date(d.getFullYear(), d.getMonth(), d.getDate() + add);
  S.life.citas ||= []; S.life.citas.push({ day: dayKey(when), t: t.cita.t, es: t.cita.es, nl: t.cita.nl, who: t.who });
  S.life.citas = S.life.citas.filter(c => c.day >= dayKey()).slice(-20);
}
const hm = (t) => { const [a, b] = t.split(':').map(Number); return a + b / 60; };
export function agenda(lvl, city, d = new Date()) {
  const S = get(), today = dayKey(d), items = [];
  for (const c of S.life?.citas || []) if (c.day === today) items.push({ t: c.t, es: c.es, nl: c.nl, kind: 'cita' });
  items.push({ t: '09:00', es: 'Las noticias en Radio Vialo', nl: 'Het nieuws op de radio', kind: 'radio' });
  const r = recado(); if (r) items.push({ t: '11:00', es: 'Recado: ' + r.es.toLowerCase(), nl: r.nl, kind: 'recado', done: recadoDone() });
  if (job(lvl, city)) items.push({ t: '18:00', es: 'Turno: ' + job(lvl, city).es.toLowerCase(), nl: 'Je dienst', kind: 'job', done: get().life?.job === today });
  if (d.getDay() === 6) items.push({ t: '21:00', es: 'El partido en el bar', nl: 'Voetbal kijken', kind: 'partido' });
  items.sort((a, b) => hm(a.t) - hm(b.t));
  const later = (S.life?.citas || []).filter(c => c.day > today).sort((a, b) => a.day.localeCompare(b.day) || hm(a.t) - hm(b.t)).slice(0, 3);
  return { items, later };
}
function agendaCard(lvl, city) {
  const now = new Date(), { items, later } = agenda(lvl, city, now), hr = now.getHours() + now.getMinutes() / 60;
  const act = { radio: () => radio(city, lvl), partido: () => partido(city, { friend: FRIEND[city] }),
    recado: () => { const r = recado(); openThread({ id: null, who: r.who, scene: r.scene, lines: r.lines, recado: true }, lvl); },
    job: () => { const j = job(lvl, city); openThread({ id: null, who: j.who, scene: j.scene, lines: j.lines, job: true }, lvl); } };
  const row = (it, past) => h(act[it.kind] ? 'button' : 'div', { class: 'ag-row' + (past || it.done ? ' past' : '') + ' k-' + it.kind, onclick: act[it.kind] ? () => { sfx('tap'); act[it.kind](); } : null },
    h('span', { class: 'ag-t' }, it.t), h('div', { class: 'grow' }, h('b', null, it.es), h('small', null, it.nl)), it.done ? icon('check') : act[it.kind] ? icon('next') : null);
  return h('div', { class: 'agenda' },
    h('div', { class: 'ag-head' }, h('div', { class: 'eyebrow' }, 'Mi agenda'), h('b', null, now.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }))),
    items.map(it => row(it, hm(it.t) + 1 < hr && it.kind !== 'recado' && it.kind !== 'job')),
    later.length ? h('div', { class: 'ag-later' }, h('div', { class: 'eyebrow' }, 'Próximamente'), later.map(c => h('div', { class: 'ag-row soon' },
      h('span', { class: 'ag-t' }, new Date(c.day + 'T12:00').toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '') + ' ' + c.t), h('div', { class: 'grow' }, h('b', null, c.es), h('small', null, c.nl))))) : null);
}

/* ───── Mi trabajo: from A2 on you have a job in your city, one shift a day ───── */
const JOB_F = [['Camarero', 'Camarera'], ['Guía turístico', 'Guía turística'], ['Profesor', 'Profesora']];
export function job(lvl, city) {
  const j = L?.jobs?.[city]; if (!j || lvl === 'A1') return null;
  const f = get().profile?.g === 'f';
  return f ? { ...j, es: JOB_F.reduce((s, [m, w]) => s.replace(m, w), j.es) } : j;
}
function jobCard(lvl, city) {
  const j = job(lvl, city); if (!j) return null;
  const done = get().life?.job === dayKey();
  return h('button', { class: 'recado job' + (done ? ' done' : ''), onclick: () => openThread({ id: null, who: j.who, scene: j.scene, lines: j.lines, job: true }, lvl) },
    h('div', { class: 'rec-pic' }, picOf(city === 'Granada' ? 'boek' : city === 'Valencia' ? 'kaart' : city === 'Barcelona' ? 'strand' : 'bier') || ''),
    h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, done ? '¡Turno terminado! · mi trabajo' : 'Mi trabajo · turno de hoy'), h('b', null, j.es), h('small', null, j.nl)),
    icon(done ? 'check' : 'next'));
}

// The next appointment still to come today.
function nextCita() {
  const now = new Date(), hr = now.getHours() + now.getMinutes() / 60;
  return (get().life?.citas || []).filter(c => c.day === dayKey() && hm(c.t) > hr).sort((a, b) => hm(a.t) - hm(b.t))[0] || null;
}

// Fiestas you can join in the app: the Christmas lottery, the twelve grapes, the Three Kings.
function fiestaGame(x) {
  const n = x.f.es, d = x.days;
  const b = (label, fn) => h('button', { class: 'fi-game', onclick: (e) => { e.stopPropagation(); sfx('tap'); fn(); } }, icon('play2'), label);
  if (n === 'La Lotería de Navidad' && d <= 21) return b(d > 0 ? 'Bekijk je décimo' : 'Rasca tu décimo', loteria);
  if (n === 'Nochevieja' && d <= 14) return b(d > 0 ? 'Oefen de doce uvas' : 'Las doce uvas', uvas);
  if (n === 'Día de Reyes' && d <= 1) return b('Abre tu regalo', reyes);
  return null;
}
