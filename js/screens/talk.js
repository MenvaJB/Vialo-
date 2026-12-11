// Vrij praten: open conversations. You answer in your own words (speaking or typing); the coach checks
// whether what matters is in it, the other person reacts to what you said, and you get told what to add.
import { h, sleep, haptic, shuffle } from '../util.js';
import { icon } from '../icons.js';
import { RENDER, tappable } from '../ex.js';
import { speak, speakBtn, sfx, canRecord, startRecording, stopSpeech, prefetchSpeech } from '../audio.js';
import { engine, setEngine, hasNative, listenNative, loadWhisper, onModelProgress, modelProgress, toPCM16k, transcribe, words, sim } from '../asr.js';
import { get, talkResult, coachDone } from '../store.js';
import { C } from '../content.js';
import { needs, entryTokens } from '../gate.js';
import { knownSet, loadLex } from '../vocab.js';
import { buildPreteach } from '../session.js';
import { runSession } from './run.js';
import { root } from '../app.js';

let TALK = null;
export async function loadTalk() { if (!TALK) TALK = await (await fetch('data/talk.json')).json(); return TALK; }
export const talkList = () => TALK || [];

// A conversation opens once the learner has reached the unit it builds on.
export function talkOpen(c, cur) { return C().plan.findIndex(p => p.id === c.after) <= cur; }

const close = (a, b) => a === b || (Math.min(a.length, b.length) > 2 && sim(a, b) >= 0.78);
export function checkTurn(line, heard) {
  const H = words(heard);
  const found = (alt) => { const A = words(alt); if (!A.length) return false;
    for (let i = 0; i + A.length <= H.length; i++) if (A.every((w, j) => close(H[i + j], w))) return true; return false; };
  const need = line.need.map(([label, any]) => ({ label, ok: any.some(found) }));
  const nice = (line.nice || []).map(([tip, any]) => ({ tip, ok: any.some(found) }));
  const react = (line.react || []).find(([any]) => any.some(found));
  const long = H.length >= Math.min(2, words(line.model).length);
  return { pass: long && need.every(n => n.ok), need, nice, short: !long, reply: react ? react[1] : line.ok, score: need.filter(n => n.ok).length };
}
const texts = (c) => [...c.lines.flatMap(l => [l.npc, l.model, l.ok, ...(l.react || []).map(r => r[1])]), c.end];

