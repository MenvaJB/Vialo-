// Herhalen: everything FSRS says is due, plus the trickiest items.
import { h, svg } from '../util.js';
import { icon } from '../icons.js';
import { due, dueCount, buckets, hardest, total } from '../srs.js';
import { buildReview } from '../session.js';
import { runSession } from './run.js';
import { root, tab } from '../app.js';
import { speakBtn, sfx } from '../audio.js';
import { pic, esWord } from '../pics.js';

export function reviewScreen() {
  const n = dueCount(), all = total(), b = buckets();
  const size = 220, r = 96, c = 2 * Math.PI * r;
  const frac = all ? 1 - n / all : 1;
  const ringEl = h('div', { class: 'bigring' },
    svg(`<svg viewBox="0 0 ${size} ${size}"><circle cx="110" cy="110" r="${r}" fill="none" stroke="var(--line)" stroke-width="18"/>
      <circle cx="110" cy="110" r="${r}" fill="none" stroke="${n ? 'var(--terra)' : all ? 'var(--verde)' : 'var(--line)'}" stroke-width="18" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - frac)}" style="transition:stroke-dashoffset 1s var(--ease)"/></svg>`),
    h('div', { class: 'c' }, n ? [h('b', null, n), h('span', null, 'te herhalen')] : [h('div', { class: 'ring-ico', style: { color: all ? 'var(--verde)' : 'var(--ink3)' } }, icon(all ? 'check' : 'review')), h('span', null, all ? 'Alles bij' : 'Nog leeg')]));

  const start = (items) => runSession(root, { kind: 'review', queue: buildReview(items), onExit: () => tab('review') });
  const hard = hardest(12);
  const body = h('div', { class: 'stagger' },
    h('div', { class: 'section-t', style: { paddingTop: 'calc(var(--safe-t) + 22px)' } }, h('h2', { class: 'display h1' }, 'Herhalen')),
    ringEl,
    h('div', { class: 'pad' }, n
      ? h('button', { class: 'btn block terra', onclick: () => { sfx('tap'); start(due(15)); } }, icon('play2'), `Herhaal ${Math.min(15, n)}`)
      : all ? h('p', { class: 'center muted', style: { fontWeight: 600 } }, 'Je geheugen is helemaal bij. Kom later terug.') : h('p', { class: 'center muted', style: { fontWeight: 600 } }, 'Na je eerste les verschijnen hier je woorden.')),
    all ? h('div', { class: 'section-t' }, h('h2', null, 'Je geheugen'), h('span', { class: 'eyebrow' }, all + ' items')) : null,
    all ? h('div', { class: 'buckets' }, [['Nieuw', 'var(--terra)'], ['Groeit', 'var(--saffron)'], ['Stevig', 'var(--cobalt)'], ['Zit erin', 'var(--verde)']].map(([t, col], i) =>
      h('div', { class: 'bucket' }, h('i', { style: { background: col } }), h('b', null, b[i]), h('span', null, t)))) : null,
    hard.length ? h('div', { class: 'section-t' }, h('h2', null, 'Lastig'), h('button', { class: 'chip', style: { color: 'var(--terra)' }, onclick: () => start(hard) }, icon('target'), 'Oefen')) : null,
    hard.length ? h('div', { class: 'list' }, hard.slice(0, 8).map(x => speakBtn(h('button', { class: 'li' },
      h('span', { class: 'lic' }, pic(x.es) ? h('span', { style: { fontSize: '21px' } }, pic(x.es)) : icon('speaker')), h('div', { class: 'grow' }, h('div', { class: 'es', style: { fontSize: '18px', fontWeight: 600 } }, esWord(x.es)), h('small', null, x.nl)),
      h('span', { class: 'faint', style: { fontWeight: 800, fontSize: '13px' } }, x.lapses + '×')), x.es))) : null);
  return h('div', { class: 'screen enter' }, h('div', { class: 'scroll' }, body));
}
