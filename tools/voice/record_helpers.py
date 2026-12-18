# Pre-records every Spanish string with Kokoro (ef_dora 75% + af_heart 25%) → AAC .m4a, 24 kHz mono.
import sys; sys.path.insert(0, "."); from onset import soften, declick, vowel_start
SOFT_START = lambda t: (t.lstrip("¡¿\"«“—-.… ")[:1] or " ").lower() in set("aeiouáéíóúhylmnr")
import json, os, sys, time, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from kokoro_onnx import Kokoro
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
