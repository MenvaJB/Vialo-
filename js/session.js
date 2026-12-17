// Builds exercise queues for lessons, dialogues and review sessions.
import { shuffle, sample, pick, uniq, norm, tokens } from './util.js';
import { due, hardest } from './srs.js';
import { get } from './store.js';
import { pic, picStrong } from './pics.js';

const wItem = (w, u) => ({ k: 'w:' + w[0], es: w[0], nl: w[1], note: w[2], kind: 'w', u });
const sItem = (s, u) => ({ k: 's:' + s[0], es: s[0], nl: s[1], alt: s[2] || {}, kind: 's', u });

// Distractor pools from the whole unit (+ fallbacks), never equal to the answer.
function pools(unit, extra = []) {
  const W = uniq(unit.lessons.flatMap(l => l.words || []).concat(extra), w => w[0]);
  const S = uniq(unit.lessons.flatMap(l => l.sents || []), s => s[0]);
  return { W, S };
}
function others(pool, field, answer, n) {
  const a = norm(answer, true);
  return sample(uniq(pool.map(x => x[field]).filter(x => x && norm(x, true) !== a), x => norm(x, true)), n);
}

const choice = (item, mode, opts) => ({ type: 'choice', mode, item, ...opts });

// Picture exercises: four pictured words with different meanings. null when the pool has too few pictures.
function picEx(item, type, P) {
  if (!picStrong(item.es)) return null;
  const p = pic(item.es);
  const pool = uniq(P.W.filter(w => w[0] !== item.es && picStrong(w[0]) && pic(w[0]) !== p && norm(w[1], true) !== norm(item.nl, true)), w => pic(w[0]));
  if (pool.length < 3) return null;
  const options = shuffle([{ es: item.es, nl: item.nl, p }, ...sample(pool, 3).map(w => ({ es: w[0], nl: w[1], p: pic(w[0]) }))]);
  return { type, item, options };
}

