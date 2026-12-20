// Exercise renderers. Each gets (ex, api) and draws into api.stage / api.dock.
// api.answer(ok, info) → feedback sheet; api.next() → move on ungraded; api.grade(item, ok) → silent SRS grade.
import { h, shuffle, norm, sleep, haptic } from './util.js';
import { icon } from './icons.js';
import { speak, speakBtn, sfx, canRecord, startRecording, playUrl, stopSpeech, prefetchSpeech } from './audio.js';
import { get, pronResult } from './store.js';
import { gloss } from './vocab.js';
import { picEl, gender, esWord, helpPic } from './pics.js';
import { engine, setEngine, hasNative, listenNative, loadWhisper, onModelProgress, modelProgress, toPCM16k, transcribe, judge, markup } from './asr.js';

const spk = (text, cls = '', opts) => speakBtn(h('button', { class: 'speak ' + cls, 'aria-label': 'Luister' }, icon(opts?.slow ? 'snail' : 'speaker')), text, opts);
const prompt = (hint, main) => h('div', { class: 'prompt' }, h('span', { class: 'hint' }, hint), main);
// A word that is still being learned gets its drawing big and centred above the question.
const picHead = (es, ...parts) => { const p = helpPic(es, 'hpic'); return p ? [h('div', { class: 'pichead' }, p, ...parts)] : parts; };
const auto = (text, opts) => { if (get().settings.autoplay) setTimeout(() => speak(text, opts), 260); };

