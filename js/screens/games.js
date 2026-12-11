// Spelen: quick, button-heavy games on top of the lesson content.
import { h, shuffle, sample, pick, sleep, haptic, uniq } from '../util.js';
import { icon } from '../icons.js';
import { C, getUnit, LVLS } from '../content.js';
import { get, setBest, addSession, lessonsDone } from '../store.js';
import { patternSVG } from '../tiles.js';
import { speak, speakBtn, sfx, unlock, stopSpeech } from '../audio.js';
import { grade } from '../srs.js';
import { RENDER } from '../ex.js';
import { runSession } from './run.js';
import { root, tab } from '../app.js';
import { currentUnit } from './home.js';
import { startPron } from './pron.js';
import { confetti } from '../fx.js';

// Spanish ↔ Dutch false friends: [es, real meaning, the trap].
const TRAPS = [
  ['el vaso', 'het glas', 'de vaas'], ['la carpeta', 'de map', 'het karpet'], ['constipado', 'verkouden', 'verstopt'],
  ['el rato', 'het poosje', 'de rat'], ['el pan', 'het brood', 'de pan'], ['molestar', 'storen', 'molesteren'],
  ['sensible', 'gevoelig', 'verstandig'], ['largo', 'lang', 'groot'], ['el regalo', 'het cadeau', 'de regel'],
  ['la sopa', 'de soep', 'de zeep'], ['la boda', 'de bruiloft', 'de bode'], ['el horno', 'de oven', 'de hoorn'],
  ['la ropa', 'de kleding', 'de rok'], ['el éxito', 'het succes', 'de uitgang'], ['embarazada', 'zwanger', 'beschaamd'],
  ['la carta', 'de brief', 'de landkaart'], ['el mantel', 'het tafelkleed', 'de mantel'], ['la tienda', 'de winkel', 'het tiental'],
  ['la nota', 'het cijfer', 'de rekening'], ['el campo', 'het platteland', 'de kampeerplaats'], ['la tasa', 'het tarief', 'de tas'],
  ['el bote', 'het blik', 'de boot'], ['ropa interior', 'ondergoed', 'interieur'], ['el bigote', 'de snor', 'de bigot'],
];

const GAMES = [
  { id: 'rayo', name: 'Bliksem', sub: '60 seconden', ic: 'bolt', c: '#E3961A', cd: '#B06F0A', wide: true, run: rayo },
  { id: 'parejas', name: 'Paren', sub: 'Zo snel mogelijk', ic: 'pairs', c: '#2442C8', cd: '#18309C', run: parejas },
  { id: 'oido', name: 'Luisteren', sub: 'Echte gesprekken', ic: 'head', c: '#178A80', cd: '#0F665F', run: oido },
  { id: 'sonidos', name: 'Klanken', sub: 'r, j, z, ñ…', ic: 'sound', c: '#D9552D', cd: '#A83C1A', run: sonidos },
  { id: 'calle', name: 'Straattaal', sub: 'Zo praat Madrid', ic: 'street', c: '#7D3F78', cd: '#5A2A56', run: calle },
  { id: 'verbos', name: 'Vervoegen', sub: 'ser, ir, tener…', ic: 'verb', c: '#1F2A44', cd: '#0E1526', run: verbos },
  { id: 'trampas', name: 'Valse vrienden', sub: 'Trap er niet in', ic: 'trap', c: '#B8462A', cd: '#8A2F18', run: trampas },
  { id: 'frases', name: 'Zinnetjes', sub: 'Kant-en-klaar', ic: 'chat', c: '#1E9461', cd: '#13724A', run: frases },
  { id: 'cognados', name: 'Ken je al', sub: '-ción = -tie', ic: 'sparkle', c: '#C9861A', cd: '#9A6410', wide: true, run: cognados },
];