function wordChoice(item, mode, P) {
  if (mode === 'spanish') {
    const same = norm(item.nl, true);
    const d = others(P.W.filter(w => norm(w[1], true) !== same), 0, item.es, 3);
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
const fill = (g, u) => ({ type: 'fill', item: { k: 'g:' + g[0], es: g[0].replace('___', g[1]).replace(/^([¿¡]?)(\p{Ll})/u, (m, a, c) => a + c.toUpperCase()), nl: g[3], kind: 'g', u }, text: g[0], answer: g[1], hint: g[4] || '', options: shuffle([g[1], ...(g[2] || []).slice(0, 3)]) });
// A match round must never hold two cards with the same meaning.
const matchable = (W) => uniq(W, w => norm(w.nl, true)).slice(0, 5);

// Teach words in pairs: show each, then check each (recognition first).
function teach(W, P, q) {
  const modes = ['meaning', 'listen', 'spanish', 'meaning', 'listen'];
  for (let i = 0; i < W.length; i += 2) {
    const pair = W.slice(i, i + 2);
    pair.forEach(w => q.push({ type: 'intro', item: w }));
    pair.forEach((w, j) => {
      const m = modes[(i + j) % modes.length];
      // a word with a picture is checked through the picture (sound → picture, picture → word)
      q.push((m === 'listen' ? picEx(w, 'picture', P) : m === 'spanish' ? picEx(w, 'picword', P) : null) || wordChoice(w, m, P));
    });
  }
}
// New words that a dialogue, story or speaking step needs, taught up front.
function preteach(unit, extra) {
  if (!extra?.length) return [];
  const P = pools(unit, extra), W = extra.map(w => wItem(w, unit.id)), q = [];
  q.push({ type: 'tip', tip: { title: W.length === 1 ? 'Eerst één nieuw woord' : `Eerst ${W.length} nieuwe woorden`, body: 'Zo ken je straks elk woord dat je hoort en leest.', ex: [] }, quiet: true });
  teach(W, P, q);
  if (W.length >= 3) q.push({ type: 'match', items: matchable(W) });
  return q;
}
// Typing: any Spanish word with exactly the same meaning also counts (soy / estoy → "ik ben").
const typeW = (item, P) => ({ type: 'type', item, alts: P ? P.W.filter(w => w[0] !== item.es && norm(w[1], true) === norm(item.nl, true)).map(w => w[0]) : [] });
const speakS = (item) => ({ type: 'speak', item });

// A brand-new lesson: introduce, retrieve, mix, produce, speak.
export function buildLesson(unit, step, repeat = false, extra = []) {
  const P = pools(unit, extra), l = step.l, u = unit.id;
  const W = (l.words || []).concat(extra).map(w => wItem(w, u));
  const S = (l.sents || []).map(s => sItem(s, u));
  const G = (l.gram || []);
  const q = [];
  // Words first, then the rule: the tip's examples only use words that were just taught.
  if (!repeat) teach(W, P, q);
  else W.forEach((w, i) => q.push(wordChoice(w, ['spanish', 'listen', 'meaning'][i % 3], P)));
  if (l.tip && !repeat) q.push({ type: 'tip', tip: l.tip });
  if (W.length >= 3) q.push({ type: 'match', items: matchable(W) });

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
  if (tw.length) q.push(typeW(pick(tw), P));
  const sp = S.slice().sort((a, b) => a.es.length - b.es.length)[0];
  if (sp) q.push(speakS(sp));
  return q;
}

export const buildDialog = (unit, step, extra) => [...preteach(unit, extra), { type: 'chat', d: step.d, u: unit.id, lvl: unit.lvl }];

// Speaking lesson: first shadow each model sentence, then produce it from a Dutch cue or a spoken question.
export function buildSpeak(unit, step, extra) {
  const pre = preteach(unit, extra);
  const items = step.sp.items.map(it => ({ es: it.es, nl: it.nl, alt: it.alt || [], q: it.q }));
  const q = items.map(it => ({ type: 'speak', item: { ...it, nl: it.nl.replace(/^Antwoord:\s*/i, '') } }));
  shuffle(items).forEach(it => q.push({ type: 'speak', produce: true, q: it.q, item: it }));
  return [...pre, ...q];
}

// Story: read along, then three comprehension questions.
export function buildStory(unit, step, extra) {
  const st = step.st;
  return [...preteach(unit, extra), { type: 'story', st }, ...st.qs.map(q => ({ type: 'storyq', q, title: st.title }))];
}

// Review: pick the exercise by how stable the memory is (recognition → production).
function reviewEx(d, P) {
  const pool = P || reviewPool();
  if (d.kind === 's') {
    if (d.stab < 3) return sentChoice(d, pool);
    return Math.random() < 0.25 ? speakS(d) : build(d, pool, Math.random() < 0.5);
  }
  if (d.kind === 'g') return sentChoice(d, pool);
  if (picStrong(d.es) && Math.random() < 0.4) { const px = picEx(d, d.stab < 2 ? 'picture' : 'picword', pool); if (px) return px; }
  if (d.stab < 2) return wordChoice(d, Math.random() < 0.5 ? 'meaning' : 'listen', pool);
  if (d.stab < 10) return wordChoice(d, Math.random() < 0.5 ? 'spanish' : 'listen', pool);
  return d.es.length <= 16 ? typeW(d, pool) : wordChoice(d, 'spanish', pool);
}
function reviewPool() {
  const cards = Object.values(get().cards);
  return { W: cards.filter(c => c.t === 'w').map(c => [c.es, c.nl]), S: cards.filter(c => c.t !== 'w').map(c => [c.es, c.nl]) };
}
export function buildReview(items) {
  const P = reviewPool();
  return items.map(d => {
    const ex = reviewEx(d, P);
    if (ex.type === 'choice' && ex.options.length < 3) return d.kind === 'w' ? (d.es.length <= 16 ? typeW(d, P) : speakS(d)) : build(d, P, Math.random() < 0.5);
    return ex;
  }).filter(Boolean).slice(0, 20);
}

// Coach training: what's due, the words that keep slipping, and extra drills on the weakest skill.
export function buildTraining(focus, n = 14) {
  const P = reviewPool();
  const all = Object.entries(get().cards).map(([k, v]) => ({ k, es: v.es, nl: v.nl, kind: v.t, u: v.u, stab: v.c.s }));
  if (all.length < 4) return [];
  const W = all.filter(x => x.kind === 'w'), Sn = all.filter(x => x.kind === 's');
  const q = [], used = new Set();
  const add = (ex) => { if (!ex) return; const key = ex.type + (ex.mode || '') + ex.item?.k; if (used.has(key)) return; used.add(key); q.push(ex); };
  due(4).forEach(d => add(reviewEx(d, P)));
  hardest(4).forEach(d => add(reviewEx({ ...d, stab: 1 }, P)));
  const short = (a, max) => a.filter(x => x.es.length <= max);
  const drills = {
    listening: () => [...sample(Sn, 3).map(x => build(x, P, true)), ...sample(W, 3).map(x => wordChoice(x, 'listen', P))],
    speaking: () => [...sample(short(Sn, 40), 4).map(speakS), ...sample(W, 2).map(speakS)],
    writing: () => [...sample(short(W, 16), 3).map(x => typeW(x, P)), ...sample(Sn, 3).map(x => build(x, P))],
    vocab: () => sample(W, 6).map((x, i) => wordChoice(x, i % 2 ? 'meaning' : 'spanish', P)),
    grammar: () => sample(Sn, 6).map(x => build(x, P)),
  };
  (drills[focus] || drills.vocab)().forEach(add);
  if (q.length < n) sample(W, n - q.length).forEach(x => add(wordChoice(x, 'spanish', P)));
  return shuffle(q).slice(0, n).map(ex => ex.type === 'choice' && ex.options.length < 3 ? (ex.item.kind === 'w' && ex.item.es.length <= 16 ? typeW(ex.item, P) : speakS(ex.item)) : ex);
}
// Pre-teach for free-standing activities (free conversations): known cards serve as distractors.
export function buildPreteach(extra) {
  if (!extra?.length) return [];
  const W = uniq([...extra, ...reviewPool().W], w => w[0]);
  return preteach({ id: 'vrij', lessons: [{ words: W }] }, extra);
}
