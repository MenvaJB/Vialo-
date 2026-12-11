// Persistent state in localStorage: profile, progress, SRS cards, daily stats, settings.
import { dayKey, daysBetween } from './util.js';

const KEY = 'vialo.v9';
const DEFAULT = () => ({
  v: 9,
  profile: null,                 // { name, level, goal, startedAt }
  progress: {},                  // unitId -> { done: [lessonIndex...], opened: true }
  cards: {},                     // srs key -> compact FSRS card
  days: {},                      // 'YYYY-MM-DD' -> { xp, sec, lessons }
  streak: { count: 0, last: null, freezes: 1, best: 0, frozen: [] },
  best: {},                      // game -> best score
  skills: { vocab: [0, 0], grammar: [0, 0], listening: [0, 0], speaking: [0, 0], writing: [0, 0] },
  recent: {},                    // skill -> last 60 results as a '1'/'0' string (coach trends)
  pron: {},                      // sound id -> { r: '1010…', last: day }
  talk: {},                      // conversation id -> { best: 0-100, n: tries, last: day }
  settings: { theme: 'auto', sfx: true, rate: 0.95, stem: '', autoplay: true },
  xp: 0,
});

let state = load();
let timer = null;
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT();
    const s = JSON.parse(raw);
    const d = DEFAULT();
    return { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) }, streak: { ...d.streak, ...(s.streak || {}) }, skills: { ...d.skills, ...(s.skills || {}) } };
  } catch { return DEFAULT(); }
}
// Second copy in IndexedDB: if localStorage is ever cleared on its own, progress comes back from here.
const IDB = 'vialo-store';
function idb(mode, fn) {
  return new Promise((res) => {
    try {
      const r = indexedDB.open(IDB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { const db = r.result; const t = db.transaction('kv', mode); const q = fn(t.objectStore('kv')); t.oncomplete = () => { res(q?.result); db.close(); }; t.onerror = () => { res(null); db.close(); }; };
      r.onerror = () => res(null);
    } catch { res(null); }
  });
}
const mirror = () => idb('readwrite', st => st.put(JSON.stringify(state), KEY));
// On boot: ask the browser to keep our data, and restore from the mirror when localStorage came back empty.
export async function guard() {
  try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch {}
  let hasLocal = false; try { hasLocal = !!localStorage.getItem(KEY); } catch {}
  if (hasLocal) { mirror(); return false; }
  const raw = await idb('readonly', st => st.get(KEY));
  if (!raw) return false;
  try { const s = JSON.parse(raw); if (s?.v === 9 && s.profile) { state = { ...DEFAULT(), ...s, settings: { ...DEFAULT().settings, ...(s.settings || {}) } }; save(true); return true; } } catch {}
  return false;
}
export function save(now = false) {
  clearTimeout(timer);
  const w = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} mirror(); };
  if (now) w(); else timer = setTimeout(w, 250);
  listeners.forEach(f => f(state));
}
export const get = () => state;
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
export function reset() { state = DEFAULT(); save(true); }

export function today() {
  const k = dayKey();
  return state.days[k] || (state.days[k] = { xp: 0, sec: 0, lessons: 0 });
}

// Streak rules: a day counts once any session finishes. One missed day is bridged by a freeze;
// a freeze is earned every 7 streak days (max 2).
export function refreshStreak() {
  const s = state.streak, t = dayKey();
  if (!s.last) return s;
  const gap = daysBetween(s.last, t);
  if (gap <= 1) return s;
  const missed = gap - 1;
  if (missed <= s.freezes) {
    s.freezes -= missed;
    for (let i = 1; i <= missed; i++) { const d = new Date(new Date(s.last + 'T12:00').getTime() + i * 864e5); s.frozen.push(dayKey(d)); }
    s.last = dayKey(new Date(Date.now() - 864e5));
  } else { s.count = 0; s.last = null; }
  save();
  return s;
}

export function addSession({ xp = 0, sec = 0, lesson = false }) {
  const d = today();
  d.xp += xp; d.sec += sec; if (lesson) d.lessons++;
  state.xp += xp;
  const s = state.streak, t = dayKey();
  let grew = false;
  refreshStreak();
  if (s.last !== t) {
    s.count = (s.last && daysBetween(s.last, t) === 1) ? s.count + 1 : 1;
    s.last = t; grew = true;
    if (s.count % 7 === 0 && s.freezes < 2) s.freezes++;
    s.best = Math.max(s.best, s.count);
  }
  save();
  return { grew, streak: s.count };
}

export function markLesson(unitId, idx) {
  const p = state.progress[unitId] || (state.progress[unitId] = { done: [] });
  if (!p.done.includes(idx)) p.done.push(idx);
  save();
}
export const lessonsDone = (unitId) => (state.progress[unitId]?.done || []);
export function openUnit(unitId) { (state.progress[unitId] ||= { done: [] }).opened = true; save(); }

export function skill(name, ok) {
  const s = state.skills[name] || (state.skills[name] = [0, 0]); s[0] += ok ? 1 : 0; s[1]++;
  const r = (state.recent ||= {}); r[name] = ((r[name] || '') + (ok ? '1' : '0')).slice(-60);
  const d = today(); (d.sk ||= {})[name] = (d.sk[name] || 0) + 1;
}
// Pronunciation drills: per sound, the last 30 attempts.
export function pronResult(id, ok) {
  const p = ((state.pron ||= {})[id] ||= { r: '' });
  p.r = (p.r + (ok ? '1' : '0')).slice(-30); p.last = dayKey(); save();
}
// Free conversations: best score per scenario.
export function talkResult(id, score) {
  const t = ((state.talk ||= {})[id] ||= { best: 0, n: 0 });
  t.best = Math.max(t.best, score); t.n++; t.last = dayKey(); save();
}
// Which coach tasks were done today.
export function coachDone(task) { const d = today(); (d.coach ||= {})[task] = 1; save(); }

export function setSetting(k, v) { state.settings[k] = v; save(); }
export function setProfile(p) { state.profile = { ...(state.profile || {}), ...p }; save(true); }
export function setBest(game, score) { if (score > (state.best[game] || 0)) { state.best[game] = score; save(); return true; } return false; }

// Backup: a portable text code (base64 of JSON).
export function exportCode() {
  const json = JSON.stringify(state);
  return 'VIALO1:' + btoa(unescape(encodeURIComponent(json)));
}
export function importCode(code) {
  const raw = String(code).trim().replace(/^VIALO1:/, '');
  const s = JSON.parse(decodeURIComponent(escape(atob(raw))));
  if (!s || s.v !== 9) throw new Error('Onbekende code');
  state = { ...DEFAULT(), ...s };
  save(true);
}
