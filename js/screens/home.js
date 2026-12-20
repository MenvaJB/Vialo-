// Home: greeting, streak, daily goal, the big "continue" card and the level mosaic.
import { h, svg, dayKey } from '../util.js';
import { icon } from '../icons.js';
import { C, getUnit, steps, LVLS } from '../content.js';
import { buildLesson, buildDialog, buildSpeak, buildStory } from '../session.js';
import { gateFor } from '../vocab.js';
import { get, today, lessonsDone, markLesson, openUnit } from '../store.js';
import { tileSVG, patternSVG, LEVELS } from '../tiles.js';
import { CITY, CITY_LINE, skyline, cityGuide, maybeArrive, wordOfDay } from '../spain.js';
import { runSession } from './run.js';
import { root, home } from '../app.js';
import { sfx } from '../audio.js';
import { lifeStrip } from './life.js';
import { skyClass, skyFx } from '../world.js';

let viewLvl = null;

export const goalXP = () => (get().profile?.goal || 10) * 10;

export function startIndex() {
  const lvl = get().profile?.level || 'A1';
  return Math.max(0, C().plan.findIndex(p => p.lvl === lvl));
}
// The unit the learner is working on: first unfinished unit from their start level.
export function currentUnit() {
  const plan = C().plan;
  for (let i = startIndex(); i < plan.length; i++) if (needed(plan[i])) return i;
  return plan.length - 1;
}
export function unitState(i, cur = currentUnit()) {
  const p = C().plan[i], done = lessonsDone(p.id).length;
  const opened = get().progress[p.id]?.opened;
  return { done, fill: done / p.n, locked: i > cur && !done && !opened, current: i === cur, complete: done >= p.n };
}
export function tileEl(i, fill, extra = '') {
  const p = C().plan[i];
  const st = unitState(i);
  const f = fill ?? st.fill;
  const t = h('div', { class: 'tile ' + extra + (f >= 1 ? ' done' : f > 0 ? ' part' : '') + (st.locked && fill == null ? ' locked' : ''), style: { '--c': LEVELS[p.lvl].c } },
    tileSVG(i, p.lvl, f, { locked: st.locked && fill == null }));
  return t;
}

function greeting() {
  const hr = new Date().getHours();
  return hr < 6 ? '¡Buenas noches' : hr < 13 ? '¡Buenos días' : hr < 20 ? '¡Buenas tardes' : '¡Buenas noches';
}

export function ring(val, max, size = 44, color = 'var(--verde)', label) {
  const r = size / 2 - 4, c = 2 * Math.PI * r, p = Math.min(1, val / max);
  return h('div', { class: 'ring', style: { width: size + 'px', height: size + 'px' } },
    svg(`<svg viewBox="0 0 ${size} ${size}" style="width:${size}px;height:${size}px"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="5"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" style="transition:stroke-dashoffset .8s var(--ease)"/></svg>`),
    h('div', { class: 'lbl' }, label ?? (p >= 1 ? '✓' : Math.round(p * 100) + '%')));
}

