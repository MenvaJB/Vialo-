// Loads curriculum data (core + one file per level) and shapes units into playable lesson lists.
let core = null;
const levels = {};

export async function loadCore() {
  if (!core) core = await (await fetch('data/core.json')).json();
  return core;
}
export const C = () => core;

export async function loadLevel(lvl) {
  const k = lvl.toLowerCase();
  if (!levels[k]) levels[k] = Promise.all([
    fetch(`data/${k}.json`).then(r => r.json()),
    fetch(`data/x-${k}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({})),   // speaking lessons, story, extra dialogue
  ]).then(([d, x]) => { for (const id in x) if (d[id]) d[id].x = x[id]; return d; });
  return levels[k];
}
export async function getUnit(id) {
  const plan = core.plan.find(p => p.id === id);
  const data = (await loadLevel(plan.lvl))[id];
  return { ...plan, ...data, index: core.plan.indexOf(plan) };
}

// Playable steps of a unit: content lessons with the two conversations woven in.
export function steps(unit) {
  const out = unit.lessons.map((l, i) => ({ kind: 'lesson', li: i, title: l.title, l }));
  const [d1, d2] = unit.dlg || [];
  if (d1) out.splice(Math.min(4, out.length), 0, { kind: 'dlg', title: d1.title, d: d1 });
  if (d2) out.push({ kind: 'dlg', title: d2.title, d: d2 });
  // Extra practice is appended, so stored step indices of the core lessons stay valid.
  const x = unit.x;
  if (x) {
    out.push({ kind: 'story', title: x.story.title, st: x.story });
    if (x.speak[0]) out.push({ kind: 'speak', title: x.speak[0].title, sp: x.speak[0] });
    out.push({ kind: 'dlg', title: x.dlg.title, d: x.dlg });
    if (x.speak[1]) out.push({ kind: 'speak', title: x.speak[1].title, sp: x.speak[1] });
  }
  return out;
}
export const stepCount = (unitId) => {
  const p = core.plan.find(x => x.id === unitId);
  return p ? p.n : 0;
};

// Count steps per unit once a level is loaded, so the mosaic can show fill fractions.
export async function primeCounts(lvl) {
  const data = await loadLevel(lvl);
  for (const p of core.plan) if (p.lvl === lvl && data[p.id]) {
    const d = data[p.id];
    p.nb = d.lessons.length + (d.dlg || []).length;
    p.n = p.nb + (d.x ? d.x.speak.length + 2 : 0);
  }
}
export const LVLS = ['A1', 'A2', 'B1', 'B2', 'C1'];
