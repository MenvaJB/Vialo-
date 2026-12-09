// Exercise renderers. Each gets (ex, api) and draws into api.stage / api.dock.
// api.answer(ok, info) → feedback sheet; api.next() → move on ungraded; api.grade(item, ok) → silent SRS grade.
import { h, shuffle, norm, sleep, haptic } from './util.js';
import { icon } from './icons.js';
import { speak, speakBtn, sfx, canRecord, startRecording, playUrl, stopSpeech } from './audio.js';
import { get } from './store.js';

const spk = (text, cls = '', opts) => speakBtn(h('button', { class: 'speak ' + cls, 'aria-label': 'Luister' }, icon(opts?.slow ? 'snail' : 'speaker')), text, opts);
const prompt = (hint, main) => h('div', { class: 'prompt' }, h('span', { class: 'hint' }, hint), main);
const auto = (text, opts) => { if (get().settings.autoplay) setTimeout(() => speak(text, opts), 260); };

export const RENDER = {
  tip(ex, api) {
    const t = ex.tip;
    const body = h('p', { style: { display: 'none' } }, t.body);
    const more = h('button', { class: 'more', onclick: () => { body.style.display = ''; more.remove(); sfx('flip'); } }, 'Uitleg', icon('next'));
    api.stage.append(h('div', { class: 'stagger', style: { padding: '8px 0 20px' } },
      h('div', { class: 'tipcard' }, h('div', { class: 'ico' }, icon('bulb')), h('h3', null, t.title), body, t.body ? more : null),
      h('div', { class: 'ex-list' }, (t.ex || []).map(([es, nl]) => speakBtn(h('button', { class: 'ex' }, icon('speaker'),
        h('div', null, h('div', { class: 'es' }, es), h('div', { class: 'nl' }, nl))), es)))));
    api.button('Begrepen', () => api.next());
  },

  intro(ex, api) {
    const it = ex.item;
    api.stage.append(h('div', { class: 'wordcard' },
      h('span', { class: 'new' }, icon('sparkle'), 'Nieuw'),
      h('div', { class: 'es' }, it.es),
      h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } }, spk(it.es, 'big'), spk(it.es, 'slow', { slow: true })),
      h('div', { class: 'nl' }, it.nl),
      it.note ? h('div', { class: 'note' }, it.note) : null));
    auto(it.es);
    api.button('Verder', () => api.next());
  },

  choice(ex, api) {
    const it = ex.item, m = ex.mode;
    let listenOnly = m === 'listen';
    const head = {
      meaning: () => [prompt('Wat betekent', h('span', { class: 'es', style: { fontSize: '40px' } }, it.es)), h('div', { style: { margin: '-6px 0 22px' } }, spk(it.es))],
      sentence: () => [prompt('Wat betekent dit?', null), h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', margin: '0 0 22px' } }, spk(it.es), h('div', { class: 'es', style: { fontSize: '26px', fontWeight: 600, lineHeight: 1.2 } }, it.es))],
      spanish: () => [prompt('Hoe zeg je', it.nl)],
      listen: () => [prompt('Wat hoor je?', null), h('div', { style: { display: 'flex', gap: '14px', justifyContent: 'center', alignItems: 'center', margin: '6px 0 28px' } }, spk(it.es, 'big'), spk(it.es, 'slow', { slow: true }))],
    }[m]();
    const esOpts = m === 'spanish' || m === 'listen';
    const options = m === 'listen' ? shuffle(ex.options.map(o => o)) : ex.options;
    // In listen mode the options are the Dutch meanings; the learner must understand the audio.
    const opts = h('div', { class: 'opts' + (options.every(o => o.length < 16) && options.length === 4 ? ' grid2' : '') },
      options.map((o, i) => h('button', { class: 'opt' + (esOpts && m === 'spanish' ? ' es-opt' : ''), onclick: (e) => choose(e.currentTarget, o) },
        options.length === 4 && !options.every(x => x.length < 16) ? h('span', { class: 'k' }, i + 1) : null, o)));
    api.stage.append(...head, opts);
    if (m === 'meaning' || m === 'listen' || m === 'sentence') auto(it.es);
    if (listenOnly) api.quiet('Kan nu niet luisteren', () => { api.skip(); });
    function choose(btn, o) {
      if (api.locked) return;
      const ok = norm(o, true) === norm(ex.answer, true);
      if (m === 'spanish') speak(o);
      [...opts.children].forEach(b => { if (b === btn) b.classList.add(ok ? 'ok' : 'bad'); else if (norm(b.textContent.replace(/^\d/, ''), true) === norm(ex.answer, true)) { if (!ok) b.classList.add('ok'); } else b.classList.add('dim'); });
      api.answer(ok, { es: it.es, nl: it.nl, skill: m === 'listen' ? 'listening' : 'vocab' });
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
    api.stage.append(prompt('Vul aan', null), h('div', { class: 'cloze es' }, a, gap, b), h('div', { class: 'sub' }, ex.item.nl),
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
    const mk = (it, side) => h('button', { class: 'mt' + (side === 'es' ? ' es-t' : ''), onclick: (e) => tap(e.currentTarget, it, side) }, side === 'es' ? it.es : it.nl);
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
    api.stage.append(prompt('Typ in het Spaans', it.nl), box, acc);
    box.addEventListener('input', upd);
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && box.value.trim()) btn.click(); });
    setTimeout(() => box.focus(), 350);
    const btn = api.button('Controleer', () => {
      // "lo / la" → either form counts; "(España)" notes are ignored.
      const base = it.es.replace(/\(.*?\)/g, '').trim();
      const forms = [base, ...base.split('/').map(s => s.trim())].filter(Boolean);
      const exact = forms.some(f => norm(box.value) === norm(f)), loose = forms.some(f => norm(box.value, true) === norm(f, true));
      box.classList.add(loose ? 'ok' : 'bad'); box.blur();
      api.answer(loose, { es: it.es, nl: it.nl, skill: 'writing', why: loose && !exact ? 'Let op de accenten: ' + it.es : '' });
    }, false);
    function upd() { btn.disabled = !box.value.trim(); }
  },

  speak(ex, api) {
    const it = ex.item;
    const recBtn = h('button', { class: 'rec', 'aria-label': 'Opnemen' }, icon('mic'));
    const wave = h('div', { class: 'wave' }, Array.from({ length: 16 }, () => h('i')));
    const area = h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' } }, recBtn, wave);
    api.stage.append(prompt('Zeg het hardop', null), h('div', { class: 'speakcard' },
      h('div', { class: 'es' }, it.es), h('div', { class: 'nl' }, it.nl),
      h('div', { style: { display: 'flex', gap: '12px' } }, spk(it.es), spk(it.es, 'slow', { slow: true })), area));
    auto(it.es);
    let stop = null, url = null;
    const rate = () => {
      api.dock.innerHTML = '';
      const row = h('div', { class: 'row' },
        h('button', { class: 'btn ghost', style: { flex: 1 }, onclick: () => api.answer(false, { es: it.es, nl: it.nl, skill: 'speaking', soft: true }) }, 'Nog lastig'),
        h('button', { class: 'btn verde', style: { flex: 1 }, onclick: () => api.answer(true, { es: it.es, nl: it.nl, skill: 'speaking' }) }, 'Klonk goed'));
      api.dock.append(row);
    };
    if (!canRecord()) {
      recBtn.remove(); wave.remove();
      area.append(h('p', { class: 'muted center', style: { fontWeight: 600 } }, 'Zeg de zin hardop, net als de stem.'));
      rate(); return;
    }
    recBtn.addEventListener('click', async () => {
      if (stop) {
        url = await stop(); stop = null; recBtn.classList.remove('on'); recBtn.replaceChildren(icon('mic'));
        wave.querySelectorAll('i').forEach(i => i.style.height = '8px');
        area.replaceChildren(h('div', { class: 'compare' },
          h('div', null, spk(it.es), h('div', { class: 'lbl' }, 'Origineel')),
          h('div', null, h('button', { class: 'speak', style: { '--c': 'var(--terra)' }, onclick: async (e) => { const b = e.currentTarget; b.classList.add('playing'); await playUrl(url); b.classList.remove('playing'); } }, icon('replay')), h('div', { class: 'lbl' }, 'Jij')),
          h('div', null, h('button', { class: 'speak slow', style: { width: '72px', height: '72px', borderRadius: '22px' }, onclick: () => { area.replaceChildren(recBtn, wave); recBtn.click(); } }, icon('mic')), h('div', { class: 'lbl' }, 'Opnieuw'))));
        await playUrl(url);
        rate();
        return;
      }
      try {
        stopSpeech();
        const bars = [...wave.children];
        stop = await startRecording(lv => bars.forEach((b, i) => b.style.height = (8 + Math.max(0, lv * 36 * (0.5 + Math.abs(Math.sin(i * 1.7 + Date.now() / 120))))) + 'px'));
        recBtn.classList.add('on'); recBtn.replaceChildren(icon('stop')); haptic();
      } catch {
        area.replaceChildren(h('p', { class: 'muted center', style: { fontWeight: 600 } }, 'Geen microfoon. Zeg het gewoon hardop.'));
        rate();
      }
    });
    api.quiet('Kan nu niet praten', () => api.skip());
  },

  chat(ex, api) {
    const d = ex.d;
    const showNl = ['A1', 'A2'].includes(ex.lvl);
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
      chat.append(h('div', { class: 'bub npc' }, spk(L.npc), h('div', null, L.npc, nl)));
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
