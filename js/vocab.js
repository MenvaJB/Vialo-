// The learner's vocabulary: which words are known, which a step still needs, and what a word means.
import { needs, stepTexts, entryTokens, variants, tokenize, lexKey } from './gate.js';
import { get } from './store.js';
import { C, loadLevel, steps, LVLS } from './content.js';

let lex = null;
export async function loadLex() {
  if (!lex) lex = await (await fetch('data/lex.json')).json();
  return lex;
}
export const lexReady = () => !!lex;
export const lexNow = () => lex;

// Every word the learner has met (cards), plus everything below the level they placed into.
export async function knownSet() {
  await loadLex();
  const K = new Set(), st = get();
  for (const c of Object.values(st.cards)) if (c.t === 'w') entryTokens(c.es).forEach(t => K.add(t));
  const lvl = LVLS.indexOf(st.profile?.level || 'A1');
  if (lvl > 0) for (const k in lex) if (lex[k][3] < lvl) entryTokens(k).forEach(t => K.add(t));
  // lessons marked done (e.g. from an older version) count as learned
  for (const [uid, p] of Object.entries(st.progress || {})) {
    if (!p.done?.length) continue;
    const plan = C().plan.find(x => x.id === uid);
    if (!plan) continue;
    const u = (await loadLevel(plan.lvl))[uid];
    if (!u) continue;
    const S = steps({ ...plan, ...u });
    p.done.forEach(i => { const s = S[i]; if (s?.kind === 'lesson') (s.l.words || []).forEach(w => entryTokens(w[0]).forEach(t => K.add(t))); });
  }
  return K;
}

const ownWords = (s) => s.kind === 'lesson' ? (s.l.words || []) : [];

// Words to teach before step k of a unit: everything the step shows that isn't known yet.
// Lessons with room also pre-teach the next steps' words, so stories and chats stay light.
export async function gateFor(unit, k, cap = 8) {
  const K = await knownSet();
  const S = steps(unit), s = S[k];
  ownWords(s).forEach(w => entryTokens(w[0]).forEach(t => K.add(t)));
  let n = needs(stepTexts(s), K, lex);
  const own = ownWords(s).length;
  for (let j = k + 1; j < S.length && own + n.length < cap; j++) {
    const tmp = new Set(K);
    n.forEach(e => entryTokens(e.es).forEach(t => tmp.add(t)));
    ownWords(S[j]).forEach(w => entryTokens(w[0]).forEach(t => tmp.add(t)));
    n = n.concat(needs(stepTexts(S[j]), tmp, lex).slice(0, cap - own - n.length));
  }
  const have = new Set(ownWords(s).map(w => lexKey(w[0])));
  return n.filter(e => !have.has(lexKey(e.es))).map(e => e.note ? [e.es, e.nl, e.note] : [e.es, e.nl]);
}

// Meaning of one word as it appears in a text (for tap-to-translate).
export function gloss(word) {
  if (!lex) return null;
  const t = tokenize(word)[0];
  if (!t) return null;
  const k = variants(t.key).find(v => lex[v]);
  return k ? { es: k, nl: lex[k][0], note: lex[k][1] } : null;
}