// Spanish text where every word can be tapped for its meaning (stories and chats).
let popEl = null;
function showGloss(el, g) {
  popEl?.remove();
  const r = el.getBoundingClientRect();
  popEl = h('div', { class: 'gloss-pop' }, helpPic(g.es, 'gpic'), h('b', null, g.es), h('span', null, g.nl), g.note ? h('small', null, g.note) : null);
  document.getElementById('app').append(popEl);
  const w = popEl.offsetWidth, x = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2));
  popEl.style.left = x + 'px';
  popEl.style.top = Math.max(12, r.top - popEl.offsetHeight - 8) + 'px';
  const p = popEl; setTimeout(() => { p.classList.add('out'); setTimeout(() => p.remove(), 250); }, 2600);
}
export function tappable(text) {
  let start = true;
  return h('span', null, String(text).split(/(\s+)/).map(part => {
    if (!part.trim()) return part;
    const atStart = start || /^[¿¡«"“—]/.test(part);
    start = /[.!?…:]["»”)]*$/.test(part);
    if (!atStart && /^[A-ZÁÉÍÓÚÑ]/.test(part.replace(/^[¿¡«"“(—]+/, ''))) return part;   // a name
    const g = gloss(part);
    if (!g) return part;
    return h('span', { class: 'w-tap', onclick: (e) => { e.stopPropagation(); sfx('tap'); speak(g.es); showGloss(e.currentTarget, g); } }, part);
  }));
}

export const RENDER = {
  tip(ex, api) {
    const t = ex.tip;
    const body = h('p', { style: { display: ex.quiet ? '' : 'none' } }, t.body);
    const more = h('button', { class: 'more', onclick: () => { body.style.display = ''; more.remove(); sfx('flip'); } }, 'Uitleg', icon('next'));
    api.stage.append(h('div', { class: 'stagger', style: { padding: '8px 0 20px' } },
      h('div', { class: 'tipcard' }, h('div', { class: 'ico' }, icon(ex.quiet ? 'sparkle' : 'bulb')), h('h3', null, t.title), body, t.body && !ex.quiet ? more : null),
      h('div', { class: 'ex-list' }, (t.ex || []).map(([es, nl]) => speakBtn(h('button', { class: 'ex' }, icon('speaker'),
        h('div', null, h('div', { class: 'es' }, es), h('div', { class: 'nl tr' }, nl))), es)))));
    api.button('Begrepen', () => api.next());
  },

  intro(ex, api) {
    const it = ex.item, p = picEl(it.es), g = gender(it.es);
    api.stage.append(h('div', { class: 'wordcard' },
      h('span', { class: 'new' }, icon('sparkle'), 'Nieuw'),
      p ? h('div', { class: 'wpic' }, p) : null,
      h('div', { class: 'es' }, esWord(it.es)),
      g ? h('div', { class: 'gtag g-' + g }, g === 'm' ? 'mannelijk' : 'vrouwelijk') : null,
      h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } }, spk(it.es, 'big'), spk(it.es, 'slow', { slow: true })),
      h('div', { class: 'nl' }, it.nl),
      it.note ? h('div', { class: 'note' }, it.note) : null,
      h('div', { class: 'sayit' }, icon('mic'), 'Zeg het hardop na')));
    auto(it.es);
    api.button('Verder', () => api.next());
  },

  // Hear a word, pick its picture: links sound straight to meaning, no Dutch in between.
  picture(ex, api) {
    const it = ex.item;
    api.stage.append(prompt('Welk plaatje hoor je?', null),
      h('div', { style: { display: 'flex', gap: '14px', justifyContent: 'center', alignItems: 'center', margin: '0 0 24px' } }, spk(it.es, 'big'), spk(it.es, 'slow', { slow: true })));
    const grid = h('div', { class: 'picgrid' }, ex.options.map(o => h('button', { class: 'pictile', onclick: (e) => choose(e.currentTarget, o) }, h('span', { class: 'pe' }, picEl(o.es)), h('small', { class: 'pn' }, o.nl))));
    api.stage.append(grid);
    auto(it.es);
    api.quiet('Kan nu niet luisteren', () => api.skip());
    function choose(btn, o) {
      if (api.locked) return;
      const ok = o.es === it.es;
      grid.classList.add('shown');
      [...grid.children].forEach((b, i) => b.classList.add(ex.options[i].es === it.es ? 'ok' : b === btn ? 'bad' : 'dim'));
      api.answer(ok, { es: it.es, nl: it.nl, skill: 'listening' });
    }
  },

  // See a picture, pick the Spanish word.
  picword(ex, api) {
    const it = ex.item;
    api.stage.append(prompt('Hoe zeg je dit in het Spaans?', null), h('div', { class: 'bigpic' }, picEl(it.es)), h('div', { class: 'piccap' }, it.nl));
    const opts = h('div', { class: 'opts' + (ex.options.every(o => o.es.length < 16) ? ' grid2' : '') }, ex.options.map(o => h('button', { class: 'opt es-opt', onclick: (e) => {
      if (api.locked) return;
      const ok = o.es === it.es; speak(o.es);
      [...opts.children].forEach((b, i) => b.classList.add(ex.options[i].es === it.es ? 'ok' : b === e.currentTarget ? 'bad' : 'dim'));
      api.answer(ok, { es: it.es, nl: it.nl, skill: 'vocab' });
    } }, esWord(o.es))));
    api.stage.append(opts);
  },

  choice(ex, api) {
    const it = ex.item, m = ex.mode;
    let listenOnly = m === 'listen';
    const head = {
      meaning: () => picHead(it.es, prompt('Wat betekent', h('span', { class: 'es', style: { fontSize: '40px' } }, it.es)), h('div', { class: 'ph-spk', style: { margin: '-6px 0 22px' } }, spk(it.es))),
      sentence: () => [prompt('Wat betekent dit?', null), h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', margin: '0 0 22px' } }, spk(it.es), h('div', { class: 'es', style: { fontSize: '26px', fontWeight: 600, lineHeight: 1.2 } }, it.es))],
      spanish: () => picHead(it.es, prompt('Hoe zeg je', it.nl)),
      listen: () => [prompt('Wat hoor je?', null), h('div', { style: { display: 'flex', gap: '14px', justifyContent: 'center', alignItems: 'center', margin: '6px 0 28px' } }, spk(it.es, 'big'), spk(it.es, 'slow', { slow: true }))],
    }[m]();
    const esOpts = m === 'spanish' || m === 'listen';
    const options = m === 'listen' ? shuffle(ex.options.map(o => o)) : ex.options;
    // In listen mode the options are the Dutch meanings; the learner must understand the audio.
    const opts = h('div', { class: 'opts' + (options.every(o => o.length < 16) && options.length === 4 ? ' grid2' : '') },
      options.map((o, i) => h('button', { class: 'opt' + (esOpts && m === 'spanish' ? ' es-opt' : ''), onclick: (e) => choose(e.currentTarget, o) },
        options.length === 4 && !options.every(x => x.length < 16) ? h('span', { class: 'k' }, i + 1) : null,
        m === 'spanish' ? esWord(o) : o)));
    api.stage.append(...head, opts);
    if (m === 'meaning' || m === 'listen' || m === 'sentence') auto(it.es);
    if (listenOnly) api.quiet('Kan nu niet luisteren', () => { api.skip(); });
    function choose(btn, o) {
      if (api.locked) return;
      const ok = norm(o, true) === norm(ex.answer, true);
      if (m === 'spanish') speak(o);
      [...opts.children].forEach((b, i) => { if (b === btn) b.classList.add(ok ? 'ok' : 'bad'); else if (norm(options[i], true) === norm(ex.answer, true)) { if (!ok) b.classList.add('ok'); } else b.classList.add('dim'); });
      api.answer(ok, { es: it.es, nl: it.nl, skill: m === 'listen' ? 'listening' : 'vocab', pic: m === 'listen' });
    }
  },

  build(ex, api) {
    const it = ex.item;
    const head = ex.listen
      ? [prompt('Schrijf wat je hoort', null), h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '6px' } }, spk(it.es), spk(it.es, 'slow', { slow: true }))]
      : [prompt('Vertaal', it.nl)];
    const answer = h('div', { class: 'answer' });
    const bank = h('div', { class: 'bank' });
    const picked = [];
    ex.bank.forEach((w) => {
      const t = h('button', { class: 'wt', onclick: () => { if (api.locked) return; sfx('tap'); haptic(); t.classList.add('used');
        const a = h('button', { class: 'wt', onclick: () => { if (api.locked) return; sfx('tap'); a.remove(); t.classList.remove('used'); picked.splice(picked.indexOf(w2), 1); upd(); } }, w);
        const w2 = { w, a }; picked.push(w2); answer.append(a); upd(); } }, w);
      bank.append(t);
    });
    api.stage.append(...head, answer, bank);
    if (ex.listen) auto(it.es);
    const btn = api.button('Controleer', () => {
      const got = norm(picked.map(p => p.w).join(' '));
      const targets = [it.es, ...(it.alt?.es || [])].map(x => norm(x));
      const ok = targets.includes(got);
      answer.classList.add(ok ? 'ok' : 'bad');
      api.answer(ok, { es: it.es, nl: it.nl, skill: ex.listen ? 'listening' : 'writing' });
    }, false);
    function upd() { btn.disabled = !picked.length; }
    if (ex.listen) api.quiet('Kan nu niet luisteren', () => api.skip());
  },

  fill(ex, api) {
    const [a, b] = ex.text.split('___');
    const gap = h('span', { class: 'gap' }, ' ');
    api.stage.append(prompt('Vul aan', null), h('div', { class: 'cloze es' }, a, gap, b), h('div', { class: 'sub' }, ex.item.nl), ex.hint ? h('div', { class: 'cue' }, icon('bulb'), ex.hint) : '',
      h('div', { class: 'opts grid2' }, ex.options.map(o => h('button', { class: 'opt es-opt', onclick: (e) => {
        if (api.locked) return;
        const ok = o === ex.answer;
        gap.textContent = ok ? o : o; gap.classList.add(ok ? 'ok' : 'bad');
        e.currentTarget.classList.add(ok ? 'ok' : 'bad');
        speak(ex.item.es);
        api.answer(ok, { es: ex.item.es, nl: ex.item.nl, skill: 'grammar' });
      } }, o))));
  },

  match(ex, api) {
    const items = ex.items;
    const L = shuffle(items);
    let R = shuffle(items);
    for (let t = 0; t < 8 && items.length > 1 && R.some((x, i) => x === L[i]); t++) R = shuffle(items);
    let sel = null, left = items.length, misses = new Set();
    const mk = (it, side) => h('button', { class: 'mt' + (side === 'es' ? ' es-t' : ''), onclick: (e) => tap(e.currentTarget, it, side) }, side === 'es' ? esWord(it.es) : h('span', { class: 'mt-in' }, helpPic(it.es, 'tpic'), it.nl));
    const colA = h('div', { class: 'col' }, L.map(it => mk(it, 'es')));
    const colB = h('div', { class: 'col' }, R.map(it => mk(it, 'nl')));
    api.stage.append(prompt('Maak paren', null), h('div', { class: 'match' }, colA, colB));
    function tap(btn, it, side) {
      if (side === 'es') speak(it.es);
      if (!sel || sel.side === side) { if (sel) sel.btn.classList.remove('sel'); sel = { btn, it, side }; btn.classList.add('sel'); sfx('tap'); return; }
      if (sel.it === it) {
        btn.classList.add('ok'); sel.btn.classList.remove('sel'); sel.btn.classList.add('ok'); sfx('match'); haptic();
        api.grade(it, !misses.has(it.k)); sel = null; left--;
        if (!left) setTimeout(() => api.next(true), 650);
      } else {
        misses.add(it.k); misses.add(sel.it.k);
        [btn, sel.btn].forEach(b => { b.classList.remove('sel'); b.classList.add('bad'); setTimeout(() => b.classList.remove('bad'), 420); });
        sfx('bad'); api.miss(); sel = null;
      }
    }
  },

  type(ex, api) {
    const it = ex.item;
    const box = h('input', { class: 'typebox es', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: false, placeholder: 'In het Spaans…', enterkeyhint: 'done' });
    const acc = h('div', { class: 'accents' }, ['á', 'é', 'í', 'ó', 'ú', 'ñ', '¿', '¡'].map(c => h('button', { onpointerdown: (e) => { e.preventDefault(); insert(c); } }, c)));
    function insert(c) { const s = box.selectionStart ?? box.value.length; box.value = box.value.slice(0, s) + c + box.value.slice(box.selectionEnd ?? s); box.setSelectionRange(s + 1, s + 1); upd(); }
    api.stage.append(...picHead(it.es, prompt('Typ in het Spaans', it.nl)), box, acc);
    box.addEventListener('input', upd);
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && box.value.trim()) btn.click(); });
    setTimeout(() => box.focus(), 350);
    const btn = api.button('Controleer', () => {
      // "lo / la" → either form counts; "(España)" notes are ignored.
      const base = it.es.replace(/\(.*?\)/g, '').trim();
      const forms = [base, ...base.split('/').map(s => s.trim()), ...(ex.alts || [])].filter(Boolean);
      const exact = forms.some(f => norm(box.value) === norm(f)), loose = forms.some(f => norm(box.value, true) === norm(f, true));
      box.classList.add(loose ? 'ok' : 'bad'); box.blur();
      const other = loose && norm(box.value, true) !== norm(base, true) ? (ex.alts || []).find(a => norm(box.value, true) === norm(a, true)) : null;
      api.answer(loose, { es: it.es, nl: it.nl, skill: 'writing', why: other ? `Ook goed! Hier zochten we ${it.es}.` : loose && !exact ? 'Let op de accenten: ' + it.es : '' });
    }, false);
    function upd() { btn.disabled = !box.value.trim(); }
  },

  speak(ex, api) {
    const it = ex.item;
    const answer = (ok, i) => { if (ex.pron) pronResult(ex.pron, ok); api.answer(ok, i); };
    const forms = [...new Set([it.es, ...[].concat(Array.isArray(it.alt) ? it.alt : it.alt?.es || []), ...it.es.split('/').map(x => x.trim())].filter(x => typeof x === 'string' && x))];
    const recBtn = h('button', { class: 'rec', 'aria-label': 'Spreek in' }, icon('mic'));
    const wave = h('div', { class: 'wave' }, Array.from({ length: 16 }, () => h('i')));
    const status = h('div', { class: 'rec-status' });
    const heardEl = h('div', { class: 'heard' });
    const area = h('div', { class: 'rec-area' }, recBtn, wave, status);
    const sent = h('div', { class: 'es saywords' });
    const paint = (form, hit, live) => sent.replaceChildren(...markup(form, hit).map(w => h('span', { class: w.ok == null ? '' : w.ok ? 'hit' : live ? '' : 'miss' }, w.text)));
    paint(forms[0], []);
    const produce = !!ex.produce;
    const hintBtn = produce ? h('button', { class: 'hint-btn', onclick: () => { sent.classList.remove('hidden'); hintBtn.remove(); speak(it.es); } }, icon('eye'), 'Voorbeeld') : null;
    if (produce) sent.classList.add('hidden');
    api.stage.append(prompt(produce ? (ex.q ? 'Antwoord hardop' : 'Zeg het in het Spaans') : 'Zeg het hardop', null), h('div', { class: 'speakcard' + (produce ? ' produce' : '') },
      ex.q ? h('div', { class: 'qline' }, spk(ex.q), h('div', { class: 'q' }, ex.q)) : null,
      produce ? h('div', { class: 'task' }, it.nl) : null,
      sent, produce ? null : h('div', { class: 'nl' }, it.nl),
      produce ? hintBtn : h('div', { style: { display: 'flex', gap: '12px' } }, spk(it.es), spk(it.es, 'slow', { slow: true })),
      heardEl, area));
    if (produce) { if (ex.q) setTimeout(() => speak(ex.q, { alt: true }), 300); }
    else auto(it.es);
    const info = (extra) => ({ es: it.es, nl: it.nl, skill: 'speaking', ...extra });
    const selfRate = (msg) => {
      status.textContent = msg; recBtn.remove(); wave.remove();
      api.dock.replaceChildren(h('div', { class: 'row' },
        h('button', { class: 'btn ghost', style: { flex: 1 }, onclick: () => answer(false, info({ soft: true })) }, 'Nog lastig'),
        h('button', { class: 'btn verde', style: { flex: 1 }, onclick: () => answer(true, info()) }, 'Klonk goed')));
    };
    if (!hasNative() && !canRecord()) return selfRate('Zeg de zin hardop, net als de stem.');
    if (engine() === 'whisper') loadWhisper().catch(() => {});

    let busy = false, stopFn = null, tries = 0, lastUrl = null;
    const bars = [...wave.children];
    const level = (lv) => bars.forEach((b, i) => b.style.height = (8 + Math.max(0, lv * 36 * (0.5 + Math.abs(Math.sin(i * 1.7 + Date.now() / 120))))) + 'px');
    const idle = () => { recBtn.classList.remove('on', 'wait'); recBtn.replaceChildren(icon('mic')); bars.forEach(b => b.style.height = '8px'); };
    const showLoad = (p) => { status.textContent = p < 1 ? `Spraakherkenning laden… ${Math.round(p * 100)}%` : 'Even luisteren…'; };

    async function verdict(heardList) {
      idle(); busy = false;
      const v = judge(forms, heardList, produce ? 0.1 : 0);
      sent.classList.remove('hidden'); hintBtn?.remove(); paint(v.form, v.hit, false);
      heardEl.replaceChildren(v.heard ? h('span', null, h('b', null, 'Wij hoorden '), '“' + v.heard + '”') : h('span', null, 'We hoorden niets.'));
      if (lastUrl) heardEl.append(h('button', { class: 'mini-play', 'aria-label': 'Jouw opname', onclick: () => playUrl(lastUrl) }, icon('replay')));
      tries++;
      if (v.pass) {
        sfx('ok');
        const missed = markup(v.form, v.hit).filter(w => w.ok === false).map(w => w.text.replace(/[¿?¡!.,;:]/g, ''));
        status.textContent = '';
        await sleep(650);
        answer(true, info({ es: v.form, why: missed.length ? 'Bijna perfect — oefen nog: ' + missed.join(', ') : '' }));
        return;
      }
      haptic('heavy');
      if (tries >= 3) { await sleep(500); answer(false, info({ soft: true, why: v.heard ? 'Wij hoorden: “' + v.heard + '”' : '' })); return; }
      // Pronunciation drills: say exactly what went wrong when we heard the other word of a minimal pair.
      const heardW = norm(v.heard || '', true).split(' ');
      const conf = (ex.confuse || []).find(([w]) => heardW.includes(norm(w, true)));
      status.textContent = conf ? conf[1] : v.heard ? (ex.miss || 'Nog niet helemaal. Luister en probeer opnieuw.') : 'Niets gehoord. Tik en spreek duidelijk.';
      api.dock.replaceChildren(h('button', { class: 'btn quiet block', onclick: () => answer(false, info({ soft: true })) }, 'Verder'));
    }

    async function goNative() {
      const ses = listenNative({ onInterim: (t) => { const v = judge(forms, [t]); paint(v.form, v.hit, true); } });
      stopFn = () => ses.stop();
      recBtn.classList.add('on'); recBtn.replaceChildren(icon('stop')); status.textContent = 'Ik luister…';
      let pulse = setInterval(() => level(0.25 + Math.random() * 0.4), 90);
      try { const list = await ses.done; clearInterval(pulse); stopFn = null; await verdict(list); }
      catch (e) {
        clearInterval(pulse); stopFn = null; idle(); busy = false;
        if (canRecord()) { setEngine('whisper'); loadWhisper().catch(() => {}); status.textContent = 'Tik nog een keer en spreek in.'; }
        else selfRate('Spraakherkenning werkt hier niet. Zeg het hardop.');
      }
    }

    async function goWhisper() {
      let heardLoud = false, quietSince = 0, t0 = Date.now();
      const stopRec = await startRecording((lv) => {
        level(lv);
        const now = Date.now();
        if (lv > 0.14) { heardLoud = true; quietSince = 0; }
        else if (heardLoud && lv < 0.05) { quietSince ||= now; if (now - quietSince > 1300) finish(); }
        if (now - t0 > 12000) finish();
      });
      recBtn.classList.add('on'); recBtn.replaceChildren(icon('stop')); status.textContent = 'Ik luister… tik als je klaar bent';
      let finished = false;
      async function finish() {
        if (finished) return; finished = true; stopFn = null;
        const url = await stopRec(); lastUrl = url;
        idle(); recBtn.classList.add('wait'); recBtn.replaceChildren(h('span', { class: 'spin' }));
        const off = onModelProgress(showLoad); showLoad(modelProgress());
        try {
          const blob = await (await fetch(url)).blob();
          const text = await transcribe(await toPCM16k(blob));
          off(); await verdict(text ? [text] : []);
        } catch (e) { off(); idle(); busy = false; console.warn(e); selfRate('Controle lukt nu niet. Zeg het hardop.'); }
      }
      stopFn = finish;
    }

    recBtn.addEventListener('click', async () => {
      if (stopFn) { haptic(); return stopFn(); }
      if (busy) return;
      busy = true; stopSpeech(); haptic(); heardEl.replaceChildren(); api.dock.replaceChildren(h('button', { class: 'btn quiet block', onclick: () => answer(false, info({ soft: true })) }, 'Verder'));
      if (!produce) paint(forms[0], []);
      try { engine() === 'native' ? await goNative() : await goWhisper(); }
      catch { busy = false; idle(); selfRate('Geen microfoon. Zeg het hardop.'); }
    });
    api.quiet('Kan nu niet praten', () => api.skip());
  },

  // A short graded story: lines appear one by one with audio; tap a line for its translation.
  story(ex, api) {
    const st = ex.st;
    st.lines.forEach(l => prefetchSpeech(l[0]));
    const list = h('div', { class: 'story' });
    let i = 0;
    api.stage.append(prompt('Verhaal', h('div', { class: 'story-title' }, st.title, h('span', null, st.nl))), list);
    const next = api.button('Verder', step);
    function step() {
      if (i >= st.lines.length) { api.next(false); return; }
      const [es, nl] = st.lines[i++];
      const tr = h('div', { class: 'tr' }, nl);
      const line = h('div', { class: 'sline', onclick: () => { line.classList.toggle('open'); sfx('flip'); } },
        h('div', { class: 'es' }, tappable(es)), tr);
      line.prepend(speakBtn(h('button', { class: 'speak sm', 'aria-label': 'Luister', onclick: (e) => e.stopPropagation() }, icon('speaker')), es));
      list.append(line);
      list.querySelectorAll('.sline.cur').forEach(x => x.classList.remove('cur')); line.classList.add('cur');
      line.scrollIntoView({ behavior: 'smooth', block: 'end' });
      speak(es);
      if (i >= st.lines.length) next.replaceChildren('Vragen', icon('next'));
    }
    step();
  },
  storyq(ex, api) {
    const [q, opts, idx] = ex.q;
    api.stage.append(prompt(ex.title, h('div', { class: 'qtext' }, q)));
    const order = shuffle(opts.map((o, k) => [o, k]));
    const box = h('div', { class: 'opts' });
    order.forEach(([o, k]) => box.append(h('button', { class: 'opt', onclick: (e) => {
      if (api.locked) return;
      const ok = k === idx;
      e.currentTarget.classList.add(ok ? 'ok' : 'bad');
      if (!ok) [...box.children].find(b => b.textContent === opts[idx])?.classList.add('ok');
      api.answer(ok, { skill: 'reading', why: ok ? '' : 'Het juiste antwoord: ' + opts[idx] });
    } }, o)));
    api.stage.append(box);
  },

  chat(ex, api) {
    const d = ex.d;
    d.lines.forEach(l => prefetchSpeech(l.npc));
    const showNl = false;   // translations only when you tap
    const chat = h('div', { class: 'chat' }, h('div', { class: 'scene' }, d.scene));
    const replies = h('div', { class: 'replies' });
    const who = d.who || 'Spanjaard';
    api.stage.append(h('div', { class: 'who' }, h('span', { class: 'who-av' }, who[0]), h('div', null, h('b', null, who), h('small', null, '● online'))), chat);
    api.dock.append(replies);
    let i = 0, errors = 0;
    const scroll = () => api.stage.scrollTo({ top: api.stage.scrollHeight, behavior: 'smooth' });
    async function line() {
      if (i >= d.lines.length) { await sleep(500); api.answer(errors === 0, { es: '', nl: '', skill: 'speaking', chat: true, errors }); return; }
      const L = d.lines[i];
      const typing = h('div', { class: 'typing' }, h('i'), h('i'), h('i'));
      chat.append(typing); scroll();
      await sleep(650);
      typing.remove();
      const nl = h('small', { class: showNl ? '' : 'reveal-blur', onclick: (e) => e.currentTarget.classList.add('shown') }, L.nl);
      if (d.voice) {
        // a voice message: you hear it first; the words show only when you ask for them
        const secs = Math.max(2, Math.round(L.npc.split(' ').length / 2.3));
        const txt = h('div', { class: 'vn-text', hidden: true }, tappable(L.npc), nl);
        const bars = h('div', { class: 'vn-bars' }, Array.from({ length: 22 }, (_, k) => h('i', { style: { height: 25 + ((k * 37 + L.npc.length * 7) % 70) + '%' } })));
        const play = h('button', { class: 'vn-play', 'aria-label': 'Afspelen', onclick: async () => { play.classList.add('on'); bars.classList.add('on'); await speak(L.npc, { alt: true }); play.classList.remove('on'); bars.classList.remove('on'); } }, icon('play2'));
        chat.append(h('div', { class: 'bub npc voice' }, h('div', { class: 'vn' }, play, bars, h('span', { class: 'vn-d' }, '0:' + String(secs).padStart(2, '0'))),
          h('button', { class: 'vn-show', onclick: (e) => { txt.hidden = false; e.currentTarget.remove(); scroll(); } }, 'Toon tekst'), txt));
        scroll(); play.click();
        replies.replaceChildren(...shuffle(L.opts).map(o => h('button', { class: 'opt', onclick: (e) => reply(e.currentTarget, o) }, o[0])));
        return;
      }
      chat.append(h('div', { class: 'bub npc' }, spk(L.npc), h('div', null, tappable(L.npc), nl)));
      chat.lastChild.querySelector('button').className = '';
      scroll();
      speak(L.npc, { alt: true });
      replies.replaceChildren(...shuffle(L.opts).map(o => h('button', { class: 'opt', onclick: (e) => reply(e.currentTarget, o) }, o[0])));
    }
    function reply(btn, o) {
      if (btn.classList.contains('bad')) return;
      if (o[1]) {
        sfx('ok'); haptic();
        replies.replaceChildren();
        chat.append(h('div', { class: 'bub me' }, o[0])); scroll();
        speak(o[0]).then(() => { i++; line(); });
      } else {
        errors++; sfx('bad'); btn.classList.add('bad'); api.miss();
        if (o[2]) { chat.append(h('div', { class: 'bub fb' }, o[2])); scroll(); }
      }
    }
    line();
  },
};
