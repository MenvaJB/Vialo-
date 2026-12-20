// Vialo — app shell: theme, navigation, tab bar, boot.
import { h } from './util.js';
import { icon } from './icons.js';
import { loadCore, C } from './content.js';
import { loadLex } from './vocab.js';
import { loadPics } from './pics.js';
import { get, save, onChange, refreshStreak, guard } from './store.js';
import { dueCount } from './srs.js';
import { sfx, unlock } from './audio.js';
import { homeScreen } from './screens/home.js';
import { gamesScreen } from './screens/games.js';
import { reviewScreen } from './screens/review.js';
import { meScreen } from './screens/me.js';
import { coachScreen } from './screens/coach.js';
import { lifeScreen, loadLife, unread } from './screens/life.js';
import { stopAmbient } from './ambient.js';
import { onboarding } from './screens/onboarding.js';

export const root = document.getElementById('app');
export const VERSION = '2.35';   // keep in step with V in sw.js
const bootAt = Date.now();

export function applyTheme() {
  const t = get().settings.theme;
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelectorAll('meta[name=theme-color]').forEach(m => m.setAttribute('content', dark ? '#0D1326' : '#F7F3EA'));
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

const TABS = [
  ['vida', 'Mi vida', 'home', lifeScreen],
  ['home', 'Leren', 'mosaic', homeScreen],
  ['coach', 'Coach', 'coach', coachScreen],
  ['games', 'Spelen', 'games', gamesScreen],
  ['review', 'Herhalen', 'review', reviewScreen],
  ['me', 'Ik', 'me', meScreen],
];
let currentTab = 'vida';

// Render a tab screen with the floating tab bar.
export function tab(name = currentTab) {
  currentTab = name;
  if (name !== 'vida') stopAmbient();
  const T = TABS.find(t => t[0] === name);
  const scr = T[3]();
  scr.classList.add('with-tabs');
  const n = dueCount();
  const bar = h('nav', { class: 'tabbar' }, TABS.map(([id, label, ic]) =>
    h('button', { class: 'tab' + (id === name ? ' on' : '') + (id === 'vida' ? ' vida-tab' : ''), 'aria-label': label, onclick: () => { if (id !== currentTab) { sfx('tap'); tab(id); } } },
      icon(ic), label, id === 'review' && n ? h('span', { class: 'badge' }, n > 99 ? '99+' : n) : id === 'vida' && unread() ? h('span', { class: 'badge dot' }, unread()) : null)));
  root.replaceChildren(scr, bar);
}

// Full-screen flows (lessons, games) hand back here when done.
export const home = () => tab('home');

// Units finished before the extra speaking/story steps existed stay "finished" for progression.
function markLegacy() {
  const S = get();
  if (S.xmig) return;
  for (const p of C().plan) {
    const pr = S.progress[p.id];
    if (pr && pr.done.filter(k => k < p.nb).length >= p.nb) pr.legacy = true;
  }
  S.xmig = 1; save();
}

async function boot() {
  applyTheme();
  try { await loadCore(); }
  catch { root.replaceChildren(h('div', { class: 'empty', style: { paddingTop: '40vh' } }, 'Kon de lessen niet laden. Check je verbinding en probeer opnieuw.')); }
  await guard();
  loadLex().catch(() => {});   // word meanings for the word gate and tap-to-translate
  loadPics().catch(() => {});  // pictures and memory hooks
  loadLife().then(() => {   // show the unread-messages badge once the messages are known
    const t = document.querySelector('.tab[aria-label="Mi vida"]'), n = unread();
    if (t && n && !t.querySelector('.badge')) t.append(h('span', { class: 'badge' }, n));
  }).catch(() => {});  // Mi vida: the Spanish day, your flat, messages, fiestas
  refreshStreak();
  markLegacy();
  document.addEventListener('pointerdown', unlock, { once: true, capture: true });
  if (!get().profile) onboarding(() => tab('vida'));
  else tab('vida');
  setTimeout(() => document.getElementById('splash')?.classList.add('gone'), 60);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // A new version that arrives right at startup is used at once: reload before the learner starts.
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded || Date.now() - bootAt > 20000 || document.querySelector('.run-top')) return;
      reloaded = true; location.reload();
    });
    navigator.serviceWorker.register('sw.js').then(r => r.update?.()).catch(() => {});
  }
}
onChange(() => {});
boot();
