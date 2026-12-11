// The coach: reads the learner's history and turns it into a profile, advice and today's plan.
import { get } from './store.js';
import { dayKey, daysBetween } from './util.js';
import { dueCount, hardest, known } from './srs.js';
import { C } from './content.js';

export const SKILLS = [
  ['vocab', 'Woordenschat', 'cards'],
  ['listening', 'Luisteren', 'ear'],
  ['speaking', 'Spreken', 'mic'],
  ['writing', 'Schrijven', 'keyboard'],
  ['grammar', 'Grammatica', 'book'],
];
export const SKILL_NAME = Object.fromEntries(SKILLS.map(s => [s[0], s[1].toLowerCase()]));

const rate = (str) => str.length ? [...str].filter(c => c === '1').length / str.length : null;

// Accuracy over the last 30 answers per skill, plus the trend against the 30 before.
export function skillStats() {
  const R = get().recent || {}, T = get().skills || {};
  return SKILLS.map(([id, name, ic]) => {
    const r = R[id] || '';
    const now = r.slice(-30), before = r.slice(-60, -30);
    const acc = rate(now), prev = before.length >= 10 ? rate(before) : null;
    return { id, name, ic, n: r.length, total: T[id]?.[1] || 0, acc, trend: acc != null && prev != null ? acc - prev : 0, last: lastDay(id) };
  });
}
function lastDay(skill) {
  const days = Object.keys(get().days || {}).sort().reverse();
  return days.find(d => get().days[d].sk?.[skill]) || null;
}

// The skill to train today: lowest accuracy (with enough data), else the one practised least recently.
export function focusSkill(stats = skillStats()) {
  const rated = stats.filter(s => s.n >= 8);
  if (rated.length) {
    const worst = rated.reduce((a, b) => (b.acc < a.acc ? b : a));
    if (worst.acc < 0.85) return worst.id;
  }
  const t = dayKey();
  const age = (s) => s.last ? daysBetween(s.last, t) : 99;
  return stats.reduce((a, b) => (age(b) > age(a) ? b : a)).id;
}

export function pronStats() {
  const P = get().pron || {};
  return (C().sounds || []).map(s => ({ id: s.id, t: s.t, title: s.title, n: (P[s.id]?.r || '').length, acc: rate(P[s.id]?.r || ''), last: P[s.id]?.last }));
}
export function focusSound(stats = pronStats()) {
  const tried = stats.filter(s => s.n >= 4);
  const untried = stats.filter(s => s.n < 4);
  if (untried.length) return untried[0].id;
  return tried.reduce((a, b) => (b.acc < a.acc ? b : a)).id;
}

const pct = (x) => Math.round(x * 100) + '%';

// Plain-language advice, most useful first.
export function advice() {
  const S = get(), out = [];
  const stats = skillStats(), t = dayKey();
  const due = dueCount();
  if (due >= 10) out.push({ ic: 'review', t: `${due} woorden en zinnen staan klaar om te herhalen. Herhaal ze vandaag, dan blijven ze hangen.` });
  const rated = stats.filter(s => s.n >= 8).sort((a, b) => a.acc - b.acc);
  if (rated[0] && rated[0].acc < 0.8) out.push({ ic: rated[0].ic, t: `${rated[0].name} is nu je zwakste punt: ${pct(rated[0].acc)} goed bij je laatste oefeningen. Je training van vandaag richt zich daarop.` });
  const up = stats.filter(s => s.trend >= 0.1);
  if (up.length) out.push({ ic: 'star', t: `${up[0].name} gaat vooruit: ${pct(up[0].acc)} goed, ${Math.round(up[0].trend * 100)} procentpunt beter dan daarvoor.` });
  const sp = stats.find(s => s.id === 'speaking');
  const spAge = sp.last ? daysBetween(sp.last, t) : null;
  if (spAge == null) out.push({ ic: 'mic', t: 'Je hebt nog niet hardop gesproken. Spreken leer je alleen door het te doen: begin met de uitspraaktraining.' });
  else if (spAge >= 3) out.push({ ic: 'mic', t: `Je hebt ${spAge} dagen niet hardop gesproken. Zeg vandaag minstens vijf zinnen hardop.` });
  const hard = hardest(3);
  if (hard.length) out.push({ ic: 'target', t: `Deze blijven lastig: ${hard.map(h => h.es).join(', ')}. Ze zitten in je training.` });
  const ps = pronStats().filter(s => s.n >= 4).sort((a, b) => a.acc - b.acc);
  if (ps[0] && ps[0].acc < 0.7) out.push({ ic: 'sound', t: `${ps[0].title} klinkt nog niet als in Spanje (${pct(ps[0].acc)} goed). Een paar minuten gerichte uitspraaktraining helpt.` });
  const week = Object.entries(S.days || {}).filter(([d]) => daysBetween(d, t) < 7);
  const min = Math.round(week.reduce((a, [, v]) => a + (v.sec || 0), 0) / 60);
  if (week.length && min > 0) out.push({ ic: 'flame', t: min >= 60 ? `Deze week al ${min} minuten geoefend. Zo bouw je echt iets op.` : `Deze week ${min} minuten geoefend. Elke dag 10 à 15 minuten werkt beter dan één keer lang.` });
  if (!out.length) out.push({ ic: 'sparkle', t: 'Doe een paar lessen; daarna zie ik waar je staat en stem ik je training daarop af.' });
  return out.slice(0, 5);
}

export function stats() {
  return { known: known(), due: dueCount(), streak: get().streak.count };
}
