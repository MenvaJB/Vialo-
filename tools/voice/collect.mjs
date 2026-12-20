// Collects every Spanish string the app can speak and writes [key, text] pairs for the TTS generator.
import fs from 'fs';
import { audioKey, speechText } from '../../js/akey.js';
const ROOT = new URL('../../', import.meta.url).pathname;
const R = ROOT + 'data/';
const S = new Set();
const add = (s) => { if (typeof s === 'string') { const t = speechText(s); if (t && /[a-záéíóúñü]/i.test(t)) S.add(t); } };
const core = JSON.parse(fs.readFileSync(R + 'core.json'));
for (const l of ['a1', 'a2', 'b1', 'b2', 'c1']) {
  const d = JSON.parse(fs.readFileSync(R + l + '.json'));
  for (const u of Object.values(d)) {
    for (const L of u.lessons) {
      (L.words || []).forEach(w => add(w[0])); (L.sents || []).forEach(s => add(s[0]));
      (L.gram || []).forEach(g => add(g[0].replace('___', g[1]).replace(/^([¿¡]?)(\p{Ll})/u, (m, a, c) => a + c.toUpperCase()))); (L.tip?.ex || []).forEach(e => add(e[0]));
    }
    for (const dl of u.dlg || []) for (const li of dl.lines) { add(li.npc); li.opts.forEach(o => add(o[0])); }
  }
  const xf = R + 'x-' + l + '.json';
  if (fs.existsSync(xf)) for (const u of Object.values(JSON.parse(fs.readFileSync(xf)))) {
    u.speak.forEach(s => s.items.forEach(i => { add(i.es); add(i.q); }));
    u.story.lines.forEach(x => add(x[0]));
    u.dlg.lines.forEach(li => { add(li.npc); li.opts.forEach(o => add(o[0])); });
  }
}
for (const s of core.sounds) { (s.tip?.ex || []).forEach(e => add(e[0])); (s.pairs || []).forEach(p => { add(p[0]); add(p[1]); }); (s.words || []).forEach(w => add(w[0])); (s.sents || []).forEach(w => add(w[0])); }
(core.street || []).forEach(x => add(x[0]));
(core.chunks || []).forEach(x => add(x[0]));
JSON.stringify(core.cognates, (k, v) => { if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && typeof v[1] === 'string') add(v[0]); return v; });
(core.dialogs || []).forEach(d => d.lines.forEach(l => add(l[1])));
// Vervoegen game: "<person> <form>" for every verb, tense and person; Valse vrienden: trap words
const END = {
  ar: { pres: 'o as a amos áis an', pret: 'é aste ó amos asteis aron', imp: 'aba abas aba ábamos abais aban', subj: 'e es e emos éis en' },
  er: { pres: 'o es e emos éis en', pret: 'í iste ió imos isteis ieron', imp: 'ía ías ía íamos íais ían', subj: 'a as a amos áis an' },
  ir: { pres: 'o es e imos ís en', pret: 'í iste ió imos isteis ieron', imp: 'ía ías ía íamos íais ían', subj: 'a as a amos áis an' },
};
const PERS = ['yo', 'tú', 'él', 'nosotros', 'vosotros', 'ellos'];
const V = { ...core.verbs.irr };
for (const inf of Object.keys(core.verbs.reg)) {
  const stem = inf.slice(0, -2), e = END[inf.slice(-2)], o = {};
  for (const k of ['pres', 'pret', 'imp', 'subj']) o[k] = e[k].split(' ').map(x => stem + x);
  o.fut = 'é ás á emos éis án'.split(' ').map(x => inf + x); V[inf] = o;
}
for (const v of Object.values(V)) for (const t of ['pres', 'pret', 'imp', 'fut', 'subj']) (v[t] || []).forEach((f, i) => add(PERS[i] + ' ' + f));
const games = fs.readFileSync(ROOT + 'js/screens/games.js', 'utf8');
const traps = games.slice(games.indexOf('const TRAPS = ['), games.indexOf('];', games.indexOf('const TRAPS = [')) + 2);
for (const m of traps.matchAll(/\['([^']+)', '/g)) add(m[1]);
const spain = fs.readFileSync(ROOT + 'js/spain.js', 'utf8');
for (const m of spain.slice(spain.indexOf('export const GUIDE'), spain.indexOf('export function cityGuide')).matchAll(/\['([^']+)', '|hi: '([^']+)'/g)) add(m[1] || m[2] || m[3]);
['¡Hola! Bienvenido a Vialo.', 'Hola, ¿qué tal? Soy tu voz en español.', 'Así suena mi voz.'].forEach(add);
for (const m of spain.matchAll(/hi: '([^']+)'/g)) add(m[1].replace('Bienvenido', 'Bienvenida'));
// free conversations
for (const c of JSON.parse(fs.readFileSync(R + 'talk.json'))) { c.lines.forEach(l => { add(l.npc); add(l.model); add(l.ok); (l.react || []).forEach(r => add(r[1])); }); add(c.end); }
// word gate: every lexicon entry and every surface form the gate shows
const LEX = JSON.parse(fs.readFileSync(R + 'lex.json'));
for (const k in LEX) { add(k); if (LEX[k][2]) add(LEX[k][2]); }
// city adventures and Spanish life
for (const f of ['trips.json', 'life.json']) if (fs.existsSync(R + f)) JSON.stringify(JSON.parse(fs.readFileSync(R + f)), (k, v) => { if (k === 'npc' || k === 'es' || k === 'hi') add(v); if (k === 'opts') v.forEach(o => o[1] && add(o[0])); return v; });
if (fs.existsSync(R + 'life.json')) { const LF = JSON.parse(fs.readFileSync(R + 'life.json')); LF.rooms.forEach(r => r.items.forEach(i => add(i[0]))); LF.fiestas.forEach(f => add(f.say[0])); }
// weather lines
for (const m of fs.readFileSync(ROOT + 'js/world.js', 'utf8').matchAll(/ (?:es|say): '([^']+)'/g)) add(m[1]);
// neighbourhood: news, radio, football, recipes, places
if (fs.existsSync(R + 'barrio.json')) { const BR = JSON.parse(fs.readFileSync(R + 'barrio.json'));
  for (const b of Object.values(BR.news)) for (const ed of b) for (const it of ed.items) { add(it.h + '.'); it.p.forEach(x => add(x[0])); }
  for (const r of Object.values(BR.radio)) { add(r.hi); add(r.bye); }
  Object.values(BR.football.events).forEach(e => add(e.es)); Object.values(BR.football.crowd).forEach(l => l.forEach(x => add(x[0]))); BR.football.words.forEach(x => add(x[0]));
  for (const r of BR.recipes) { add(r.es); r.ing.forEach(x => add(x[0])); r.steps.forEach(x => add(x[0])); }
  ['Madrid', 'Sevilla', 'Barcelona', 'Valencia', 'Granada'].forEach(c => add('El tiempo en ' + c + '.')); add('¡Que aproveche!');
  for (const m of fs.readFileSync(ROOT + 'js/screens/barrio.js', 'utf8').matchAll(/es: '([^']+)', nl:/g)) add(m[1]); }
// home, fiestas, postcards
if (fs.existsSync(R + 'casa.json')) { const K = JSON.parse(fs.readFileSync(R + 'casa.json'));
  K.shop.forEach(x => add(x.es)); K.react.forEach(x => add(x[0])); add(K.loteria.intro[0]); Object.values(K.loteria.prizes).forEach(p => add(p.es)); K.loteria.words.forEach(x => add(x[0]));
  add(K.uvas.intro[0]); add(K.uvas.win[0]); add(K.uvas.lose[0]); add(K.reyes.intro[0]); add(K.reyes.haba[0]); add(K.reyes.rey[0]);
  K.postal.lines.forEach(([es]) => ['Madrid', 'Sevilla', 'Barcelona', 'Valencia', 'Granada'].forEach(c => add(es.replace('{c}', c)))); }
const SAID = new URL('said.json', import.meta.url).pathname;
if (fs.existsSync(SAID)) JSON.parse(fs.readFileSync(SAID)).forEach(add);
const out = [...S].map(t => [audioKey(t), t]);
if (new Set(out.map(x => x[0])).size !== out.length) throw new Error('key collision');
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log(out.length, 'clips,', out.reduce((a, x) => a + x[1].length, 0), 'chars');
