// Sounds of the street, made on the phone (no recordings): waves at the sea, rain, cicadas on summer days,
// crickets at night and now and then a distant church bell. Soft, and only on the Mi vida screen.
import { skyPhase, weather } from './world.js';

let ac = null, master = null, nodes = [], timers = [], on = false;
const SEA = ['Barcelona', 'Valencia'];

function noise(seconds = 2, brown = false) {
  const n = ac.sampleRate * seconds, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
  const s = ac.createBufferSource(); s.buffer = b; s.loop = true; return s;
}
const gainNode = (v) => { const g = ac.createGain(); g.gain.value = v; return g; };
const keep = (...n) => nodes.push(...n);

function waves() {
  const src = noise(4, true), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650;
  const g = gainNode(0.0), lfo = ac.createOscillator(), lg = gainNode(0.22);
  lfo.frequency.value = 0.09; lfo.connect(lg); lg.connect(g.gain); g.gain.value = 0.26;
  src.connect(lp); lp.connect(g); g.connect(master); src.start(); lfo.start(); keep(src, lfo);
}
function rain(heavy) {
  const src = noise(3), hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
  const bp = ac.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 6000;
  const g = gainNode(heavy ? 0.16 : 0.1); src.connect(hp); hp.connect(bp); bp.connect(g); g.connect(master); src.start(); keep(src);
}
function cicadas() {
  const src = noise(2), bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 6;
  const am = ac.createGain(); am.gain.value = 0; const mod = ac.createOscillator(); mod.type = 'square'; mod.frequency.value = 42;
  const mg = gainNode(0.5); mod.connect(mg); mg.connect(am.gain);
  const swell = gainNode(0.0); const s2 = ac.createOscillator(); s2.frequency.value = 0.07; const sg = gainNode(0.08); s2.connect(sg); sg.connect(swell.gain); swell.gain.value = 0.17;
  src.connect(bp); bp.connect(am); am.connect(swell); swell.connect(master); src.start(); mod.start(); s2.start(); keep(src, mod, s2);
}
function cricket() {
  const t = ac.currentTime;
  for (let k = 0; k < 3; k++) {
    const o = ac.createOscillator(), g = gainNode(0); o.frequency.value = 4400 + Math.random() * 300;
    o.connect(g); g.connect(master);
    const s = t + k * 0.09; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.04, s + 0.01); g.gain.linearRampToValueAtTime(0, s + 0.06);
    o.start(s); o.stop(s + 0.08);
  }
}
function bell() {
  const t = ac.currentTime, f = 196 + Math.random() * 30;
  [[0.5, .5], [1, 1], [1.19, .6], [1.5, .45], [2, .35], [2.52, .2], [3, .12]].forEach(([r, v]) => {
    const o = ac.createOscillator(), g = gainNode(0); o.frequency.value = f * r; o.connect(g); g.connect(master);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 * v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 5 / r);
    o.start(t); o.stop(t + 6);
  });
}
function every(ms, jitter, fn) {
  const tick = () => { if (!on) return; fn(); timers.push(setTimeout(tick, ms + Math.random() * jitter)); };
  timers.push(setTimeout(tick, Math.random() * jitter + 800));
}

export function startAmbient(city) {
  if (on) return;
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ac ||= new A(); ac.resume?.();
  on = true; nodes = []; timers = [];
  master = gainNode(0); master.connect(ac.destination);
  master.gain.linearRampToValueAtTime(0.9, ac.currentTime + 2.5);
  const now = new Date(), ph = skyPhase(now), w = weather(city, now), m = now.getMonth();
  if (SEA.includes(city)) waves();
  if (w.type === 'rain' || w.type === 'storm') rain(w.type === 'storm');
  else if ((ph === 'day' || ph === 'dusk') && m >= 5 && m <= 8 && city !== 'Barcelona') cicadas();
  if (ph === 'night' && w.type !== 'rain' && w.type !== 'storm' && m >= 3 && m <= 9) every(900, 1400, cricket);
  if (ph !== 'night') every(38000, 30000, bell);
}
export function stopAmbient() {
  if (!on) return;
  on = false; timers.forEach(clearTimeout); timers = [];
  const m = master, n = nodes; nodes = [];
  try { m.gain.cancelScheduledValues(ac.currentTime); m.gain.setValueAtTime(m.gain.value, ac.currentTime); m.gain.linearRampToValueAtTime(0, ac.currentTime + 0.6); } catch {}
  setTimeout(() => { n.forEach(x => { try { x.stop(); } catch {} }); try { m.disconnect(); } catch {} }, 700);
}
export const ambientOn = () => on;
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAmbient(); });

// For checking the mix: render some seconds of the chosen sounds without speakers.
export async function renderPreview(kinds, seconds = 12) {
  const prev = [ac, master, on]; ac = new OfflineAudioContext(1, 44100 * seconds, 44100); master = gainNode(0.9); master.connect(ac.destination); on = true; nodes = [];
  const F = { waves, rain: () => rain(false), storm: () => rain(true), cicadas };
  kinds.forEach(k => F[k] ? F[k]() : null);
  if (kinds.includes('bell')) bell();
  if (kinds.includes('crickets')) { const base = ac.currentTime; for (let i = 0; i < seconds; i++) { const o = ac; void o; } for (let t = 0.5; t < seconds; t += 1.3) { const save = ac.currentTime; cricketAt(t); } }
  const buf = await ac.startRendering(); [ac, master, on] = prev; return buf.getChannelData(0);
}
function cricketAt(t0) {
  for (let k = 0; k < 3; k++) {
    const o = ac.createOscillator(), g = gainNode(0); o.frequency.value = 4400 + Math.random() * 300; o.connect(g); g.connect(master);
    const s = t0 + k * 0.09; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.04, s + 0.01); g.gain.linearRampToValueAtTime(0, s + 0.06); o.start(s); o.stop(s + 0.08);
  }
}
