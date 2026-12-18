# Re-render flagged clips in several variants → outv/<key>/v<n>.m4a (same voice, same mastering as gen5).
# usage: venv/bin/python gen6.py FLAG.json outv
import sys; sys.path.insert(0, ".")
import json, os, numpy as np, importlib.util
from onset import soften, declick, vowel_start
from kokoro_onnx import Kokoro
spec = importlib.util.spec_from_file_location("g5h", "record_helpers.py"); g5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(g5)
FLAG, OUT = sys.argv[1], sys.argv[2]
k = Kokoro("kokoro-v1.0.onnx", "voices-v1.0.bin")
st = {n: k.get_voice_style(n) for n in ("ef_dora", "if_sara", "af_nicole")}
mixB = st["ef_dora"] * 0.62 + st["if_sara"] * 0.23 + st["af_nicole"] * 0.15
mixS = st["ef_dora"] * 0.50 + st["if_sara"] * 0.35 + st["af_nicole"] * 0.15
def onset(a, text, soft=True):
    if not soft: return declick(a)
    return soften(a) if vowel_start(text) or text.lstrip("¡¿\"«“—-.… ")[:1].lower() == "y" else declick(a) if g5.SOFT_START(text) else a
def word(t): return not any(c in t for c in ".?!,;:") and len(t.split()) <= 3
VAR = [  # (voice, speed, text-transform, soft-onset)
    (mixB, 0.92, lambda t: t, False),                       # v0 no vowel fade
    (mixB, 0.84, lambda t: t, True),                        # v1 slower
    (mixB, 0.88, lambda t: t + "." if word(t) else t, True),# v2 word as statement
    (mixS, 0.90, lambda t: t, True),                        # v3 a bit more sara
    (mixB, 0.86, lambda t: t + "." if word(t) else t, False),
]
items = json.load(open(FLAG))[int(sys.argv[3]) if len(sys.argv) > 3 else 0::int(sys.argv[4]) if len(sys.argv) > 4 else 1]
for i, r in enumerate(items):
    key, text = r[0], r[1]
    d = f"{OUT}/{key}"; os.makedirs(d, exist_ok=True)
    for n, (v, sp, tf, soft) in enumerate(VAR):
        p = f"{d}/v{n}.m4a"
        if os.path.exists(p): continue
        try: a, sr = k.create(tf(text), voice=v, speed=sp, lang="es")
        except Exception as e: print("ERR", key, e, flush=True); continue
        a = onset(g5.trim(np.asarray(a, np.float32)), text, soft)
        g5.enc(a, p)
    if i % 100 == 0: print(i, len(items), flush=True)
print("DONE", flush=True)