RENDER.talk = (ex, api) => {
  const c = ex.c;
  texts(c).forEach(prefetchSpeech);
  const showNl = ['A1', 'A2'].includes(c.lvl);
  const chat = h('div', { class: 'chat' }, h('div', { class: 'scene' }, c.scene));
  const task = h('div', { class: 'talk-task' });
  api.stage.append(h('div', { class: 'who' }, h('span', { class: 'who-av' }, c.who[0]), h('div', null, h('b', null, c.who), h('small', null, 'Vrij praten · ' + c.lvl))), chat, task);
  const scroll = () => api.stage.scrollTo({ top: api.stage.scrollHeight, behavior: 'smooth' });
  let i = 0, points = 0, tries = 0, busy = false, typing = !hasNative() && !canRecord();

  async function npc(text, nl) {
    const dots = h('div', { class: 'typing' }, h('i'), h('i'), h('i'));
    chat.append(dots); scroll(); await sleep(600); dots.remove();
    const nlEl = nl ? h('small', { class: showNl ? '' : 'reveal-blur', onclick: (e) => e.currentTarget.classList.add('shown') }, nl) : null;
    const b = h('div', { class: 'bub npc' }, speakBtn(h('button', { 'aria-label': 'Luister' }, icon('speaker')), text, { alt: true }), h('div', null, tappable(text), nlEl));
    chat.append(b); scroll();
    await speak(text, { alt: true });
  }

  async function turn() {
    if (i >= c.lines.length) return finish();
    const L = c.lines[i]; tries = 0;
    await npc(L.npc, L.nl);
    task.replaceChildren(h('div', { class: 'tt' }, icon('target'), h('span', null, L.task)));
    controls(L);
  }

  // Mic (or keyboard) to answer; a hint button reveals an example answer.
  function controls(L) {
    const mic = h('button', { class: 'rec', 'aria-label': 'Spreek je antwoord in' }, icon('mic'));
    const status = h('div', { class: 'rec-status' }, typing ? '' : 'Tik en zeg het in je eigen woorden.');
    const input = h('input', { class: 'typebox es', placeholder: 'Typ je antwoord…', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterkeyhint: 'send' });
    const send = h('button', { class: 'btn', onclick: () => input.value.trim() && judge(L, [input.value.trim()]) }, icon('arrow'));
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && input.value.trim()) send.click(); });
    const hint = h('button', { class: 'hint-btn', onclick: () => { hint.replaceWith(h('div', { class: 'talk-model' }, speakBtn(h('button', { class: 'speak sm' }, icon('speaker')), L.model), h('span', { class: 'es' }, L.model))); speak(L.model); tries = Math.max(tries, 1); } }, icon('eye'), 'Voorbeeld');
    const swap = h('button', { class: 'chip', onclick: () => { typing = !typing; controls(L); } }, icon(typing ? 'mic' : 'keyboard'), typing ? 'Spreken' : 'Typen');
    api.dock.replaceChildren(h('div', { class: 'talk-dock' },
      typing ? h('div', { class: 'row', style: { gap: '8px' } }, input, send) : h('div', { class: 'rec-area' }, mic, status),
      h('div', { class: 'row', style: { justifyContent: 'space-between' } }, hint, (hasNative() || canRecord()) ? swap : null)));
    if (typing) setTimeout(() => input.focus(), 200);
    mic.addEventListener('click', () => listen(L, mic, status));
  }

  let stopFn = null;
  async function listen(L, mic, status) {
    if (stopFn) { haptic(); return stopFn(); }
    if (busy) return; busy = true; stopSpeech(); haptic();
    mic.classList.add('on'); mic.replaceChildren(icon('stop')); status.textContent = 'Ik luister…';
    try {
      if (engine() === 'native' && hasNative()) {
        const ses = listenNative({ onInterim: (t) => { status.textContent = t; } });
        stopFn = () => ses.stop();
        const list = await ses.done; stopFn = null; busy = false;
        return judge(L, list);
      }
      loadWhisper().catch(() => {});
      let loud = false, quiet = 0; const t0 = Date.now();
      const stopRec = await startRecording((lv) => {
        const now = Date.now();
        if (lv > 0.14) { loud = true; quiet = 0; } else if (loud && lv < 0.05) { quiet ||= now; if (now - quiet > 1400) fin(); }
        if (now - t0 > 15000) fin();
      });
      let done = false;
      async function fin() {
        if (done) return; done = true; stopFn = null;
        const url = await stopRec();
        mic.classList.remove('on'); mic.classList.add('wait'); mic.replaceChildren(h('span', { class: 'spin' }));
        const off = onModelProgress(p => { status.textContent = p < 1 ? `Spraakherkenning laden… ${Math.round(p * 100)}%` : 'Even luisteren…'; });
        try { const text = await transcribe(await toPCM16k(await (await fetch(url)).blob())); off(); busy = false; judge(L, text ? [text] : []); }
        catch { off(); busy = false; typing = true; controls(L); }
      }
      stopFn = fin;
    } catch (e) {
      stopFn = null; busy = false;
      if (e?.code && canRecord()) { setEngine('whisper'); }
      else { typing = true; }
      controls(L);
    }
  }

  async function judge(L, heardList) {
    if (!heardList.length) { controls(L); api.dock.querySelector('.rec-status') && (api.dock.querySelector('.rec-status').textContent = 'Ik hoorde niets. Probeer het nog eens.'); return; }
    // the recogniser may offer several readings: take the one that fits best
    const r = heardList.map(t => ({ t, v: checkTurn(L, t) })).sort((a, b) => (b.v.pass - a.v.pass) || (b.v.score - a.v.score))[0];
    chat.append(h('div', { class: 'bub me' }, r.t)); scroll();
    tries++;
    const fb = h('div', { class: 'talk-fb ' + (r.v.pass ? 'ok' : 'bad') },
      r.v.need.map(n => h('div', { class: 'ck ' + (n.ok ? 'ok' : '') }, icon(n.ok ? 'check' : 'x'), n.label)),
      r.v.short && !r.v.pass ? h('div', { class: 'ck' }, icon('x'), 'Zeg een hele zin') : null,
      r.v.pass ? r.v.nice.filter(n => !n.ok).map(n => h('div', { class: 'tipline' }, icon('bulb'), n.tip)) : null);
    chat.append(fb); scroll();
    if (r.v.pass) {
      sfx('ok'); haptic(); points += tries === 1 ? 1 : 0.6;
      api.dock.replaceChildren(); task.replaceChildren();
      await sleep(500); await npc(r.v.reply);
      i++; await sleep(300); turn();
      return;
    }
    sfx('bad'); haptic('heavy'); api.miss();
    if (tries >= 2) {
      // show how a Spaniard would say it; one more go, or move on
      chat.append(h('div', { class: 'bub fb' }, h('b', null, 'Zo kun je het zeggen: '), h('span', { class: 'es' }, L.model))); scroll();
      speak(L.model);
      if (tries >= 3) { api.dock.replaceChildren(); task.replaceChildren(); await sleep(900); await npc(L.ok); i++; turn(); return; }
    }
    controls(L);
  }

  async function finish() {
    task.replaceChildren(); api.dock.replaceChildren();
    await npc(c.end);
    const score = Math.round(points / c.lines.length * 100);
    talkResult(c.id, score); coachDone('talk');
    await sleep(700);
    api.answer(score >= 60, { es: '', nl: '', skill: 'speaking', chat: true, why: `Je score: ${score}%` });
  }
  turn();
};

export async function startTalk(id, onExit) {
  await loadTalk(); const lex = await loadLex();
  const c = TALK.find(x => x.id === id);
  const K = await knownSet();
  const extra = needs(texts(c), K, lex).map(e => e.note ? [e.es, e.nl, e.note] : [e.es, e.nl]);
  runSession(root, { kind: 'game', queue: [...buildPreteach(extra), { type: 'talk', c }], onExit });
}