export function gamesScreen() {
  const best = get().best;
  const grid = h('div', { class: 'games stagger' }, GAMES.map((g, i) => {
    const p = patternSVG(i + 2); p.classList.add('gpat');
    return h('button', { class: 'game' + (g.wide ? ' wide' : ''), style: { '--c': g.c, '--cd': g.cd }, onclick: () => { sfx('tap'); unlock(); g.run(); } },
      p, h('div', { class: 'gi' }, icon(g.ic)), best[g.id] ? h('span', { class: 'best' }, '★ ' + best[g.id]) : null,
      h('b', null, g.name), h('small', null, g.sub));
  }));
  return h('div', { class: 'screen enter' }, h('div', { class: 'scroll' },
    h('div', { class: 'section-t', style: { paddingTop: 'calc(var(--safe-t) + 22px)' } }, h('h2', { class: 'display h1' }, 'Spelen')),
    grid));
}
const back = () => tab('games');

/* ───── shared pools ───── */
async function wordPool(min = 24) {
  const cards = Object.values(get().cards).filter(c => c.t === 'w').map(c => [c.es, c.nl]);
  let pool = cards;
  if (pool.length < min) {
    const plan = C().plan, cur = currentUnit();
    for (let i = Math.max(0, cur - 2); i <= cur + 1 && i < plan.length && pool.length < min * 2; i++) {
      const u = await getUnit(plan[i].id);
      pool = pool.concat(u.lessons.flatMap(l => l.words || []).map(w => [w[0], w[1]]));
    }
  }
  return uniq(pool, w => w[0]);
}
const userLvl = () => C().plan[currentUnit()].lvl;
const lvlAllowed = (lvl) => LVLS.indexOf(lvl) <= LVLS.indexOf(userLvl()) + 1;

function shell(title, color, body, dockEl) {
  const scr = h('div', { class: 'screen enter' },
    h('div', { class: 'run-top' }, h('button', { class: 'icon-btn', onclick: () => { stopSpeech(); back(); }, 'aria-label': 'Terug' }, icon('back')),
      h('div', { class: 'grow', style: { flex: 1, fontWeight: 800, fontSize: '17px', color } }, title)),
    body, dockEl || null);
  root.replaceChildren(scr);
  return scr;
}
function finishGame(id, score, unit, extra) {
  const isBest = setBest(id, score);
  addSession({ xp: Math.max(5, score * 2), sec: 60 });
  const scr = h('div', { class: 'screen enter' },
    h('div', { class: 'result stagger' },
      h('div', { class: 'eyebrow' }, isBest ? '★ Nieuw record' : 'Score'),
      h('div', { class: 'score-big' }, score), h('div', { class: 'muted', style: { fontWeight: 700 } }, unit),
      extra || null, h('div', { class: 'muted', style: { fontWeight: 600 } }, 'Record: ' + (get().best[id] || score))),
    h('div', { class: 'dock' }, h('div', { class: 'row' },
      h('button', { class: 'btn ghost', style: { flex: 1 }, onclick: back }, 'Klaar'),
      h('button', { class: 'btn', style: { flex: 1 }, onclick: () => GAMES.find(g => g.id === id).run() }, 'Nog eens'))));
  root.replaceChildren(scr);
  sfx('done'); if (isBest) confetti(root);
}

