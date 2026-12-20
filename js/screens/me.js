// Ik: progress, activity, skills and settings.
import { engine, setEngine, hasNative } from '../asr.js';
import { h, dayKey, toast } from '../util.js';
import { icon } from '../icons.js';
import { get, setSetting, setProfile, exportCode, importCode, reset } from '../store.js';
import { total } from '../srs.js';
import { esVoices, speak, sfx } from '../audio.js';
import { C } from '../content.js';
import { root, tab, applyTheme, VERSION } from '../app.js';
import { runSession } from './run.js';
import { currentUnit } from './home.js';
import { LEVELS } from '../tiles.js';
import { CITY, passport } from '../spain.js';

const seg = (opts, val, on) => {
  const el = h('div', { class: 'seg' });
  const draw = (v) => el.replaceChildren(...opts.map(([k, l]) => h('button', { class: k === v ? 'on' : '', onclick: (e) => { e.stopPropagation(); sfx('tap'); on(k); draw(k); } }, l)));
  draw(val); return el;
};
const sw = (val, on) => { const el = h('button', { class: 'switch' + (val ? ' on' : ''), role: 'switch', 'aria-checked': String(!!val) }); el.onclick = (e) => { e.stopPropagation(); val = !val; el.classList.toggle('on', val); sfx('tap'); on(val); }; return el; };
const row = (ic, title, sub, right, onclick) => h(onclick ? 'button' : 'div', { class: 'li', onclick }, h('span', { class: 'lic' }, icon(ic)), h('div', { class: 'grow' }, title, sub ? h('small', null, sub) : null), right || null);

