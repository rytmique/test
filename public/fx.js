// Частинки: тихий фон (air) і святковий залп після згоди (party). За prefers-reduced-motion не вмикаються.
self.Fx = (() => {
  const calm = matchMedia('(prefers-reduced-motion:reduce)'); let cv, ctx, parts = [], air = 'none', colors = ['#d43a63'], raf = 0, last = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const DRAW = {
    hearts(c, s) { c.beginPath(); c.moveTo(0, s * .35); c.bezierCurveTo(-s * .9, -s * .2, -s * .45, -s * .85, 0, -s * .35); c.bezierCurveTo(s * .45, -s * .85, s * .9, -s * .2, 0, s * .35); c.fill(); },
    petals(c, s) { c.beginPath(); c.moveTo(0, -s * .6); c.quadraticCurveTo(s * .6, 0, 0, s * .6); c.quadraticCurveTo(-s * .4, 0, 0, -s * .6); c.fill(); },
    snow(c, s) { c.beginPath(); c.arc(0, 0, s * .28, 0, 7); c.fill(); },
    bubbles(c, s) { c.lineWidth = 1.5; c.strokeStyle = c.fillStyle; c.beginPath(); c.arc(0, 0, s * .5, 0, 7); c.stroke(); },
    stars(c, s) { c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * .16 : s * .55, a = i * Math.PI / 4; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); },
    confetti(c, s) { c.fillRect(-s * .35, -s * .18, s * .7, s * .36); },
  };
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
  function float(kind, anywhere) { const up = kind === 'hearts' || kind === 'bubbles', still = kind === 'stars'; return { kind, soft: true, x: rnd(0, innerWidth), y: anywhere || still ? rnd(0, innerHeight) : up ? innerHeight + 20 : -20, vx: rnd(-8, 8), vy: still ? 0 : up ? rnd(-38, -16) : rnd(18, 46), s: rnd(9, 20), a: rnd(0, 6), va: rnd(-.8, .8), t: rnd(0, 6), c: kind === 'snow' ? '#ffffff' : colors[Math.floor(rnd(0, colors.length))], o: rnd(.35, .75) }; }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; ctx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(p => {
      p.t += dt; p.a += p.va * dt; if (p.soft) p.x += (p.vx + Math.sin(p.t * 1.3) * 14) * dt; else { p.vy += 420 * dt; p.vx *= 1 - .9 * dt; p.x += p.vx * dt; p.life -= dt; } p.y += p.vy * dt;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.globalAlpha = p.soft ? p.kind === 'stars' ? p.o * (.5 + .5 * Math.sin(p.t * 1.6)) : p.o : Math.min(1, p.life); ctx.fillStyle = p.c; DRAW[p.kind](ctx, p.s); ctx.restore();
      return p.soft ? p.kind === air && p.y > -30 && p.y < innerHeight + 30 : p.life > 0 && p.y < innerHeight + 40;
    });
    if (air !== 'none') { const want = Math.min(26, Math.round(innerWidth / 26)); while (parts.filter(p => p.soft).length < want) parts.push(float(air)); }
    cv.classList.toggle('top', parts.some(p => !p.soft)); // залп летить поверх картки, тихий фон лишається за нею
    raf = parts.length && !document.hidden ? requestAnimationFrame(frame) : 0; if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
  }
  function go() { if (calm.matches) return; if (!cv) { cv = document.createElement('canvas'); cv.className = 'fx'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv); ctx = cv.getContext('2d'); size(); addEventListener('resize', size); } if (!raf && parts.length) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && cv) go(); });
  return {
    air(kind, cs) { colors = cs; if (kind === air) return; air = kind; if (kind === 'none' || calm.matches) return; for (let i = 0; i < Math.min(26, innerWidth / 26); i++) parts.push(float(kind, true)); go(); },
    party(kind, cs) { if (kind === 'none' || calm.matches) return; for (let i = 0; i < 130; i++) { const side = i % 2 ? 1 : -1; parts.push({ kind, x: innerWidth / 2 - side * innerWidth * .42, y: innerHeight * .75, vx: side * rnd(60, 620), vy: rnd(-760, -260), s: rnd(10, 22), a: rnd(0, 6), va: rnd(-7, 7), t: 0, life: rnd(2, 3.6), c: cs[i % cs.length] }); } go(); },
  };
})();
