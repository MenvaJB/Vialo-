/* Automatic speech check.
   Engine 1: the browser's own recogniser (Web Speech API, es-ES) — live, fast.
   Engine 2: Whisper-tiny running on the device (transformers.js + ONNX/wasm), used when
   engine 1 is missing or refuses. Everything for engine 2 is self-hosted in /vendor/asr. */

const KEY = 'vialo.asr';
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const BASE = new URL('../vendor/asr/', import.meta.url).href;
export const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

let pref = null;
try { pref = localStorage.getItem(KEY); } catch {}

/** 'native' | 'whisper' */
export function engine() {
  if (pref === 'whisper' || !SR) return 'whisper';
  return 'native';
}
export function setEngine(e) { pref = e; try { e ? localStorage.setItem(KEY, e) : localStorage.removeItem(KEY); } catch {} }
export const hasNative = () => !!SR;

/* ───── engine 1: Web Speech API ───── */
/** Starts listening. Returns { stop(), done: Promise<string[]> } — done resolves with candidate
    transcripts (best first) or rejects with an Error whose .code is the recogniser's error. */
export function listenNative({ onInterim } = {}) {
  const r = new SR();
  r.lang = 'es-ES';
  r.interimResults = true;
  r.maxAlternatives = 5;
  r.continuous = false;
  let finals = [], interim = '', settled = false, error = null;
  const done = new Promise((res, rej) => {
    r.onresult = (e) => {
      interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finals.push([...res].map(a => a.transcript));
        else interim += res[0].transcript;
      }
      onInterim?.(finals.map(f => f[0]).join(' ') + ' ' + interim);
    };
    r.onerror = (e) => { error = e.error || 'error'; };
    r.onend = () => {
      if (settled) return; settled = true;
      if (!finals.length && interim) finals.push([interim]);
      if (finals.length) {
        // combine: alternatives of a single final segment, otherwise the joined best path
        const out = finals.length === 1 ? finals[0] : [finals.map(f => f[0]).join(' ')];
        res(out.map(s => s.trim()).filter(Boolean));
      } else if (error && error !== 'no-speech' && error !== 'aborted') {
        const err = new Error(error); err.code = error; rej(err);
      } else res([]);
    };
  });
  r.start();
  return { stop: () => { try { r.stop(); } catch {} }, abort: () => { try { r.abort(); } catch {} }, done };
}

/* ───── engine 2: Whisper on-device ───── */
let pipe = null, loading = null;
const listeners = new Set();
let progress = 0;
export const modelProgress = () => progress;
export function onModelProgress(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function loadWhisper() {
  if (pipe) return Promise.resolve(pipe);
  if (loading) return loading;
  loading = (async () => {
    const T = await import(LIB);
    const { env, pipeline } = T;
    env.allowRemoteModels = false;
    env.allowLocalModels = true;
    env.localModelPath = new URL(BASE + 'models/').pathname;   // must be a path, not a full URL
    env.useBrowserCache = true;
    env.backends.onnx.wasm.wasmPaths = { mjs: BASE + 'ort-wasm-simd-threaded.mjs', wasm: BASE + 'ort-wasm-simd-threaded.wasm' };
    env.backends.onnx.wasm.numThreads = 1;
    const files = {};
    pipe = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
      dtype: 'q8', device: 'wasm',
      progress_callback: (p) => {
        if (p.status === 'progress' && p.total) {
          files[p.file] = [p.loaded, p.total];
          let l = 0, t = 0; for (const [a, b] of Object.values(files)) { l += a; t += b; }
          progress = Math.min(0.99, l / Math.max(t, 4e7));
          listeners.forEach(f => f(progress));
        }
      },
    });
    progress = 1; listeners.forEach(f => f(1));
    return pipe;
  })();
  loading.catch(() => { loading = null; });
  return loading;
}

/** Decode a recorded blob and resample to 16 kHz mono Float32. */
export async function toPCM16k(blob) {
  const buf = await blob.arrayBuffer();
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC();
  let audio;
  try { audio = await new Promise((res, rej) => { const p = ac.decodeAudioData(buf, res, rej); p?.then?.(res, rej); }); }
  finally { ac.close?.(); }
  const len = Math.max(1, Math.ceil(audio.duration * 16000));
  const off = new OfflineAudioContext(1, len, 16000);
  const src = off.createBufferSource(); src.buffer = audio; src.connect(off.destination); src.start();
  const out = await off.startRendering();
  return out.getChannelData(0);
}

export async function transcribe(pcm) {
  const p = await loadWhisper();
  // silence check — avoid Whisper hallucinating on empty input
  let peak = 0; for (let i = 0; i < pcm.length; i += 4) peak = Math.max(peak, Math.abs(pcm[i]));
  if (peak < 0.02) return '';
  // normalise loudness a little
  const g = Math.min(4, 0.6 / peak);
  if (g > 1.05) { const c = new Float32Array(pcm.length); for (let i = 0; i < pcm.length; i++) c[i] = pcm[i] * g; pcm = c; }
  const r = await p(pcm, { language: 'spanish', task: 'transcribe' });
  return (r?.text || '').trim();
}