export function homeScreen() {
  const S = get(), plan = C().plan;
  const cur = currentUnit(), cp = plan[cur];
  if (!viewLvl) viewLvl = cp.lvl;
  const name = S.profile?.name;
  const st = S.streak, d = today();
  const L = LEVELS[cp.lvl];
  const done = lessonsDone(cp.id);

  const top = h('div', { class: 'topbar' },
    h('div', { class: 'avatar' }, (name || 'V')[0].toUpperCase()),
    h('div', { class: 'greet grow' }, h('small', null, new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })), greeting() + (name ? ', ' + name : '') + '!'),
    h('div', { class: 'chip flame' + (st.last === dayKey() ? '' : ' cold'), 'aria-label': st.count + ' dagen op rij' }, icon('flame'), st.count),
    ring(d.xp, goalXP()));

  // The next step inside the current unit.
  const nextIdx = (() => { for (let i = 0; i < cp.n; i++) if (!done.includes(i)) return i; return 0; })();
  const dots = h('div', { class: 'dots' }, Array.from({ length: cp.n }, (_, i) => h('i', { class: done.includes(i) ? 'd' : i === nextIdx ? 'n' : '' })));

  const city = CITY[cp.lvl];
  const emblem = tileEl(cur, 1); emblem.style.setProperty('--c', L.c);
  const band = h('div', { class: 'band band-home ' + skyClass(city) }, skyFx(city), top,
    h('button', { class: 'band-city', 'aria-label': 'Stadsgids ' + city, onclick: () => { sfx('tap'); cityGuide(city); } },
      h('span', { class: 'city-pill' }, icon('book'), city), skyline(city)));
  maybeArrive(city);
  const hero = h('div', { class: 'hero az', style: { '--lvl': L.c, '--lvlInk': L.ink } },
    h('div', { class: 'emblem' }, emblem),
    h('div', { class: 'eyebrow' }, `${cp.lvl} · ${city} · Unit ${cur - plan.findIndex(p => p.lvl === cp.lvl) + 1}`),
    h('h2', null, cp.title),
    h('p', null, cp.goal),
    dots,
    h('div', { class: 'go' }, h('button', { class: 'btn', onclick: () => { sfx('tap'); startStep(cur, nextIdx); } }, icon('play2'), done.length ? 'Verder' : 'Start')));

  const lvlBar = h('div', { class: 'lvls' });
  const head = h('div', { class: 'lvl-head' });
  const grid = h('div', { class: 'mosaic stagger' });
  const drawLevel = () => {
    lvlBar.replaceChildren(...LVLS.map(lv => {
      const units = plan.filter(p => p.lvl === lv);
      const frac = units.reduce((a, p) => a + Math.min(1, lessonsDone(p.id).length / p.n), 0) / units.length;
      return h('button', { class: 'lvl' + (lv === viewLvl ? ' on' : ''), style: { '--c': LEVELS[lv].c }, onclick: () => { sfx('tap'); viewLvl = lv; drawLevel(); } },
        lv, h('span', { class: 'p' }, h('b', { style: { width: frac * 100 + '%' } })));
    }));
    const units = plan.map((p, i) => [p, i]).filter(([p]) => p.lvl === viewLvl);
    const full = units.filter(([p]) => lessonsDone(p.id).length >= p.n).length;
    head.replaceChildren(h('div', null, h('div', { class: 'display' }, CITY[viewLvl]), h('div', { class: 'sub' }, `${viewLvl} · ${LEVELS[viewLvl].name} · ${CITY_LINE[CITY[viewLvl]]}`)), h('div', { class: 'eyebrow' }, `${full}/${units.length}`));
    grid.replaceChildren(...units.map(([p, i]) => {
      const s = unitState(i, cur);
      const t = tileEl(i, null, s.current ? 'current' : '');
      t.style.setProperty('--c', LEVELS[p.lvl].c);
      t.append(h('span', { class: 'num' }, i - plan.findIndex(x => x.lvl === p.lvl) + 1));
      if (s.locked) t.append(h('span', { class: 'lock' }, icon('lock')));
      return h('button', { class: 'tile-btn', onclick: () => { sfx('tap'); unitSheet(i); }, 'aria-label': p.title }, t);
    }));
  };
  drawLevel();

  return h('div', { class: 'screen enter' }, h('div', { class: 'scroll' }, band, hero, lifeStrip(), wordOfDay(cp.lvl, cur), lvlBar, head, grid,
    h('div', { class: 'mosaic-foot' },
      h('span', null, h('i', { style: { background: LEVELS[viewLvl]?.c || L.c } }), 'Klaar'),
      h('span', null, h('i', { style: { boxShadow: 'inset 0 0 0 2px var(--line2)' } }), 'Nog te doen'))));
}

const STEP_ICON = { dlg: 'chat', speak: 'mic', story: 'book' };
// still part of the main path? (units completed before the extra steps existed only need their core steps)
function needed(p) {
  const d = lessonsDone(p.id);
  return get().progress[p.id]?.legacy ? d.filter(k => k < p.nb).length < p.nb : d.length < p.n;
}

