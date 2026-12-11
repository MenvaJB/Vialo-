// Uitspraak: speak like someone from Spain. Per sound: hear the difference, mirror Lucía, then say it and get told what went wrong.
import { h, shuffle, sample, sleep, haptic } from '../util.js';
import { icon } from '../icons.js';
import { C } from '../content.js';
import { RENDER } from '../ex.js';
import { speak, speakBtn, sfx, canRecord, startRecording, playUrl, stopSpeech } from '../audio.js';
import { pronResult, coachDone } from '../store.js';
import { runSession } from './run.js';
import { root } from '../app.js';

// Mirror: hear Lucía, record yourself, compare both, then judge one specific thing.
RENDER.mirror = (ex, api) => {
  const it = ex.item, s = ex.sound;
  if (!canRecord()) { api.skip(); return; }
  let url = null, stop = null;
  const rec = h('button', { class: 'rec', 'aria-label': 'Neem op' }, icon('mic'));
  const status = h('div', { class: 'rec-status' }, 'Luister, tik dan op de microfoon en zeg het na.');
  const cmp = h('div', { class: 'mirror-cmp', style: { display: 'none' } },
    speakBtn(h('button', { class: 'mirror-b' }, icon('speaker'), h('span', null, 'Lucía')), it.es),
    h('button', { class: 'mirror-b me', onclick: () => url && playUrl(url) }, icon('replay'), h('span', null, 'Jij')));
  const q = h('div', { class: 'mirror-q', style: { display: 'none' } }, s.check);
  api.stage.append(h('div', { class: 'prompt' }, h('span', { class: 'hint' }, 'Spiegelen'), null),
    h('div', { class: 'speakcard' }, h('div', { class: 'es saywords' }, it.es), h('div', { class: 'nl' }, it.nl),
      h('div', { style: { display: 'flex', gap: '12px', justifyContent: 'center' } }, speakBtn(h('button', { class: 'speak' }, icon('speaker')), it.es), speakBtn(h('button', { class: 'speak slow' }, icon('snail')), it.es, { slow: true })),
      h('div', { class: 'rec-area' }, rec, status), cmp, q));
  setTimeout(() => speak(it.es), 300);
  rec.addEventListener('click', async () => {
    haptic();
    if (stop) { const f = stop; stop = null; url = await f(); rec.classList.remove('on'); rec.replaceChildren(icon('mic')); done(); return; }
    stopSpeech();
    try {
      let loud = false, quiet = 0; const t0 = Date.now();
      stop = await startRecording((lv) => {
        const now = Date.now();
        if (lv > 0.14) { loud = true; quiet = 0; } else if (loud && lv < 0.05) { quiet ||= now; if (now - quiet > 1100 && stop) rec.click(); }
        if (now - t0 > 8000 && stop) rec.click();
      });
      rec.classList.add('on'); rec.replaceChildren(icon('stop')); status.textContent = 'Ik neem op…';
    } catch { api.skip(); }
  });
  async function done() {
    status.textContent = 'Vergelijk: eerst Lucía, dan jij.';
    cmp.style.display = ''; q.style.display = '';
    speak(it.es).then(() => sleep(250)).then(() => url && playUrl(url));
    api.dock.replaceChildren(h('div', { class: 'row' },
      h('button', { class: 'btn ghost', style: { flex: 1 }, onclick: () => { pronResult(s.id, false); api.answer(false, { es: it.es, nl: it.nl, skill: 'speaking', soft: true, why: s.miss }); } }, 'Nog niet'),
      h('button', { class: 'btn verde', style: { flex: 1 }, onclick: () => { pronResult(s.id, true); api.answer(true, { es: it.es, nl: it.nl, skill: 'speaking' }); } }, 'Ja')));
  }
  api.quiet('Kan nu niet praten', () => api.skip());
};

export function pronQueue(s) {
  const q = [{ type: 'tip', tip: s.tip }];
  const pairs = s.pairs || [];
  shuffle([...pairs, ...pairs]).slice(0, 6).forEach(p => q.push({ type: 'pair', pair: p, target: Math.random() < 0.5 ? p[0] : p[1] }));
  sample(s.words || [], pairs.length ? 2 : 3).forEach(w => q.push({ type: 'mirror', sound: s, item: { es: w[0], nl: w[1] } }));
  // Say both words of a pair; if we hear the other one, say exactly why.
  sample(pairs, 2).forEach(p => [[p[0], p[2], p[1], p[3]], [p[1], p[3], p[0], p[2]]].forEach(([w, n, o, on]) =>
    q.push({ type: 'speak', pron: s.id, miss: s.miss, item: { es: w, nl: n }, confuse: [[o, `Ik hoorde «${o}» (${on}) in plaats van «${w}» (${n}). ${s.miss}`]] })));
  sample(s.words || [], 2).forEach(w => q.push({ type: 'speak', pron: s.id, miss: s.miss, item: { es: w[0], nl: w[1] } }));
  (s.sents || []).slice(0, 1).forEach(w => q.push({ type: 'speak', pron: s.id, miss: s.miss, item: { es: w[0], nl: w[1] } }));
  return q;
}

export function startPron(id, onExit) {
  const s = C().sounds.find(x => x.id === id);
  runSession(root, { kind: 'game', queue: pronQueue(s), onExit, onDone: () => coachDone('pron') });
}
