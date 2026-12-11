// Word gate: before a step shows Spanish text, every word in it must already have been taught.
// Pure functions (no DOM), shared by the app and the build/check scripts.

// Tokens of a Spanish text. Names (capitalised mid-sentence) are flagged; Dutch quotes and numbers are skipped.
export function tokenize(text) {
  const out = [];
  const t = String(text).replace(/'[^']*'/g, ' ').replace(/[—–→=+]/g, ' ');
  let start = true;
  for (const raw of t.split(/\s+/)) {
    if (!raw) continue;
    const lead = raw.replace(/^[¿¡"«“(]+/, '');
    const surf = lead.replace(/[.,!?;:"»”…)]+$/, '');
    const endsSent = /[.!?…]["»”)]*$/.test(raw);
    if (surf && !/^\d+([.,:]\d+)*(h|€|%|º|ª)?$/.test(surf) && /[a-záéíóúüñ]/i.test(surf)) {
      const key = surf.toLowerCase().replace(/(\w)-(?=\w)/g, '$1');
      out.push({ surf, key, cap: /^[A-ZÁÉÍÓÚÑ]/.test(surf), start: start || /^[¿¡«"“(]/.test(raw) });
    }
    start = endsSent || /:$/.test(raw);
  }
  return out;
}

// Same word for learning purposes: plural -s/-es and -o/-a endings.
export function variants(t) {
  const v = [t];
  if (/es$/.test(t)) v.push(t.slice(0, -2));
  if (/s$/.test(t)) v.push(t.slice(0, -1));
  for (const x of v.slice()) { if (/a$/.test(x)) v.push(x.slice(0, -1) + 'o'); if (/o$/.test(x)) v.push(x.slice(0, -1) + 'a'); }
  return v;
}

export const lexKey = (es) => String(es).toLowerCase().replace(/[¿?¡!.,;:"«»“”…]/g, '').replace(/\s+/g, ' ').trim();

// Words of an entry ("buenos días" → buenos, días) — what the learner knows after seeing it.
export const entryTokens = (es) => tokenize(es).map(x => x.key);

// Which lexicon entries must be taught before `texts` can be shown?
// known: Set of token keys; lex: { key: [nl, note?] }. Returns [{ es, nl, note }] in order of first use.
export function needs(texts, known, lex) {
  const out = [], seen = new Set();
  const isKnown = (k) => variants(k).some(v => known.has(v) || seen.has(v));
  for (const text of texts) {
    const T = tokenize(text);
    for (let i = 0; i < T.length; i++) {
      const tk = T[i];
      if (tk.cap && !tk.start) continue;                 // a name
      if (isKnown(tk.key)) continue;
      // longest phrase in the lexicon that covers this word (e.g. "me llamo", "buenos días")
      let hit = null;
      for (let n = Math.min(4, T.length); n >= 2 && !hit; n--)
        for (let a = Math.max(0, i - n + 1); a <= i && a + n <= T.length && !hit; a++) {
          const k = T.slice(a, a + n).map(x => x.key).join(' ');
          if (lex[k]) hit = { k, a, n };
        }
      let k = hit?.k;
      if (!k) k = variants(tk.key).find(v => lex[v]);
      if (!k) continue;                                  // a name at sentence start, or not a real word
      if (seen.has(k)) continue;
      seen.add(k);
      const toks = hit ? T.slice(hit.a, hit.a + hit.n) : [tk];
      toks.forEach(x => seen.add(x.key));
      const [nl, note, disp] = lex[k];
      const es = disp || (hit ? toks.map(x => x.surf).join(' ') : tk.surf);
      out.push({ es: disp ? es : es.replace(/^./, c => (toks[0].start || !toks[0].cap) ? c.toLowerCase() : c), nl, note });
      if (hit) i = Math.max(i, hit.a + hit.n - 1);
    }
  }
  return out;
}

// Spanish text a step shows (deliberately wrong grammar options are left out).
export function stepTexts(step) {
  const T = [];
  if (step.kind === 'lesson') {
    const l = step.l;
    (l.tip?.ex || []).forEach(e => T.push(e[0]));
    (l.sents || []).forEach(s => T.push(s[0]));
    (l.gram || []).forEach(g => T.push(g[0].replace('___', g[1])));
  } else if (step.kind === 'dlg') step.d.lines.forEach(L => { T.push(L.npc); L.opts.forEach(o => T.push(o[0])); });
  else if (step.kind === 'story') step.st.lines.forEach(L => T.push(L[0]));
  else if (step.kind === 'speak') step.sp.items.forEach(it => { if (it.q) T.push(it.q); T.push(it.es); });
  return T;
}
