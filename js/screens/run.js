// Exercise runner: progress, combo, feedback sheet, retries, results + celebration.
import { h, sleep, haptic } from '../util.js';
import { icon } from '../icons.js';
import { RENDER } from '../ex.js';
import { speak, speakBtn, sfx, stopSpeech, unlock, prefetchSpeech } from '../audio.js';
import { grade } from '../srs.js';
import { addSession, skill, get } from '../store.js';
import { confetti, sparkle, floatXP, banner, countUp } from '../fx.js';
import { pic, mnemo, esWord } from '../pics.js';
import { icon as ic } from '../icons.js';

const PRAISE = ['¡Muy bien!', '¡Genial!', '¡Perfecto!', '¡Eso es!', '¡Olé!', '¡Bravo!', '¡Exacto!', '¡Qué bien!'];
const SOFT = ['Bijna', 'Net niet', 'Nog even'];

// opts: { title, queue, onDone(result), onExit(), kind: 'lesson'|'review'|'game', tileEl? }
export function runSession(root, opts) {
  unlock();
  const queue = opts.queue.slice();
  const total = queue.length;
  const retried = new Set();
  const results = new Map();               // item key -> { item, ok, ms }
  let gain = 10, idx = 0, combo = 0, bestCombo = 0, xp = 0, right = 0, wrong = 0;
  const t0 = Date.now();

  const bar = h('b', { style: { width: '0%' } });
  const comboEl = h('div', { class: 'combo off' }, icon('flame'), h('span', null, '0'));
  const top = h('div', { class: 'run-top' },
    h('button', { class: 'icon-btn', 'aria-label': 'Stoppen', onclick: exit }, icon('close')),
    h('div', { class: 'prog' }, bar), comboEl);
  const stage = h('div', { class: 'stage' });
  const dock = h('div', { class: 'dock' });
  const scr = h('div', { class: 'screen enter' }, top, stage, dock);
  root.replaceChildren(scr);

  function exit() {
    stopSpeech();
    if (idx > 2 && !confirm('Stoppen? Je voortgang in deze les gaat verloren.')) return;
    opts.onExit();
  }

  function setCombo(n) {
    combo = n; bestCombo = Math.max(bestCombo, n);
    comboEl.lastChild.textContent = n;
    comboEl.classList.toggle('off', n < 2);
    if (n >= 2) { comboEl.classList.remove('pop'); void comboEl.offsetWidth; comboEl.classList.add('pop'); setTimeout(() => comboEl.classList.remove('pop'), 300); }
  }

  function show() {
    if (idx >= queue.length) return finish();
    const ex = queue[idx];
    const done = Math.min(idx, total);
    const w = Math.max(4, done / Math.max(total, queue.length) * 100) + '%';
    if (bar.style.width && bar.style.width !== w) { bar.classList.remove('grow'); void bar.offsetWidth; bar.classList.add('grow'); }
    bar.style.width = w;
    stage.replaceChildren(); dock.replaceChildren(); stage.scrollTop = 0; stage.dataset.type = ex.type + (ex.mode ? '-' + ex.mode : '') + (ex.listen ? '-listen' : '');
    stage.classList.remove('enter'); void stage.offsetWidth; stage.classList.add('enter');
    const started = Date.now();
    const api = {
      stage, dock, locked: false,
      button(label, fn, enabled = true) {
        const b = h('button', { class: 'btn block', disabled: !enabled, onclick: () => { sfx('tap'); fn(); } }, label);
        dock.prepend(b); return b;
      },
      quiet(label, fn) { dock.append(h('button', { class: 'btn quiet block', onclick: fn }, label)); },
      next(graded) { if (graded) { right++; addXP(10); } idx++; show(); },
      skip() { idx++; show(); },
      miss() { setCombo(0); },
      grade(item, ok) { record(item, ok, Date.now() - started); if (ok) setCombo(combo + 1); },
      answer(ok, info) {
        if (api.locked) return; api.locked = true;
        const ms = Date.now() - started;
        if (ex.item) record(ex.item, ok, ms);
        if (info.skill) skill(info.skill, ok);
        if (ok) { right++; setCombo(combo + 1); gain = 10 + (combo >= 3 ? 5 : 0); addXP(gain);
          if (combo === 3 || combo === 5 || combo === 10 || (combo > 10 && combo % 5 === 0)) setTimeout(() => banner(scr, combo + ' op rij!', combo >= 10 ? '¡Imparable!' : combo >= 5 ? '¡Estás en racha!' : '¡En racha!'), 250); sfx(combo >= 3 && combo % 3 === 0 ? 'combo' : 'ok'); haptic(); }
        else {
          wrong++; setCombo(0); sfx('bad'); haptic('heavy');
          if (!retried.has(idx) && !['chat', 'tip', 'talk', 'mirror'].includes(ex.type)) { retried.add(queue.length); queue.push(ex); }
        }
        feedback(ok, info, ex);
      },
    };
    const r = RENDER[ex.type];
    if (!r) { idx++; return show(); }
    r(ex, api);
    const nx = queue[idx + 1];
    prefetchSpeech(nx?.item?.es); prefetchSpeech(nx?.q && typeof nx.q === 'string' ? nx.q : null);
  }

  function record(item, ok, ms) {
    if (!item?.k) return;
    const r = results.get(item.k);
    if (!r) results.set(item.k, { item, ok, ms });
    else { r.ok = r.ok && ok; r.ms = Math.min(r.ms, ms); }
  }
  function addXP(n) { xp += n; }

  function feedback(ok, info, ex) {
    const sheet = h('div', { class: 'fb-sheet ' + (ok ? 'ok' : 'bad') });
    const title = info.chat ? (ok ? '¡Conversación perfecta!' : 'Gesprek gelukt') : ok ? PRAISE[Math.random() * PRAISE.length | 0] : SOFT[Math.random() * SOFT.length | 0];
    sheet.append(h('div', { class: 'head' }, h('div', { class: 'badge' }, icon(ok || info.chat ? 'check' : 'x')), h('h3', null, title)));
    if (info.es && (!ok || ex.type === 'build' || ex.type === 'fill' || info.why)) {
      sheet.append(h('div', { class: 'sol' }, pic(info.es) ? h('span', { class: 'sol-pic' }, pic(info.es)) : null, h('div', { class: 'es' }, esWord(info.es), info.nl ? h('span', { class: 'nl' }, info.nl) : null),
        speakBtn(h('button', { class: 'speak' }, icon('speaker')), info.es)));
      if (!ok && ex.type !== 'speak') setTimeout(() => speak(info.es), 300);
    }
    if (info.why) sheet.append(h('div', { class: 'why' }, info.why));
    // got a word wrong: hand over its memory hook
    if (!ok && info.es && mnemo(info.es)) sheet.append(h('div', { class: 'mnemo' }, icon('bulb'), h('span', null, mnemo(info.es))));
    if (!ok && !info.chat && ex.type !== 'mirror') sheet.append(h('div', { class: 'why' }, 'Komt zo nog een keer terug.'));
    sheet.append(h('button', { class: 'btn block ' + (ok || info.chat ? 'verde' : 'terra'), onclick: () => { sfx('tap'); sheet.remove(); idx++; show(); } }, 'Verder'));
    dock.replaceChildren();
    scr.append(sheet);
    if (ok && !info.chat) { const bd = sheet.querySelector('.badge'); sparkle(bd); floatXP(sheet.querySelector('.head'), gain); }
  }

  async function finish() {
    stopSpeech();
    const sec = Math.round((Date.now() - t0) / 1000);
    for (const { item, ok, ms } of results.values()) grade(item, ok, ms);
    const bonus = opts.kind === 'lesson' ? 20 : 10;
    xp += bonus;
    const acc = right + wrong ? Math.round(right / (right + wrong) * 100) : 100;
    const st = addSession({ xp, sec, lesson: opts.kind === 'lesson' });
    opts.onDone?.({ acc, xp, sec });

    const words = [...results.values()].filter(r => r.item.kind === 'w').map(r => r.item.es).slice(0, 8);
    const hero = opts.tile ? opts.tile() : h('div', { class: 'score-big' }, acc + '%');
    const nStars = acc >= 95 ? 3 : acc >= 75 ? 2 : 1;
    const stars = h('div', { class: 'stars' }, [0, 1, 2].map(i => h('span', { class: 'star' + (i < nStars ? ' on' : ''), style: { animationDelay: (0.35 + i * 0.22) + 's' } }, ic('star'))));
    const xpEl = h('b', null, '+' + xp), accEl = h('b', null, acc + '%');
    const res = h('div', { class: 'screen enter' },
      h('div', { class: 'result stagger' },
        hero,
        stars,
        h('h1', null, acc >= 90 ? '¡Fenomenal!' : acc >= 70 ? '¡Muy bien!' : '¡Sigue así!'),
        h('div', { class: 'stats3' },
          h('div', { class: 'stat' }, xpEl, h('span', null, 'XP')),
          h('div', { class: 'stat' }, accEl, h('span', null, 'Goed')),
          h('div', { class: 'stat' }, h('b', null, fmt(sec)), h('span', null, 'Tijd'))),
        words.length ? h('div', { class: 'learned' }, words.map(w => speakBtn(h('span', null, w), w))) : null),
      h('div', { class: 'dock' }, h('button', { class: 'btn block', onclick: () => st.grew ? streakScreen(st.streak) : opts.onExit() }, 'Verder')));
    root.replaceChildren(res);
    sfx('done'); haptic('heavy');
    countUp(xpEl, xp, { prefix: '+', delay: 300 }); countUp(accEl, acc, { suffix: '%', delay: 450 });
    confetti(root);
  }

  function streakScreen(n) {
    const s = h('div', { class: 'screen enter' },
      h('div', { class: 'result stagger' },
        h('div', { style: { color: 'var(--terra)', width: '140px', height: '140px', animation: 'okPop .8s var(--spring)' } }, icon('flame')),
        h('div', { class: 'score-big', style: { color: 'var(--terra)' } }, n),
        h('h1', { style: { fontSize: '34px' } }, n === 1 ? '¡Empezamos!' : n + ' dagen op rij'),
        h('p', { class: 'muted', style: { fontWeight: 600, maxWidth: '300px' } }, get().streak.freezes ? `${get().streak.freezes} rustdag${get().streak.freezes > 1 ? 'en' : ''} op zak` : 'Elke 7 dagen verdien je een rustdag')),
      h('div', { class: 'dock' }, h('button', { class: 'btn block terra', onclick: () => opts.onExit() }, '¡Hasta mañana!')));
    root.replaceChildren(s);
    sfx('streak');
  }

  show();
}
const fmt = (s) => s < 60 ? s + 's' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