/* ───── Bliksem: true/false speed round ───── */
async function rayo() {
  const pool = await wordPool();
  let score = 0, left = 60, cur = null, over = false;
  const tbar = h('b', { style: { width: '100%' } });
  const sc = h('div', { class: 'combo' }, icon('bolt'), h('span', null, '0'));
  const card = h('div', { class: 'flash' });
  const yes = h('button', { class: 'btn verde', onclick: () => answer(true) }, icon('check'), 'Klopt');
  const no = h('button', { class: 'btn terra', onclick: () => answer(false) }, icon('x'), 'Fout');
  const scr = shell('Bliksem', 'var(--saffron-d)', h('div', { class: 'stage' }, card), h('div', { class: 'dock' }, h('div', { class: 'yesno' }, no, yes)));
  scr.querySelector('.run-top').append(h('div', { class: 'timer' }, tbar), sc);
  scr.querySelector('.run-top .grow').remove();
  function next() {
    const w = pick(pool), truth = Math.random() < 0.5;
    const shown = truth ? w[1] : pick(pool.filter(x => x[1] !== w[1]))[1];
    cur = { w, truth };
    card.replaceChildren(h('div', { class: 'es', style: { animation: 'rise .25s var(--ease)' } }, w[0]), icon('swap', 'eq'), h('div', { class: 'nl' }, shown));
  }
  function answer(v) {
    if (over) return;
    const ok = v === cur.truth;
    if (ok) { score++; sc.lastChild.textContent = score; sfx('ok'); haptic(); }
    else { sfx('bad'); haptic('heavy'); card.animate([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], 300); left = Math.max(0, left - 3); }
    next();
  }
  next();
  const iv = setInterval(() => {
    left--; tbar.style.width = left / 60 * 100 + '%';
    if (left <= 5 && left > 0) sfx('tick');
    if (left <= 0 || !document.body.contains(card)) { clearInterval(iv); if (!over && document.body.contains(card)) { over = true; finishGame('rayo', score, 'goed in 60 seconden'); } }
  }, 1000);
}

/* ───── Paren: three rounds of five pairs against the clock ───── */
async function parejas() {
  const pool = sample(await wordPool(15), 15);
  const t0 = Date.now(); let round = 0, misses = 0;
  const stage = h('div', { class: 'stage' });
  const timer = h('div', { class: 'combo' }, icon('target'), h('span', null, '0s'));
  const scr = shell('Paren', 'var(--cobalt)', stage);
  scr.querySelector('.run-top').append(timer);
  const iv = setInterval(() => { if (!document.body.contains(timer)) return clearInterval(iv); timer.lastChild.textContent = Math.round((Date.now() - t0) / 1000) + 's'; }, 500);
  function play() {
    const items = pool.slice(round * 5, round * 5 + 5).map(w => ({ k: 'w:' + w[0], es: w[0], nl: w[1], kind: 'w' }));
    stage.replaceChildren();
    RENDER.match({ items }, { stage, dock: h('div'), grade: () => {}, miss: () => misses++, next: () => {
      round++;
      if (round < 3 && pool.length >= (round + 1) * 5) play();
      else { clearInterval(iv); const s = Math.round((Date.now() - t0) / 1000); finishGame('parejas', Math.max(1, 100 - s - misses * 3), `${s} sec · ${misses} fout`); }
    } });
    stage.firstChild.firstChild.textContent = `Ronde ${round + 1}/3`;
  }
  play();
}

