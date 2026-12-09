// Builds exercise queues for lessons, dialogues and review sessions.
import { shuffle, sample, pick, uniq, norm, tokens } from './util.js';
import { due } from './srs.js';
import { get } from './store.js';

const wItem = (w, u) => ({ k: 'w:' + w[0], es: w[0], nl: w[1], note: w[2], kind: 'w', u });
const sItem = (s, u) => ({ k: 's:' + s[0], es: s[0], nl: s[1], alt: s[2] || {}, kind: 's', u });

// Distractor pools from the whole unit (+ fallbacks), never equal to the answer.
function pools(unit) {
  const W = uniq(unit.lessons.flatMap(l => l.words || []), w => w[0]);
  const S = uniq(unit.lessons.flatMap(l => l.sents || []), s => s[0]);
  return { W, S };
}
function others(pool, field, answer, n) {
  const a = norm(answer, true);
  return sample(uniq(pool.map(x => x[field]).filter(x => x && norm(x, true) !== a), x => norm(x, true)), n);
}

const choice = (item, mode, opts) => ({ type: 'choice', mode, item, ...opts });

function wordChoice(item, mode, P) {
  if (mode === 'spanish') {
    const d = others(P.W, 0, item.es, 3);
    return choice(item, mode, { options: shuffle([item.es, ...d]), answer: item.es });
  }
  const d = others(P.W, 1, item.nl, 3);
  return choice(item, mode, { options: shuffle([item.nl, ...d]), answer: item.nl });
}
function sentChoice(item, P) {
  const d = others(P.S, 1, item.nl, 2);
  return choice(item, 'sentence', { options: shuffle([item.nl, ...d]), answer: item.nl });
}
function build(item, P, listen = false) {
  const t = item.es.split(/\s+/).map(x => x.replace(/^[¿¡"«]+|[.,!?;:"»…]+$/g, '')).filter(Boolean);
  const have = new Set(t.map(x => x.toLowerCase()));
  const extra = sample(uniq(P.W.flatMap(w => w[0].split(/\s+/)).concat(P.S.flatMap(s => tokens(s[0])))
    .map(x => x.replace(/^[¿¡"«]+|[.,!?;:"»…]+$/g, '')).filter(x => x && !have.has(x.toLowerCase())), x => x.toLowerCase()), t.length > 6 ? 2 : 3);
  return { type: 'build', listen, item, words: t, bank: shuffle([...t, ...extra]) };
}
const fill = (g, u) => ({ type: 'fill', item: { k: 'g:' + g[0], es: g[0].replace('___', g[1]), nl: g[3], kind: 'g', u }, text: g[0], answer: g[1], options: shuffle([g[1], ...(g[2] || []).slice(0, 3)]) });
const typeW = (item) => ({ type: 'type', item });
const speakS = (item) => ({ type: 'speak', item });

// A brand-new lesson: introduce, retrieve, mix, produce, speak.
export function buildLesson(unit, step, repeat = false) {
  const P = pools(unit), l = step.l, u = unit.id;
  const W = (l.words || []).map(w => wItem(w, u));
  const S = (l.sents || []).map(s => sItem(s, u));
  const G = (l.gram || []);
  const q = [];
  if (l.tip && !repeat) q.push({ type: 'tip', tip: l.tip });

  const modes = ['meaning', 'listen', 'spanish', 'meaning', 'listen'];
  if (!repeat) {
    for (let i = 0; i < W.length; i += 2) {
      const pair = W.slice(i, i + 2);
      pair.forEach(w => q.push({ type: 'intro', item: w }));
      pair.forEach((w, j) => q.push(wordChoice(w, modes[(i + j) % modes.length], P)));
    }
  } else {
    W.forEach((w, i) => q.push(wordChoice(w, ['spanish', 'listen', 'meaning'][i % 3], P)));
  }
  if (W.length >= 3) q.push({ type: 'match', items: W.slice(0, 5) });

  // Weave in 2 older due items (interleaving), never from this lesson.
  const fresh = new Set([...W, ...S].map(x => x.k));
  due(8).filter(d => !fresh.has(d.k)).slice(0, 2).forEach(d => q.push(reviewEx(d, P)));

  const s = shuffle(S);
  if (s[0]) q.push(build(s[0], P));
  if (s[1]) q.push(build(s[1], P, true));
  G.slice(0, 2).forEach(g => q.push(fill(g, u)));
  if (s[2]) q.push(sentChoice(s[2], P));
  if (s[3]) q.push(build(s[3], P));
  const tw = W.filter(w => w.es.length <= 14);
  if (tw.length) q.push(typeW(pick(tw)));
  const sp = S.slice().sort((a, b) => a.es.length - b.es.length)[0];
  if (sp) q.push(speakS(sp));
  return q;
}

export const buildDialog = (unit, step) => [{ type: 'chat', d: step.d, u: unit.id, lvl: unit.lvl }];

// Speaking lesson: first shadow each model sentence, then produce it from a Dutch cue or a spoken question.
export function buildSpeak(unit, step) {
  const items = step.sp.items.map(it => ({ es: it.es, nl: it.nl, alt: it.alt || [], q: it.q }));
  const q = items.map(it => ({ type: 'speak', item: { ...it, nl: it.nl.replace(/^Antwoord:\s*/i, '') } }));
  shuffle(items).forEach(it => q.push({ type: 'speak', produce: true, q: it.q, item: it }));
  return q;
}

// Story: read along, then three comprehension questions.
export function buildStory(unit, step) {
  const st = step.st;
  return [{ type: 'story', st }, ...st.qs.map(q => ({ type: 'storyq', q, title: st.title }))];
}

// Review: pick the exercise by how stable the memory is (recognition → production).
function reviewEx(d, P) {
  const pool = P || reviewPool();
  if (d.kind === 's') {
    if (d.stab < 3) return sentChoice(d, pool);
    return Math.random() < 0.25 ? speakS(d) : build(d, pool, Math.random() < 0.5);
  }
  if (d.kind === 'g') return sentChoice(d, pool);
  if (d.stab < 2) return wordChoice(d, Math.random() < 0.5 ? 'meaning' : 'listen', pool);
  if (d.stab < 10) return wordChoice(d, Math.random() < 0.5 ? 'spanish' : 'listen', pool);
  return d.es.length <= 16 ? typeW(d) : wordChoice(d, 'spanish', pool);
}
function reviewPool() {
  const cards = Object.values(get().cards);
  return { W: cards.filter(c => c.t === 'w').map(c => [c.es, c.nl]), S: cards.filter(c => c.t !== 'w').map(c => [c.es, c.nl]) };
}
export function buildReview(items) {
  const P = reviewPool();
  return items.map(d => {
    const ex = reviewEx(d, P);
    if (ex.type === 'choice' && ex.options.length < 3) return d.kind === 'w' ? (d.es.length <= 16 ? typeW(d) : speakS(d)) : build(d, P, Math.random() < 0.5);
    return ex;
  }).filter(Boolean).slice(0, 20);
}
