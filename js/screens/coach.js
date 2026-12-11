// Coach tab: today's plan, advice, skill profile, pronunciation and free conversation.
import { h } from '../util.js';
import { icon } from '../icons.js';
import { C } from '../content.js';
import { get, today } from '../store.js';
import { known } from '../srs.js';
import { skillStats, focusSkill, pronStats, focusSound, advice, SKILL_NAME } from '../coach.js';
import { buildTraining } from '../session.js';
import { runSession } from './run.js';
import { startPron } from './pron.js';
import { loadTalk, talkList, talkOpen, startTalk } from './talk.js';
import { currentUnit } from './home.js';
import { root, tab } from '../app.js';
import { sfx } from '../audio.js';
import { LEVELS } from '../tiles.js';

const back = () => tab('coach');
const pct = (x) => x == null ? '–' : Math.round(x * 100) + '%';

function miniRing(v, color) {
  const r = 17, c = 2 * Math.PI * r, p = v ?? 0;
  const el = h('div', { class: 'mring' });
  el.innerHTML = `<svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="${r}" fill="none" stroke="var(--line)" stroke-width="4"/><circle cx="21" cy="21" r="${r}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 21 21)"/></svg>`;
  el.append(h('span', null, v == null ? '·' : Math.round(v * 100)));
  return el;
}

export function startTraining(focus = focusSkill()) {
  const q = buildTraining(focus);
  if (!q.length) return;
  runSession(root, { kind: 'review', queue: q, onExit: back, onDone: () => { const d = today(); (d.coach ||= {}).train = 1; } });
}

export function coachScreen() {
  const S = get(), d = today(), doneT = d.coach || {};
  const stats = skillStats(), focus = focusSkill(stats);
  const ps = pronStats(), fs = focusSound(ps);
  const sound = C().sounds.find(s => s.id === fs);
  const cards = Object.keys(S.cards).length;
  const cur = currentUnit();

  const task = (key, ic, title, sub, fn, color, disabled) => h('button', { class: 'ctask' + (doneT[key] ? ' done' : '') + (disabled ? ' off' : ''), style: { '--c': color }, disabled, onclick: () => { sfx('tap'); fn(); } },
    h('span', { class: 'ci' }, icon(doneT[key] ? 'check' : ic)), h('div', { class: 'grow' }, h('b', null, title), h('small', null, sub)), icon('next'));

  const talkSlot = h('div');
  const talkListEl = h('div', { class: 'list' });
  loadTalk().then(() => {
    const T = talkList();
    const next = T.find(c => talkOpen(c, cur) && (S.talk?.[c.id]?.best || 0) < 80) || T.find(c => talkOpen(c, cur));
    talkSlot.replaceChildren(next
      ? task('talk', 'chat', 'Vrij praten: ' + next.title, `${next.who} · antwoord in je eigen woorden`, () => startTalk(next.id, back), 'var(--plum)')
      : task('talk', 'chat', 'Vrij praten', 'Komt vrij na unit 4: Over jezelf', () => {}, 'var(--plum)', true));
    talkListEl.replaceChildren(...T.map(c => {
      const open = talkOpen(c, cur), best = S.talk?.[c.id]?.best;
      const unit = C().plan.find(p => p.id === c.after);
      return h('button', { class: 'li' + (open ? '' : ' locked'), disabled: !open, onclick: () => { sfx('tap'); startTalk(c.id, back); } },
        h('span', { class: 'lvl-chip', style: { background: LEVELS[c.lvl].c } }, c.lvl),
        h('div', { class: 'grow' }, h('div', { style: { fontWeight: 700 } }, c.title), h('small', null, open ? c.scene : `Na unit “${unit?.title}”`)),
        open ? (best != null ? h('span', { class: 'score' }, best + '%') : icon('next')) : icon('lock'));
    }));
  });

  const plan = h('div', { class: 'cplan stagger' },
    task('train', 'target', 'Training op maat', cards >= 4 ? `14 oefeningen · focus: ${SKILL_NAME[focus]}` : 'Doe eerst een paar lessen', () => startTraining(focus), 'var(--cobalt)', cards < 4),
    task('pron', 'sound', 'Uitspraak: ' + sound.title, 'Klinken als iemand uit Spanje', () => startPron(fs, back), 'var(--terra)'),
    talkSlot);

  const bars = h('div', { class: 'skills' }, stats.map(s => h('div', { class: 'sk' + (s.id === focus ? ' focus' : '') },
    h('span', { class: 'si' }, icon(s.ic)),
    h('div', { class: 'grow' },
      h('div', { class: 'sk-top' }, h('b', null, s.name), h('span', null, s.n >= 8 ? pct(s.acc) + (s.trend >= 0.05 ? ' ↑' : s.trend <= -0.05 ? ' ↓' : '') : 'nog weinig data')),
      h('div', { class: 'bar' }, h('i', { style: { width: (s.n >= 8 ? s.acc * 100 : 0) + '%' } }))))));

  const sounds = h('div', { class: 'sgrid' }, ps.map(p => h('button', { class: 'sound' + (p.id === fs ? ' focus' : ''), onclick: () => { sfx('tap'); startPron(p.id, back); } },
    miniRing(p.n >= 4 ? p.acc : null, p.acc != null && p.acc < 0.6 ? 'var(--terra)' : 'var(--verde)'),
    h('b', { class: 'es' }, p.t), h('small', null, p.title))));

  const body = h('div', { class: 'stagger' },
    h('div', { class: 'section-t', style: { paddingTop: 'calc(var(--safe-t) + 22px)' } }, h('h2', { class: 'display h1' }, 'Coach'),
      h('span', { class: 'eyebrow' }, `${Object.values(S.cards).filter(c => c.t === 'w').length} woorden · ${S.streak.count} ${S.streak.count === 1 ? 'dag' : 'dagen'} op rij`)),
    h('div', { class: 'pad' }, h('div', { class: 'eyebrow', style: { margin: '4px 0 10px' } }, 'Vandaag'), plan),
    h('div', { class: 'section-t' }, h('h2', null, 'Advies')),
    h('div', { class: 'pad' }, h('div', { class: 'advice' }, advice().map(a => h('div', { class: 'adv' }, h('span', { class: 'ai' }, icon(a.ic)), h('p', null, a.t))))),
    h('div', { class: 'section-t' }, h('h2', null, 'Je vaardigheden'), h('span', { class: 'eyebrow' }, 'laatste 30')),
    h('div', { class: 'pad' }, bars),
    h('div', { class: 'section-t' }, h('h2', null, 'Uitspraak'), h('span', { class: 'eyebrow' }, 'Spaans uit Spanje')),
    h('div', { class: 'pad' }, sounds),
    h('div', { class: 'section-t' }, h('h2', null, 'Vrij praten'), h('span', { class: 'eyebrow' }, 'eigen woorden')),
    h('div', { style: { paddingBottom: '120px' } }, talkListEl));
  return h('div', { class: 'screen enter' }, h('div', { class: 'scroll' }, body));
}
