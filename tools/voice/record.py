# Records every Spanish string with Kokoro (ef_dora 62% + if_sara 23% + af_nicole 15%, speed 0.92) → AAC .m4a, 24 kHz mono.
import sys; sys.path.insert(0, "."); from onset import soften, declick, vowel_start
SOFT_START = lambda t: (t.lstrip("¡¿\"«“—-.… ")[:1] or " ").lower() in set("aeiouáéíóúhylmnr")
import json, os, sys, time, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from kokoro_onnx import Kokoro
LIST, OUT = sys.argv[1], sys.argv[2]
part, parts = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, 1)
k = Kokoro("kokoro-v1.0.onnx", "voices-v1.0.bin")
voice = k.get_voice_style("ef_dora") * 0.62 + k.get_voice_style("if_sara") * 0.23 + k.get_voice_style("af_nicole") * 0.15
items = json.load(open(LIST))[part::parts]
if len(sys.argv) > 6: items = items[int(sys.argv[5]):int(sys.argv[6])]
pool = ThreadPoolExecutor(2)
def enc(a, path):
    tmp = path + ".tmp.m4a"
    p = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", "24000", "-ac", "1", "-i", "-",
                        "-af", "highpass=f=60,equalizer=f=220:t=q:w=1:g=1.5,equalizer=f=3000:t=q:w=1.2:g=1.5,highshelf=f=7000:g=-2.5,deesser=i=0.4", "-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart", tmp], input=a.tobytes())
    if p.returncode == 0: os.replace(tmp, path)
def trim(a, sr=24000):
    e = np.abs(a) > 0.01
    if not e.any(): return a
    i, j = np.argmax(e), len(a) - np.argmax(e[::-1])
    a = a[max(0, i - int(sr * .04)): min(len(a), j + int(sr * .08))]
    rms = np.sqrt(np.mean(a ** 2)) or 1
    a = a * min(0.1 / rms, 0.85 / (np.abs(a).max() or 1))           # ≈ -20 dBFS RMS, no clipping
    fade = int(sr * .01); a[:fade] *= np.linspace(0, 1, fade); a[-fade:] *= np.linspace(1, 0, fade)
    return np.concatenate([np.zeros(int(sr * .05), np.float32), a.astype(np.float32), np.zeros(int(sr * .05), np.float32)])
t0, done, secs = time.time(), 0, 0
for key, text in items:
    path = f"{OUT}/{key[:2]}/{key}.m4a"
    if os.path.exists(path): continue
    os.makedirs(os.path.dirname(path), exist_ok=True)
    try:
        a, sr = k.create(text, voice=voice, speed=0.92, lang="es")
    except Exception as e:
        print("ERR", key, text[:60], e, flush=True); continue
    a = trim(np.asarray(a, np.float32)); a = (soften(a) if vowel_start(text) or text.lstrip("¡¿\"«“—-.… ")[:1].lower() == "y" else declick(a) if SOFT_START(text) else a); secs += len(a) / 24000
    pool.submit(enc, a, path)
    done += 1
    if done % 200 == 0: print(f"{done}/{len(items)} {time.time()-t0:.0f}s audio={secs:.0f}s", flush=True)
pool.shutdown(wait=True)
print("DONE", done, f"{time.time()-t0:.0f}s", flush=True)