/* ───── Luisteren: real two-voice conversations + questions ───── */
function oido() {
  const list = C().dialogs.filter(d => lvlAllowed(d.lvl));
  const stage = h('div', { class: 'stage' }, h('div', { class: 'opts stagger', style: { paddingBottom: '20px' } },
    list.map(d => h('button', { class: 'opt', onclick: () => { sfx('tap'); playDialog(d); } },
      h('span', { class: 'k', style: { width: '40px' } }, d.lvl), h('div', null, d.title, h('small', { style: { display: 'block', color: 'var(--ink3)', fontSize: '14px' } }, d.place))))));
  shell('Luisteren', 'var(--teal)', stage);
}
async function playDialog(d) {
  const chat = h('div', { class: 'chat' }, h('div', { class: 'scene' }, d.place));
  const stage = h('div', { class: 'stage' }, chat);
  const dock = h('div', { class: 'dock' });
  shell(d.title, 'var(--teal)', stage, dock);
  let stopped = false;
  const names = [d.a[0], d.b[0]];
  const play = async () => {
    dock.replaceChildren(h('button', { class: 'btn ghost block', onclick: () => { stopped = true; stopSpeech(); questions(); } }, 'Naar de vragen'));
    chat.querySelectorAll('.bub').forEach(b => b.remove());
    for (const [who, es, nl] of d.lines) {
      if (stopped || !document.body.contains(chat)) return;
      const bub = h('div', { class: 'bub ' + (who ? 'me' : 'npc'), style: who ? { background: 'var(--teal)' } : null },
        h('div', null, h('small', { style: { marginTop: 0, marginBottom: '2px', opacity: .7 } }, names[who]), es,
          h('small', { class: 'reveal-blur', onclick: e => e.currentTarget.classList.add('shown') }, nl)));
      chat.append(bub); stage.scrollTo({ top: stage.scrollHeight, behavior: 'smooth' });
      await speak(es, { alt: who === 0 });
      await sleep(250);
    }
    if (!stopped) dock.replaceChildren(h('div', { class: 'row' },
      h('button', { class: 'btn ghost', style: { flex: 1 }, onclick: play }, icon('replay'), 'Nog eens'),
      h('button', { class: 'btn', style: { flex: 1, '--c': 'var(--teal)', '--cd': '#0F665F' }, onclick: questions }, 'Vragen')));
  };
  const questions = () => {
    stopSpeech();
    const queue = d.qs.map(([q, opts, a]) => ({ type: 'choice', mode: 'q', q, item: { es: '', nl: opts[a] }, options: opts, answer: opts[a] }));
    runSession(root, { kind: 'game', queue, onExit: () => oido(), onDone: ({ acc }) => setBest('oido', acc) });
  };
  play();
}
// Comprehension question renderer (text question, Dutch options).
const baseChoice = RENDER.choice;
RENDER.choice = (ex, api) => {
  if (ex.mode !== 'q') return baseChoice(ex, api);
  const opts = h('div', { class: 'opts' }, ex.options.map(o => h('button', { class: 'opt', onclick: (e) => {
    if (api.locked) return; const ok = o === ex.answer;
    [...opts.children].forEach(b => b.classList.add(b === e.currentTarget ? (ok ? 'ok' : 'bad') : b.textContent === ex.answer && !ok ? 'ok' : 'dim'));
    api.answer(ok, { es: '', nl: '', skill: 'listening' });
  } }, o)));
  api.stage.append(h('div', { class: 'prompt' }, h('span', { class: 'hint' }, 'Vraag'), ex.q), opts);
};

/* ───── Klanken: minimal pairs + say it ───── */
function sonidos() {
  const stage = h('div', { class: 'stage' }, h('div', { class: 'opts stagger', style: { paddingBottom: '20px' } },
    C().sounds.map(s => h('button', { class: 'opt', onclick: () => { sfx('tap'); soundRun(s); } },
      h('span', { class: 'k es', style: { width: 'auto', padding: '0 10px', fontSize: '15px' } }, s.t), s.title))));
  shell('Klanken', 'var(--terra)', stage);
}
RENDER.pair = (ex, api) => {
  const [a, b, na, nb] = ex.pair, target = ex.target;
  api.stage.append(h('div', { class: 'prompt' }, h('span', { class: 'hint' }, 'Welke hoor je?'), null),
    h('div', { style: { display: 'flex', gap: '14px', justifyContent: 'center', margin: '10px 0 30px' } },
      speakBtn(h('button', { class: 'speak big' }, icon('speaker')), target), speakBtn(h('button', { class: 'speak slow' }, icon('snail')), target, { slow: true })),
    h('div', { class: 'opts grid2' }, [[a, na], [b, nb]].map(([w, n]) => h('button', { class: 'opt es-opt', style: { flexDirection: 'column', gap: '2px' }, onclick: (e) => {
      if (api.locked) return; const ok = w === target;
      e.currentTarget.classList.add(ok ? 'ok' : 'bad');
      api.answer(ok, { es: target, nl: target === a ? na : nb, skill: 'listening' });
    } }, w, h('small', { style: { fontFamily: 'var(--f-ui)', fontSize: '13px', color: 'var(--ink3)' } }, n)))));
  setTimeout(() => speak(target), 300);
};
function soundRun(s) {
  return startPron(s.id, sonidos);
}
function soundRunOld(s) {
  const q = [{ type: 'tip', tip: s.tip }];
  const pairs = s.pairs || [];
  shuffle([...pairs, ...pairs]).forEach(p => q.push({ type: 'pair', pair: p, target: Math.random() < 0.5 ? p[0] : p[1] }));
  sample(s.words || [], 3).forEach(w => q.push({ type: 'speak', item: { es: w[0], nl: w[1] } }));
  (s.sents || []).slice(0, 1).forEach(w => q.push({ type: 'speak', item: { es: w[0], nl: w[1] } }));
  runSession(root, { kind: 'game', queue: q, onExit: sonidos });
}

