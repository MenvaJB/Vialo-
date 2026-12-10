// Celebration: a short burst of tiny glazed tiles.
const COLORS = ['#2442C8', '#D9552D', '#F0AE2E', '#178A80', '#7D3F78', '#FFFCF6'];
export function confetti(root, n = 90) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.id = 'confetti';
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = root.clientWidth, H = root.clientHeight;
  c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px';
  root.append(c);
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const P = Array.from({ length: n }, () => ({
    x: W / 2 + (Math.random() - .5) * 60, y: H * .42,
    vx: (Math.random() - .5) * 13, vy: -Math.random() * 15 - 5,
    s: 7 + Math.random() * 9, r: Math.random() * 6, vr: (Math.random() - .5) * .3,
    c: COLORS[Math.random() * COLORS.length | 0], f: Math.random() < .5,
  }));
  let t = 0;
  (function loop() {
    t++;
    g.clearRect(0, 0, W, H);
    for (const p of P) {
      p.vy += .42; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.abs(Math.cos(t * .08 + p.s)));
      g.fillStyle = p.c; const s = p.s;
      g.beginPath(); g.roundRect ? g.roundRect(-s / 2, -s / 2, s, s, s * .25) : g.rect(-s / 2, -s / 2, s, s); g.fill();
      if (p.f) { g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(-s / 2 + 2, -s / 2 + 2, s * .3, s * .3); }
      g.restore();
    }
    if (t < 150) requestAnimationFrame(loop); else c.remove();
  })();
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// A ring of little glazed tiles that bursts out of an element (correct answer).
export function sparkle(el, colors = ['#178A80', '#F0AE2E', '#2442C8', '#FFFCF6']) {
  if (!el || calm()) return;
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * .3, d = 34 + Math.random() * 18;
    const p = document.createElement('i');
    p.className = 'spark';
    p.style.setProperty('--dx', Math.cos(a) * d + 'px');
    p.style.setProperty('--dy', Math.sin(a) * d + 'px');
    p.style.setProperty('--r', (Math.random() * 180 | 0) + 'deg');
    p.style.background = colors[i % colors.length];
    el.append(p);
    setTimeout(() => p.remove(), 700);
  }
}

// "+10 XP" that floats up from an element.
export function floatXP(el, n) {
  if (!el) return;
  const t = document.createElement('div');
  t.className = 'xp-float';
  t.textContent = '+' + n + ' XP';
  el.append(t);
  setTimeout(() => t.remove(), 1200);
}

// Banner for combo milestones.
export function banner(root, text, sub) {
  const b = document.createElement('div');
  b.className = 'banner';
  b.innerHTML = `<b></b><span></span>`;
  b.firstChild.textContent = text; b.lastChild.textContent = sub || '';
  root.append(b);
  setTimeout(() => b.classList.add('out'), 1500);
  setTimeout(() => b.remove(), 1900);
}

// Count a number up inside an element.
export function countUp(el, to, { suffix = '', prefix = '', ms = 900, delay = 0 } = {}) {
  if (calm()) { el.textContent = prefix + to + suffix; return; }
  el.textContent = prefix + 0 + suffix;
  setTimeout(() => {
    const t0 = performance.now();
    (function f(t) {
      const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      el.textContent = prefix + Math.round(to * e) + suffix;
      if (k < 1) requestAnimationFrame(f);
    })(t0);
  }, delay);
}
