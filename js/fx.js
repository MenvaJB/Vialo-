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
