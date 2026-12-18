import numpy as np
SR = 24000
VOW = set('aeiouáéíóúAEIOUÁÉÍÓÚhH')
def vowel_start(text):
    t = text.lstrip('¡¿"«“—-.… ')
    return bool(t) and t[0] in VOW and not (t[:2].lower() in ('hi', 'hu') and len(t) > 2 and t[2].lower() in 'aeiouáéíóú')
def soften(a):
    """Remove the click+gap before a vowel onset and fade the vowel in, so 'hola' doesn't sound like 'cola'."""
    fr = 120
    n = len(a) // fr
    if n < 4: return a
    rms = np.sqrt((a[:n * fr].reshape(n, fr) ** 2).mean(1))
    on = np.argmax(rms > min(0.04, 0.25 * rms.max()))          # first frame of the real vowel
    s = max(0, on * fr - int(SR * .012))               # start a little before it
    a = a.copy(); a[:s] = 0
    L = int(SR * .035)
    e = min(len(a), s + L)
    a[s:e] *= (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, e - s))).astype(np.float32)
    return a

def declick(a):
    """Keep the consonant, only drop a short isolated click before the first sustained sound."""
    fr = 120; n = len(a) // fr
    if n < 6: return a
    rms = np.sqrt((a[:n * fr].reshape(n, fr) ** 2).mean(1))
    loud = rms > 0.004
    s = next((i for i in range(n - 2) if loud[i:i + 3].all()), 0)
    st = max(0, (s - 1) * fr)
    a = a.copy(); a[:st] = 0
    L = int(SR * .012); e = min(len(a), st + L)
    a[st:e] *= np.linspace(0, 1, e - st).astype(np.float32)
    return a