/* ───── scoring ───── */
const NUM = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciseis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte'];
const TENS = { 30: 'treinta', 40: 'cuarenta', 50: 'cincuenta', 60: 'sesenta', 70: 'setenta', 80: 'ochenta', 90: 'noventa', 100: 'cien' };
function numWord(n) {
  if (n <= 20) return NUM[n];
  if (n < 30) return 'veinti' + NUM[n - 20];
  if (TENS[n]) return TENS[n];
  if (n < 100) return TENS[n - n % 10] + ' y ' + NUM[n % 10];
  return String(n);
}
export function words(s) {
  return String(s || '').toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\b(\d{1,3})\b/g, (_, d) => ' ' + numWord(+d) + ' ')
    .replace(/[^a-zñ0-9\s]/g, ' ')
    .split(/\s+/).filter(Boolean);
}
function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length; if (!m || !n) return m || n;
  let prev = Array.from({ length: n + 1 }, (_, j) => j), cur = new Array(n + 1);
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    [prev, cur] = [cur, prev];
  }
  return prev[n];
}
// sounds that Spanish (Spain) merges or that recognisers mix up
const soft = (w) => w.replace(/v/g, 'b').replace(/h/g, '').replace(/ll/g, 'y').replace(/z/g, 'c');
export function sim(a, b) {
  if (a === b) return 1;
  a = soft(a); b = soft(b);
  if (a === b) return 0.98;
  return 1 - lev(a, b) / Math.max(a.length, b.length);
}
const OK = 0.74;
const eq = (a, b) => {
  if (Math.min(a.length, b.length) <= 2) return a === b || soft(a) === soft(b);   // short words: exact
  return sim(a, b) >= OK;
};

/** Aligns heard words to target words. Returns { hit: bool[] per target word, ratio } */
export function align(target, heard) {
  const T = words(target), H = words(heard);
  const n = T.length, m = H.length;
  if (!n) return { T, hit: [], ratio: 0 };
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  const bp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    let best = dp[i - 1][j], how = 'skipT';
    if (dp[i][j - 1] > best) { best = dp[i][j - 1]; how = 'skipH'; }
    if (eq(T[i - 1], H[j - 1]) && dp[i - 1][j - 1] + 1 > best) { best = dp[i - 1][j - 1] + 1; how = 'm'; }
    if (i > 1 && eq(T[i - 2] + T[i - 1], H[j - 1]) && dp[i - 2][j - 1] + 2 > best) { best = dp[i - 2][j - 1] + 2; how = 'mT'; }   // "perrocome"
    if (j > 1 && eq(T[i - 1], H[j - 2] + H[j - 1]) && dp[i - 1][j - 2] + 1 > best) { best = dp[i - 1][j - 2] + 1; how = 'mH'; }   // "a donde" → adónde
    dp[i][j] = best; bp[i][j] = how;
  }
  const hit = new Array(n).fill(false);
  let i = n, j = m;
  while (i > 0 && j > 0) {
    const how = bp[i][j];
    if (how === 'm') { hit[i - 1] = true; i--; j--; }
    else if (how === 'mT') { hit[i - 1] = hit[i - 2] = true; i -= 2; j--; }
    else if (how === 'mH') { hit[i - 1] = true; i--; j -= 2; }
    else if (how === 'skipH') j--;
    else i--;
  }
  return { T, hit, ratio: hit.filter(Boolean).length / n };
}

/** How much must be right: short phrases must be complete, longer ones allow one slip per ~5 words. */
export const passMark = (n) => n <= 3 ? 1 : n <= 5 ? 0.8 : 0.78;

/** Best verdict over all acceptable forms and all recogniser candidates. */
export function judge(forms, heardList, slack = 0) {
  let best = null;
  for (const f of forms) for (const hd of (heardList.length ? heardList : [''])) {
    const a = align(f, hd);
    if (!best || a.ratio > best.ratio) best = { ...a, form: f, heard: hd };
  }
  best.pass = best.ratio >= passMark(best.T.length) - (best.T.length > 3 ? slack : 0);
  best.perfect = best.ratio === 1;
  return best;
}

/** Display tokens of the target, each flagged hit/miss (keeps punctuation & accents for display). */
export function markup(form, hit) {
  const raw = form.replace(/\(.*?\)/g, ' ').split(/\s+/).filter(Boolean);
  const out = []; let k = 0;
  for (const r of raw) {
    const n = words(r).length;               // a display token may hold 0..n scoring words
    const hs = hit.slice(k, k + n); k += n;
    out.push({ text: r, ok: n === 0 ? null : hs.every(Boolean) });
  }
  return out;
}