/* ───── Straattaal: swipe deck ───── */
function calle() {
  const deck = shuffle(C().street.filter(x => x[2] !== 'la'));
  let i = 0, learn = 0;
  const holder = h('div', { class: 'deck' });
  const dock = h('div', { class: 'dock' }, h('div', { class: 'yesno' },
    h('button', { class: 'btn ghost', onclick: () => fling(-1) }, 'Leer ik'),
    h('button', { class: 'btn', style: { '--c': 'var(--plum)', '--cd': '#5A2A56' }, onclick: () => fling(1) }, 'Ken ik')));
  shell('Straattaal', 'var(--plum)', h('div', { class: 'stage' }, holder), dock);
  const card = (x, under) => h('div', { class: 'swipe' + (under ? ' under' : '') },
    h('span', { class: 'stamp l' }, 'LEREN'), h('span', { class: 'stamp r' }, 'KEN IK'),
    h('span', { class: 'tag' }, x[2] === 'la' ? 'Latijns-Amerika' : 'Spanje'),
    h('div', { class: 'es' }, x[0]), speakBtn(h('button', { class: 'speak' }, icon('speaker')), x[0]),
    h('div', { class: 'nl' }, x[1]), x[3] ? h('div', { class: 'muted', style: { fontSize: '14px', fontWeight: 600 } }, x[3]) : null);
  let top = null;
  function draw() {
    if (i >= deck.length) { finishGame('calle', deck.length, `${learn} op je leerlijst`); return; }
    holder.replaceChildren(...(deck[i + 1] ? [card(deck[i + 1], true)] : []), top = card(deck[i]));
    speak(deck[i][0]); drag(top);
  }
  function fling(dir) {
    if (!top) return;
    const x = deck[i];
    if (dir < 0) { learn++; grade({ k: 's:' + x[0], es: x[0], nl: x[1], kind: 's', u: 'calle' }, false); }
    else grade({ k: 's:' + x[0], es: x[0], nl: x[1], kind: 's', u: 'calle' }, true, 3000);
    sfx(dir > 0 ? 'ok' : 'flip'); haptic();
    const t = top; top = null;
    t.style.transition = 'transform .35s var(--ease), opacity .35s';
    t.style.transform = `translateX(${dir * 130}%) rotate(${dir * 18}deg)`; t.style.opacity = '0';
    setTimeout(() => { i++; draw(); }, 280);
  }
  function drag(el) {
    let x0 = null, dx = 0;
    el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; x0 = e.clientX; el.setPointerCapture(e.pointerId); el.style.transition = 'none'; });
    el.addEventListener('pointermove', e => { if (x0 == null) return; dx = e.clientX - x0; el.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
      el.querySelector('.stamp.r').style.opacity = Math.max(0, dx / 100); el.querySelector('.stamp.l').style.opacity = Math.max(0, -dx / 100); });
    el.addEventListener('pointerup', () => { if (x0 == null) return; x0 = null; if (Math.abs(dx) > 90) fling(Math.sign(dx)); else { el.style.transition = 'transform .3s var(--spring)'; el.style.transform = ''; el.querySelectorAll('.stamp').forEach(s => s.style.opacity = 0); } dx = 0; });
  }
  draw();
}

