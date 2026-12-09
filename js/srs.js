// Spaced repetition with FSRS. Each word/sentence has its own card; grades come from correctness + speed.
import { fsrs, createEmptyCard, Rating, generatorParameters } from './vendor/fsrs.mjs';
import { get, save } from './store.js';

const F = fsrs(generatorParameters({ request_retention: 0.9, enable_fuzz: true, maximum_interval: 365 }));

const pack = (c) => ({ d: +c.due, s: +c.stability.toFixed(4), df: +c.difficulty.toFixed(4), e: c.elapsed_days, sd: c.scheduled_days,
  r: c.reps, l: c.lapses, st: c.state, ls: c.learning_steps || 0, lr: c.last_review ? +c.last_review : 0 });
const unpack = (p) => ({ due: new Date(p.d), stability: p.s, difficulty: p.df, elapsed_days: p.e, scheduled_days: p.sd,
  reps: p.r, lapses: p.l, state: p.st, learning_steps: p.ls, last_review: p.lr ? new Date(p.lr) : undefined });

// item: { k: key, es, nl, kind: 'w'|'s', u: unitId }
export function grade(item, ok, ms = 4000) {
  const cards = get().cards;
  const cur = cards[item.k];
  const card = cur ? unpack(cur.c) : createEmptyCard(new Date());
  const r = !ok ? Rating.Again : ms < 2500 ? Rating.Easy : ms > 9000 ? Rating.Hard : Rating.Good;
  const next = F.next(card, new Date(), r).card;
  cards[item.k] = { c: pack(next), es: item.es, nl: item.nl, t: item.kind, u: item.u };
  save();
}

export function due(limit = 20) {
  const now = Date.now();
  return Object.entries(get().cards)
    .filter(([, v]) => v.c.d <= now)
    .sort((a, b) => a[1].c.d - b[1].c.d)
    .slice(0, limit)
    .map(([k, v]) => ({ k, es: v.es, nl: v.nl, kind: v.t, u: v.u, stab: v.c.s, reps: v.c.r }));
}
export const dueCount = () => { const now = Date.now(); return Object.values(get().cards).filter(v => v.c.d <= now).length; };

// Buckets for the review screen: new (<1d), learning (<7d), solid (<30d), mastered (30d+ stability).
export function buckets() {
  const b = [0, 0, 0, 0];
  for (const v of Object.values(get().cards)) { const s = v.c.s; b[s < 1 ? 0 : s < 7 ? 1 : s < 30 ? 2 : 3]++; }
  return b;
}
export const known = () => Object.values(get().cards).filter(v => v.t === 'w' && v.c.s >= 3).length;
export const total = () => Object.keys(get().cards).length;
export const hardest = (n = 12) => Object.entries(get().cards).filter(([, v]) => v.c.l > 0).sort((a, b) => b[1].c.l - a[1].c.l || a[1].c.s - b[1].c.s).slice(0, n)
  .map(([k, v]) => ({ k, es: v.es, nl: v.nl, kind: v.t, u: v.u, lapses: v.c.l }));
