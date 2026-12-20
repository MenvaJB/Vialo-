// First run: welcome → name → level (or a 10-question placement) → daily goal.
import { h, shuffle, sample, sleep, haptic } from '../util.js';
import { icon } from '../icons.js';
import { C, loadLevel, LVLS } from '../content.js';
import { setProfile } from '../store.js';
import { tileSVG, LEVELS } from '../tiles.js';
import { speak, sfx, unlock } from '../audio.js';
import { root } from '../app.js';
import { CITY, skyline } from '../spain.js';

export function onboarding(done) {
  const prof = { goal: 10, level: 'A1', startedAt: Date.now() };
  const screen = (...kids) => root.replaceChildren(h('div', { class: 'screen enter' }, h('div', { class: 'onb' }, ...kids)));

  function welcome() {
    const lv = ['A1', 'A2', 'B1', 'B2'];
    const art = h('div', { class: 'mini-mosaic' }, Array.from({ length: 12 }, (_, i) => {
      const t = h('div', { class: 'tile' + (i % 5 === 0 ? '' : ' done'), style: { animationDelay: i * 0.06 + 's' } }, tileSVG(i, lv[i % 4], i % 5 === 0 ? 0.45 : 1));
      return t;
    }));
    screen(h('div', { class: 'art band onb-band' }, art, h('div', { class: 'onb-sky' }, skyline('Madrid'))),
      h('div', { class: 'stagger' },
        h('div', { class: 'eyebrow', style: { color: 'var(--terra)' } }, 'Vialo'),
        h('h1', null, 'Spaans, ', h('em', null, 'tegel'), ' voor tegel.'),
        h('p', { class: 'lead' }, 'Elke dag een paar minuten. Jij luistert, tikt en praat. Je mozaïek groeit mee.'),
        h('div', { class: 'actions' }, h('button', { class: 'btn block terra', onclick: () => { unlock(); sfx('tap'); speak('¡Hola! Bienvenido a Vialo.'); name(); } }, '¡Empezamos!', icon('arrow')))));
  }

  function name() {
    const input = h('input', { class: 'typebox', placeholder: 'Je voornaam', maxlength: 20, autocomplete: 'given-name', enterkeyhint: 'next', style: { fontFamily: 'var(--f-ui)' } });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') next(); });
    const next = () => { prof.name = input.value.trim(); sfx('tap'); level(); };
    // Spanish greets men and women differently: bienvenido / bienvenida.
    const gsel = h('div', { class: 'gsel' });
    const drawG = () => gsel.replaceChildren(...[['m', 'Bienvenido', 'man'], ['f', 'Bienvenida', 'vrouw']].map(([k, es, nl]) =>
      h('button', { class: 'opt' + (prof.g === k ? ' on' : ''), onclick: () => { sfx('tap'); prof.g = k; drawG(); } }, h('div', null, es, h('small', null, 'ik ben een ' + nl)))));
    drawG();
    screen(h('div', { class: 'stagger', style: { flex: 1 } },
      h('div', { class: 'eyebrow' }, '1 / 3'), h('h1', null, '¿Cómo te llamas?'),
      h('p', { class: 'lead' }, 'Hoe heet je?'), h('div', { class: 'namebox' }, input),
      h('div', { class: 'eyebrow', style: { marginTop: '22px' } }, 'In het Spaans ben je…'), gsel),
      h('div', { class: 'actions' }, h('button', { class: 'btn block', onclick: next }, 'Verder'), h('button', { class: 'btn quiet block', onclick: () => { prof.name = ''; level(); } }, 'Overslaan')));
    setTimeout(() => input.focus(), 400);
  }

  function level() {
    const opt = (ic, c, title, sub, fn) => h('button', { class: 'opt', onclick: () => { sfx('tap'); fn(); } }, h('span', { class: 'ci', style: { background: c } }, icon(ic)), h('div', null, title, h('small', null, sub)));
    screen(h('div', { class: 'stagger', style: { flex: 1 } },
      h('div', { class: 'eyebrow' }, '2 / 3'), h('h1', null, '¿Hablas español?'),
      h('div', { class: 'choice' },
        opt('sparkle', 'var(--saffron)', 'Ik begin bij nul', 'Start bij A1', () => { prof.level = 'A1'; goal(); }),
        opt('target', 'var(--cobalt)', 'Ik ken al wat', '2 minuten testje', placement)),
      h('div', { class: 'eyebrow', style: { marginTop: '26px', marginBottom: '10px' } }, 'Of kies zelf'),
      h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, LVLS.map(lv => h('button', { class: 'lvl', style: { '--c': LEVELS[lv].c }, onclick: () => { prof.level = lv; sfx('tap'); goal(); } }, lv)))));
  }

  // Adaptive-ish: two meaning questions per level, climbing until two misses in a level.
  async function placement() {
    const results = {};
    for (const lv of LVLS) {
      const data = await loadLevel(lv);
      const words = Object.values(data).flatMap(u => u.lessons.slice(0, 6).flatMap(l => l.words || [])).filter(w => w[0].length < 22);
      const qs = sample(words, 2);
      let right = 0;
      for (const w of qs) {
        const wrong = sample(words.filter(x => x[1] !== w[1]), 3).map(x => x[1]);
        right += await ask(lv, w, shuffle([w[1], ...wrong])) ? 1 : 0;
      }
      results[lv] = right;
      if (right === 0) break;
    }
    // Start at the first level that wasn't answered perfectly.
    prof.level = LVLS.find(l => results[l] !== 2) || 'C1';
    verdict();
  }
  let qn = 0;
  function ask(lv, w, opts) {
    return new Promise(res => {
      qn++;
      const box = h('div', { class: 'opts' }, opts.map(o => h('button', { class: 'opt', onclick: async (e) => {
        const ok = o === w[1];
        e.currentTarget.classList.add(ok ? 'ok' : 'bad'); sfx(ok ? 'ok' : 'bad'); haptic();
        await sleep(550); res(ok);
      } }, o)));
      screen(h('div', { style: { flex: 1 } },
        h('div', { class: 'eyebrow' }, `Testje · ${qn}`),
        h('div', { class: 'prompt', style: { marginTop: '14px' } }, h('span', { class: 'hint' }, 'Wat betekent'), h('span', { class: 'es', style: { fontSize: '38px' } }, w[0])),
        box),
        h('button', { class: 'btn quiet block', onclick: () => res(false) }, 'Weet ik niet'));
      speak(w[0]);
    });
  }
  function verdict() {
    const L = LEVELS[prof.level];
    sfx('done');
    screen(h('div', { class: 'art' }, h('div', { class: 'tile done', style: { width: '150px', boxShadow: 'var(--shadow-2)', animation: 'tileDrop .8s var(--spring) both' } }, tileSVG(3, prof.level, 1))),
      h('div', { class: 'stagger center' }, h('div', { class: 'eyebrow' }, 'Je start in ' + CITY[prof.level]), h('h1', { style: { color: L.c } }, prof.level + ' · ' + L.name),
        h('p', { class: 'lead' }, 'Te makkelijk of te moeilijk? Je kunt elke tegel openen.'),
        h('div', { class: 'actions' }, h('button', { class: 'btn block', onclick: goal }, 'Verder'))));
  }

  function goal() {
    const opts = [[5, 'Rustig'], [10, 'Normaal'], [15, 'Serieus'], [20, 'Intens']];
    let pickd = 10;
    const g = h('div', { class: 'goals' }, opts.map(([m, l]) => h('button', { class: 'opt' + (m === 10 ? ' sel' : ''), onclick: (e) => {
      pickd = m; [...g.children].forEach(b => b.classList.remove('sel')); e.currentTarget.classList.add('sel'); sfx('tap'); } }, h('b', null, m), h('small', null, 'min'), h('small', null, l))));
    screen(h('div', { class: 'stagger', style: { flex: 1 } },
      h('div', { class: 'eyebrow' }, '3 / 3'), h('h1', null, '¿Cuánto tiempo al día?'),
      h('p', { class: 'lead' }, 'Elke dag een beetje werkt beter dan af en toe veel.'), g),
      h('div', { class: 'actions' }, h('button', { class: 'btn block terra', onclick: () => { prof.goal = pickd; setProfile(prof); sfx('done'); done(); } }, '¡Vamos!', icon('arrow'))));
  }

  welcome();
}