export function meScreen() {
  const S = get(), st = S.streak, set = S.settings;
  const name = S.profile?.name || 'Jij';
  const cp = C().plan[currentUnit()];
  const mins = Math.round(Object.values(S.days).reduce((a, d) => a + d.sec, 0) / 60);

  // 15 weeks of activity, Monday-first columns.
  const cells = [];
  const now = new Date(); const dow = (now.getDay() + 6) % 7;
  const start = new Date(now.getTime() - (14 * 7 + dow) * 864e5);
  for (let i = 0; i < 15 * 7; i++) {
    const d = new Date(start.getTime() + i * 864e5); const k = dayKey(d);
    const xp = S.days[k]?.xp || 0;
    cells.push(h('i', { class: (xp > 150 ? 'l3' : xp > 60 ? 'l2' : xp > 0 ? 'l1' : '') + (k === dayKey() ? ' today' : ''), style: d > now ? { visibility: 'hidden' } : null, title: k }));
  }
  const sk = S.skills;
  const skills = [['vocab', 'Woorden', 'var(--saffron)'], ['listening', 'Luisteren', 'var(--teal)'], ['speaking', 'Spreken', 'var(--terra)'], ['grammar', 'Grammatica', 'var(--cobalt)'], ['writing', 'Schrijven', 'var(--plum)']]
    .map(([k, l, c]) => { const [ok, n] = sk[k] || [0, 0]; const p = n ? Math.round(ok / n * 100) : 0;
      return h('div', { class: 'skill', style: { '--c': c } }, h('span', null, l), h('div', { class: 'bar' }, h('b', { style: { width: p + '%' } })), h('em', null, n ? p + '%' : '–')); });

  const voices = esVoices();
  const vsel = h('select', { style: { maxWidth: '150px', border: 0, background: 'var(--bg2)', borderRadius: '10px', padding: '8px', fontWeight: 700 },
    onchange: (e) => { setSetting('stem', e.target.value); speak('Hola, ¿qué tal? Soy tu voz en español.'); } },
    h('option', { value: '' }, 'Lucía (Vialo)'), voices.map(v => h('option', { value: v.name, selected: v.name === set.stem }, v.name.replace(/\s*\(.*\)/, ''))));

  const body = h('div', { class: 'stagger' },
    h('header', { class: 'band band-s me-band' }, h('div', { class: 'band-row', style: { alignItems: 'center' } }, h('div', { class: 'avatar' }, name[0].toUpperCase()),
      h('div', { class: 'grow' }, h('h1', { class: 'band-t' }, name), h('div', { class: 'band-es' }, `${cp.lvl} · ${LEVELS[cp.lvl].name} · en ${CITY[cp.lvl]}`)))),
    h('div', { class: 'kpis' },
      kpi('flame', 'var(--terra)', 'var(--terra-l)', st.count, 'dagen op rij'),
      kpi('book', 'var(--cobalt)', 'var(--cobalt-l)', total(), 'in je geheugen'),
      kpi('bolt', 'var(--saffron-d)', 'var(--saffron-l)', S.xp, 'XP totaal'),
      kpi('snow', 'var(--cobalt)', 'var(--cobalt-l)', st.freezes, 'rustdagen')),
    h('div', { class: 'section-t' }, h('h2', null, 'Jouw reis door Spanje')),
    passport(cp.lvl),
    h('div', { class: 'section-t' }, h('h2', null, 'Activiteit'), h('span', { class: 'eyebrow' }, mins + ' min')),
    h('div', { class: 'heat' }, cells),
    h('div', { class: 'section-t' }, h('h2', null, 'Vaardigheden')),
    h('div', { class: 'skills mes' }, skills),
    h('div', { class: 'section-t' }, h('h2', null, 'Instellingen')),
    h('div', { class: 'list' },
      row('moon', 'Weergave', null, seg([['auto', 'Auto'], ['light', 'Licht'], ['dark', 'Donker']], set.theme, v => { setSetting('theme', v); applyTheme(); })),
      row('target', 'Dagdoel', null, seg([[5, '5'], [10, '10'], [15, '15'], [20, '20']], S.profile?.goal || 10, v => setProfile({ goal: v }))),
      row('me', 'Spaanse aanspreekvorm', null, seg([['m', 'Bienvenido'], ['f', 'Bienvenida']], S.profile?.g, v => setProfile({ g: v }))),
      row('snail', 'Spreektempo', null, seg([[0.8, 'Rustig'], [0.95, 'Normaal'], [1.08, 'Vlot']], set.rate, v => { setSetting('rate', v); speak('Así suena mi voz.'); })),
      hasNative() ? row('mic', 'Uitspraakcheck', null, seg([['native', 'Snel'], ['whisper', 'Op toestel']], engine(), v => setEngine(v))) : null,
      row('voice', 'Stem', null, vsel),
      row('speaker', 'Automatisch voorlezen', null, sw(set.autoplay, v => setSetting('autoplay', v))),
      row('sparkle', 'Geluidjes', null, sw(set.sfx, v => setSetting('sfx', v)))),
    set.stem && h('p', { class: 'muted', style: { padding: '12px 26px 0', fontSize: '13.5px', fontWeight: 600 } },
      'Tip voor iPhone: Instellingen › Toegankelijkheid › Gesproken materiaal › Stemmen › Spaans (Spanje) › download “Mónica (Verbeterd)”. Dat klinkt veel natuurlijker.'),
    h('div', { class: 'section-t' }, h('h2', null, 'Jouw gegevens')),
    h('div', { class: 'list' },
      row('me', 'Naam', name, icon('next'), () => { const n = prompt('Hoe heet je?', S.profile?.name || ''); if (n != null) { setProfile({ name: n.trim().slice(0, 20) }); tab('me'); } }),
      row('download', 'Back-up kopiëren', 'Voor een ander toestel', icon('next'), async () => {
        const code = exportCode();
        try { await navigator.clipboard.writeText(code); toast('Gekopieerd. Bewaar hem in je Notities.'); }
        catch { prompt('Kopieer deze code:', code); }
      }),
      row('upload', 'Back-up terugzetten', null, icon('next'), () => {
        const c = prompt('Plak je back-upcode:'); if (!c) return;
        try { importCode(c); toast('Teruggezet'); tab('home'); } catch { toast('Die code werkt niet'); }
      }),
      row('trash', 'Opnieuw beginnen', 'Wist al je voortgang', icon('next'), () => { if (confirm('Alles wissen en opnieuw beginnen?')) { reset(); location.reload(); } })),
    h('p', { class: 'muted', style: { padding: '12px 26px 0', fontSize: '13.5px', fontWeight: 600 } },
      installed()
        ? 'Je voortgang staat veilig op dit toestel. Maak af en toe een back-up als je van telefoon wisselt.'
        : 'Zet Vialo op je beginscherm (Safari: deel-knop › Zet op beginscherm), dan blijft je voortgang altijd bewaard. Anders kan de browser hem na een tijdje wissen.'),
    h('div', { class: 'section-t' }, h('h2', null, 'App')),
    h('div', { class: 'list' },
      row('sparkle', 'Tekeningen bekijken', 'Zo zie je ze bij een nieuw woord', icon('next'), () => runSession(root, { kind: 'game', onExit: () => tab('me'),
        queue: [['el perro', 'de hond'], ['el pan', 'het brood'], ['la casa', 'het huis'], ['el coche', 'de auto']].map(([es, nl]) => ({ type: 'intro', item: { es, nl, k: 'w:' + es, kind: 'w' } })) })),
      row('download', 'App bijwerken', 'Nu: versie ' + VERSION, icon('next'), async () => {
        toast('Bijwerken…');
        try {
          const r = await navigator.serviceWorker?.getRegistration();
          await r?.update();
          for (const k of await caches.keys()) if (k.startsWith('vialo2-')) await caches.delete(k);
        } catch {}
        location.reload();
      })),
    h('p', { class: 'center faint', style: { padding: '20px', fontSize: '12.5px', fontWeight: 600 } }, 'Vialo ' + VERSION + ' · Spaans uit Spanje · ', h('a', { href: 'klassiek/', style: { color: 'inherit' } }, 'oude versie')));
  return h('div', { class: 'screen enter' }, h('div', { class: 'scroll' }, body));
}
function kpi(ic, c, bg, val, label) {
  return h('div', { class: 'kpi' }, h('div', { class: 'ki', style: { background: bg, color: c } }, icon(ic)), h('div', null, h('b', null, val), h('span', null, label)));
}

const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