// Bottom sheet with all steps of a unit.
export async function unitSheet(i) {
  const p = C().plan[i];
  const unit = await getUnit(p.id);
  const S = steps(unit);
  const st = unitState(i);
  const done = lessonsDone(p.id);
  let sel = (() => { for (let k = 0; k < S.length; k++) if (!done.includes(k)) return k; return 0; })();
  const back = h('div', { class: 'sheet-backdrop', onclick: close });
  const name = h('div', { class: 'lesson-name' });
  const go = h('button', { class: 'btn block', style: { '--c': LEVELS[p.lvl].c, '--cd': LEVELS[p.lvl].ink } });
  const dots = h('div', { class: 'lessons' }, S.map((s, k) => h('button', {
    class: 'lesson-dot' + (s.kind !== 'lesson' ? ' dlg' : '') + (done.includes(k) ? ' done' : ''), style: { '--c': LEVELS[p.lvl].c },
    onclick: () => { sfx('tap'); sel = k; upd(); } }, s.kind !== 'lesson' ? icon(STEP_ICON[s.kind]) : k + 1 - S.slice(0, k).filter(x => x.kind !== 'lesson').length)));
  function upd() {
    [...dots.children].forEach((d, k) => d.classList.toggle('next', k === sel && !done.includes(k)));
    [...dots.children].forEach((d, k) => d.style.transform = k === sel ? 'scale(1.08)' : '');
    name.textContent = S[sel].title;
    go.replaceChildren(icon(st.locked ? 'lock' : 'play2'), st.locked ? 'Toch beginnen' : done.includes(sel) ? 'Nog eens' : 'Start');
  }
  go.onclick = () => { sfx('tap'); if (st.locked) openUnit(p.id); close(); startStep(i, sel); };
  const tile = tileEl(i); tile.style.setProperty('--c', LEVELS[p.lvl].c);
  const sheet = h('div', { class: 'sheet' }, h('div', { class: 'grab' }),
    h('div', { class: 'unit-head' }, tile, h('div', null, h('div', { class: 'eyebrow' }, `${p.lvl} · ${done.length}/${p.n}`), h('h3', null, p.title), h('p', null, p.goal),
      h('span', { class: 'gram-pill' }, icon('book'), p.gram))),
    h('div', { class: 'scroll' }, dots), name, go);
  upd();
  root.append(back, sheet);
  let y0 = null;
  sheet.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  sheet.addEventListener('touchmove', e => { if (y0 != null && e.touches[0].clientY - y0 > 70 && sheet.querySelector('.scroll').scrollTop <= 0) { y0 = null; close(); } }, { passive: true });
  function close() { sheet.classList.add('closing'); back.style.opacity = '0'; back.style.transition = 'opacity .25s'; setTimeout(() => { sheet.remove(); back.remove(); }, 250); }
}

export async function startStep(i, k) {
  const p = C().plan[i];
  const unit = await getUnit(p.id);
  const S = steps(unit), step = S[k];
  const repeat = lessonsDone(p.id).includes(k);
  // Word gate: every word this step shows is taught first (and lessons with room pre-teach the next steps' words).
  let extra = [];
  try { extra = await gateFor(unit, k); } catch (e) { console.warn('gate', e); }
  const queue = step.kind === 'dlg' ? buildDialog(unit, step, extra) : step.kind === 'speak' ? buildSpeak(unit, step, extra) : step.kind === 'story' ? buildStory(unit, step, extra) : buildLesson(unit, step, repeat, extra);
  const before = lessonsDone(p.id).length / p.n;
  runSession(root, {
    kind: 'lesson', queue,
    onDone: () => markLesson(p.id, k),
    onExit: home,
    tile: () => {
      const n = lessonsDone(p.id).length, after = n / p.n;
      const t = tileEl(i, before); t.style.setProperty('--c', LEVELS[p.lvl].c);
      setTimeout(() => t.replaceChildren(tileSVG(i, p.lvl, after)), 500);
      if (after >= 1) t.classList.add('done');
      return h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' } }, t,
        h('div', { class: 'eyebrow', style: { color: LEVELS[p.lvl].c } }, after >= 1 ? `¡Tegel compleet! · ${p.title}` : `${p.title} · ${n}/${p.n}`));
    },
  });
}