/* ───── Werkwoorden: conjugation sprint ───── */
const PERS = ['yo', 'tú', 'él/ella', 'nosotros', 'vosotros', 'ellos'];
const TENSES = [['pres', 'presente · nu', 'A1'], ['pret', 'pretérito · gisteren', 'A2'], ['imp', 'imperfecto · vroeger', 'A2'], ['fut', 'futuro · later', 'B1'], ['subj', 'subjuntivo', 'B2']];
// Regular verbs follow the textbook endings in all five tenses.
const END = {
  ar: { pres: 'o as a amos áis an', pret: 'é aste ó amos asteis aron', imp: 'aba abas aba ábamos abais aban', subj: 'e es e emos éis en' },
  er: { pres: 'o es e emos éis en', pret: 'í iste ió imos isteis ieron', imp: 'ía ías ía íamos íais ían', subj: 'a as a amos áis an' },
  ir: { pres: 'o es e imos ís en', pret: 'í iste ió imos isteis ieron', imp: 'ía ías ía íamos íais ían', subj: 'a as a amos áis an' },
};
function regular(inf) {
  const stem = inf.slice(0, -2), e = END[inf.slice(-2)];
  const out = {};
  for (const k of ['pres', 'pret', 'imp', 'subj']) out[k] = e[k].split(' ').map(x => stem + x);
  out.fut = 'é ás á emos éis án'.split(' ').map(x => inf + x);
  return out;
}
RENDER.verb = (ex, api) => {
  api.stage.append(h('div', { class: 'prompt' }, h('span', { class: 'hint' }, ex.tense), h('span', { class: 'es', style: { fontSize: '40px' } }, ex.verb)),
    h('div', { class: 'sub', style: { fontSize: '18px' } }, ex.nl, ex.note ? h('small', { style: { display: 'block', fontSize: '14px', color: 'var(--ink3)', marginTop: '2px' } }, ex.note) : null),
    h('div', { class: 'cloze es', style: { marginBottom: '26px' } }, h('span', { style: { color: 'var(--ink3)' } }, ex.person + ' '), h('span', { class: 'gap' }, ' ')),
    h('div', { class: 'opts grid2' }, ex.options.map(o => h('button', { class: 'opt es-opt', onclick: (e) => {
      if (api.locked) return; const ok = o === ex.answer;
      e.currentTarget.classList.add(ok ? 'ok' : 'bad'); api.stage.querySelector('.gap').textContent = o;
      speak(ex.person.split('/')[0] + ' ' + ex.answer);
      api.answer(ok, { es: ex.person.split('/')[0] + ' ' + ex.answer, nl: '', skill: 'grammar' });
    } }, o))));
};
function verbos() {
  const V = { ...C().verbs.irr };
  for (const [inf, nl] of Object.entries(C().verbs.reg)) V[inf] = { nl, ...regular(inf) };
  const li = LVLS.indexOf(userLvl());
  const tenses = TENSES.filter(t => LVLS.indexOf(t[2]) <= li + 1);
  const q = Array.from({ length: 12 }, () => {
    const verb = pick(Object.keys(V)), t = pick(tenses), p = Math.random() * 6 | 0;
    const answer = V[verb][t[0]][p];
    const pool = uniq([...V[verb][t[0]], ...TENSES.map(x => V[verb][x[0]]?.[p])].filter(f => f && f !== answer), x => x);
    const options = shuffle([answer, ...sample(pool, 3)]);
    return { type: 'verb', verb, nl: V[verb].nl, note: V[verb].note, tense: t[1], person: PERS[p], answer, options };
  });
  runSession(root, { kind: 'game', queue: q, onExit: back, onDone: ({ acc }) => setBest('verbos', acc) });
}

