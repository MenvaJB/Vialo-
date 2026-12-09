// Speech (es-ES TTS), sound effects (WebAudio) and voice recording.
import { get } from './store.js';
import { audioPath, speechText } from './akey.js';

const synth = window.speechSynthesis;
let voices = [];
const NOVELTY = /eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|bad news|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|albert|fred|junior|kathy|ralph/i;
const GOOD = /m[oó]nica|jorge|marisol|lucia|luc[ií]a|enrique|elvira|alvaro|[aá]lvaro|premium|enhanced|mejorad|natural|neural|google/i;

function score(v) {
  let s = 0;
  if (/^es[-_]ES/i.test(v.lang)) s += 50; else if (/^es/i.test(v.lang)) s += 20; else return -1;
  if (GOOD.test(v.name)) s += 25;
  if (NOVELTY.test(v.name)) s -= 40;
  if (v.localService) s += 5;
  return s;
}
function loadVoices() { voices = (synth?.getVoices() || []).filter(v => score(v) >= 0).sort((a, b) => score(b) - score(a)); }
if (synth) { loadVoices(); synth.addEventListener?.('voiceschanged', loadVoices); }
export const esVoices = () => voices;

function voiceFor(alt) {
  const pref = get().settings.stem;
  const main = voices.find(v => v.name === pref) || voices[0];
  if (!alt) return main;
  return voices.find(v => v !== main && /^es[-_]ES/i.test(v.lang) && !NOVELTY.test(v.name)) || main;
}

let unlocked = false;
export function unlock() {
  if (unlocked) return;
  unlocked = true;
  try { player.src = SILENT; player.play().catch(() => {}); } catch {}   // iOS: an element started inside a tap may play later without one
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth?.speak(u); } catch {}
  ctx();
}

let current = null;

/* ───── recorded voice (pre-generated clips in /audio), speech synthesis as fallback ───── */
const player = new Audio();
player.preload = 'auto';
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const blobs = new Map(), missing = new Set();
let req = 0, playEnd = null;
export const recordedVoice = () => !get().settings.stem;

async function clipUrl(text) {
  const p = audioPath(text);
  if (missing.has(p)) return null;
  if (blobs.has(p)) { const u = blobs.get(p); blobs.delete(p); blobs.set(p, u); return u; }
  try {
    const r = await fetch(p);
    if (!r.ok) { missing.add(p); return null; }
    const u = URL.createObjectURL(await r.blob());   // blob URL: no range requests through the service worker
    blobs.set(p, u);
    if (blobs.size > 60) { const [k, v] = blobs.entries().next().value; URL.revokeObjectURL(v); blobs.delete(k); }
    return u;
  } catch { return null; }
}
export function prefetchSpeech(text) { if (text && recordedVoice()) clipUrl(speechText(text)); }

function playClip(url, rate) {
  return new Promise(res => {
    playEnd?.();
    let settled = false;
    const fin = (ok) => { if (settled) return; settled = true; if (playEnd === stop) playEnd = null; res(ok); };
    const stop = () => fin(true);
    playEnd = stop;
    player.onended = () => fin(true);
    player.onerror = () => fin(false);
    player.src = url;
    player.preservesPitch = true; player.webkitPreservesPitch = true;
    player.playbackRate = rate;
    player.defaultPlaybackRate = rate;
    player.play().catch(() => fin(false));
  });
}

// alt: second speaker (other voice or lower pitch) for dialogues — only used by the synthetic voice.
export async function speak(text, { rate, alt = false, slow = false } = {}) {
  if (!text) return;
  const r = (rate || get().settings.rate) * (slow ? 0.7 : 1);
  if (recordedVoice()) {
    stopSpeech();
    const my = req;
    const url = await clipUrl(speechText(text));
    if (my !== req) return;                    // stopped or superseded while loading
    if (url && await playClip(url, Math.max(0.5, Math.min(1.6, r / 0.95)))) return;
  }
  return speakSynth(text, { r, alt });
}

function speakSynth(text, { r, alt }) {
  return new Promise(res => {
    if (!synth) return res();
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/___/g, '…'));
    const v = voiceFor(alt);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'es-ES';
    u.rate = r;
    u.pitch = alt && voiceFor(true) === voiceFor(false) ? 0.82 : 1;
    let done = false;
    const end = () => { if (!done) { done = true; current = null; res(); } };
    u.onend = end; u.onerror = end;
    setTimeout(end, 1200 + text.length * 140 / u.rate);
    current = u;
    setTimeout(() => synth.speak(u), 40);
  });
}
export function stopSpeech() { req++; try { synth?.cancel(); } catch {} try { player.pause(); } catch {} playEnd?.(); playEnd = null; }
export const speaking = () => !!current || !player.paused;

// Bind a speak button: pulses while playing.
export function speakBtn(btn, text, opts) {
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    btn.classList.add('playing');
    await speak(text, opts);
    btn.classList.remove('playing');
  });
  return btn;
}

/* ───── sound effects ───── */
let ac = null;
function ctx() {
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A(); }
  if (ac?.state === 'suspended') ac.resume();
  return ac;
}
function tone(freq, at, dur, { type = 'sine', vol = 0.18, glide } = {}) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + at;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
// Marimba-ish: fundamental + soft octave partial.
const mar = (f, at, d = 0.32, v = 0.16) => { tone(f, at, d, { vol: v }); tone(f * 4, at, d * 0.35, { vol: v * 0.18 }); };
export function sfx(name) {
  if (!get().settings.sfx) return;
  try {
    switch (name) {
      case 'tap': tone(880, 0, 0.05, { type: 'triangle', vol: 0.05 }); break;
      case 'ok': mar(784, 0); mar(1175, 0.09, 0.42); break;
      case 'combo': mar(784, 0); mar(988, 0.07); mar(1319, 0.14, 0.5); break;
      case 'bad': tone(220, 0, 0.22, { type: 'triangle', vol: 0.12, glide: 160 }); tone(165, 0.08, 0.26, { type: 'sine', vol: 0.1 }); break;
      case 'match': mar(1047, 0, 0.2, 0.1); break;
      case 'done': [523, 659, 784, 1047, 1319].forEach((f, i) => mar(f, i * 0.085, 0.55, 0.13)); break;
      case 'flip': tone(520, 0, 0.08, { type: 'triangle', vol: 0.06, glide: 760 }); break;
      case 'tick': tone(1400, 0, 0.03, { type: 'square', vol: 0.025 }); break;
      case 'streak': [392, 523, 659, 784, 1047].forEach((f, i) => mar(f, i * 0.11, 0.6, 0.14)); break;
    }
  } catch {}
}

/* ───── recording (self-assessed speaking) ───── */
export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
export async function startRecording(onLevel) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  let raf = 0;
  const a = ctx();
  if (a && onLevel) {
    const src = a.createMediaStreamSource(stream), an = a.createAnalyser();
    an.fftSize = 256; src.connect(an);
    const buf = new Uint8Array(an.frequencyBinCount);
    const loop = () => { an.getByteTimeDomainData(buf); let m = 0; for (const x of buf) m = Math.max(m, Math.abs(x - 128)); onLevel(m / 128); raf = requestAnimationFrame(loop); };
    loop();
  }
  rec.start();
  return () => new Promise(res => {
    rec.onstop = () => { cancelAnimationFrame(raf); stream.getTracks().forEach(t => t.stop()); res(URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || 'audio/mp4' }))); };
    rec.stop();
  });
}
export function playUrl(url) {
  return new Promise(res => { const a = new Audio(url); a.onended = res; a.onerror = res; a.play().catch(res); });
}
