// Choose best variant per flagged clip; copy winners over out7. node pick7.mjs flag7.json qv.jsonl ../tts/outv ../tts/out7
import fs from 'fs';
const [flagF, qvF, vdir, out] = process.argv.slice(2);
const flag = JSON.parse(fs.readFileSync(flagF));
const qv = new Map();
for (const l of fs.readFileSync(qvF, 'utf8').split('\n').filter(Boolean)) { const [kv, , heard, s] = JSON.parse(l); qv.set(kv, [s, heard]); }
const st = x => x.replace(/^[¡¿"«“—\-.… ]+/, '').toLowerCase();
const PREF = [3, 2, 0, 4, 1]; // tie-break: closest to the chosen voice first
let changed = 0, better = 0, still = [];
const log = [];
for (const [k, t, heard, s0] of flag) {
  const bad = h => /^[aeiouáéíóúh]/.test(st(t)) && /^[gck]/.test(st(h)) && !/^[gck]/.test(st(t).replace(/^h/, ''));
  let best = null, bs = bad(heard) ? s0 - 0.5 : s0;
  for (const v of PREF) {
    const r = qv.get(`${k}/v${v}`); if (!r) continue;
    const sc = bad(r[1]) ? r[0] - 0.5 : r[0];
    if (sc > bs + 0.001) { bs = sc; best = v; }
  }
  if (best != null) {
    const dst = `${out}/${k.slice(0, 2)}/${k}.m4a`, bak = `${vdir}/${k}/orig.m4a`;
    if (!fs.existsSync(bak)) fs.copyFileSync(dst, bak);
    fs.copyFileSync(`${vdir}/${k}/v${best}.m4a`, dst);
    changed++; if (bs >= 0.99) better++;
    log.push([k, t, s0, best, bs]);
  } else if (s0 < 0.5) still.push([k, t, heard, s0]);
}
fs.writeFileSync('pick7.log.json', JSON.stringify({ log, still }));
console.log({ flagged: flag.length, replaced: changed, nowPerfect: better, stillLow: still.length });