/* ───── Valse vrienden ───── */
function trampas() {
  const cog = C().cognates.rules.flatMap(r => r[2]);
  const q = shuffle([
    ...sample(TRAPS, 8).map(t => ({ es: t[0], shown: t[2], truth: false, real: t[1] })),
    ...sample(TRAPS, 3).map(t => ({ es: t[0], shown: t[1], truth: true, real: t[1] })),
    ...sample(cog, 3).map(c => ({ es: c[0], shown: c[1], truth: true, real: c[1] })),
  ]).map(x => ({ type: 'trap', ...x }));
  runSession(root, { kind: 'game', queue: q, onExit: back, onDone: ({ acc }) => setBest('trampas', acc) });
}
RENDER.trap = (ex, api) => {
  api.stage.append(h('div', { class: 'flash' },
    h('span', { class: 'tag', style: { padding: '5px 12px', borderRadius: '999px', background: 'var(--terra-l)', color: 'var(--terra-d)', fontWeight: 800, fontSize: '12px', letterSpacing: '.12em' } }, 'BETEKENT HET…'),
    h('div', { class: 'es' }, ex.es), speakBtn(h('button', { class: 'speak' }, icon('speaker')), ex.es), icon('swap', 'eq'), h('div', { class: 'nl' }, ex.shown + '?')));
  api.dock.append(h('div', { class: 'yesno' },
    h('button', { class: 'btn terra', onclick: () => go(false) }, icon('trap'), 'Valstrik'),
    h('button', { class: 'btn verde', onclick: () => go(true) }, icon('check'), 'Klopt')));
  setTimeout(() => speak(ex.es), 250);
  function go(v) { if (api.locked) return; api.answer(v === ex.truth, { es: ex.es, nl: ex.real, skill: 'vocab', why: ex.truth ? '' : `Niet "${ex.shown}" maar "${ex.real}".` }); }
};

/* ───── Zinnetjes: ready-made chunks ───── */
function frases() {
  const pool = C().chunks;
  const items = sample(pool, 8).map(c => ({ k: 's:' + c[0], es: c[0], nl: c[1], kind: 's', u: 'frases' }));
  const q = [];
  items.forEach((it, i) => {
    if (i % 3 === 0) q.push({ type: 'intro', item: it });
    if (i % 2) {
      const t = it.es.split(/\s+/).map(x => x.replace(/^[¿¡]+|[.,!?;:]+$/g, ''));
      const extra = sample(pool.flatMap(c => c[0].split(/\s+/)).map(x => x.replace(/^[¿¡]+|[.,!?;:]+$/g, '')).filter(x => !t.includes(x)), 3);
      q.push({ type: 'build', item: it, words: t, bank: shuffle([...t, ...extra]) });
    } else {
      q.push({ type: 'choice', mode: 'spanish', item: it, options: shuffle([it.es, ...sample(pool.filter(c => c[0] !== it.es), 2).map(c => c[0])]), answer: it.es });
    }
  });
  q.push({ type: 'speak', item: items[0] });
  runSession(root, { kind: 'game', queue: q, onExit: back });
}

/* ───── Ken je al: cognate rules ───── */
function cognados() {
  const R = C().cognates.rules;
  const q = [{ type: 'tip', tip: { title: 'Je kent al duizenden Spaanse woorden', body: 'Veel woorden lijken op het Nederlands. Leer het patroon en je herkent ze overal.', ex: R.slice(0, 6).map(r => [r[0], r[1]]) } }];
  const all = R.flatMap(r => r[2].map(w => ({ w, r })));
  sample(all, 10).forEach(({ w, r }) => {
    const it = { k: 'w:' + w[0], es: w[0], nl: w[1], kind: 'w', u: 'cognados' };
    const wrong = sample(all.filter(x => x.w[0] !== w[0]), 3).map(x => x.w[0]);
    q.push({ type: 'choice', mode: 'spanish', item: it, options: shuffle([w[0], ...wrong]), answer: w[0] });
  });
  runSession(root, { kind: 'game', queue: q, onExit: back, onDone: ({ acc }) => setBest('cognados', acc) });
}
