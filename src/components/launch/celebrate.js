const COLOURS = [
  ['#ffffff', '#a9bcff'],
  ['#dfe8ff', '#6f86ff'],
  ['#a9bcff', '#3550d8'],
  ['#f4f6fd', '#8fa9ff'],
];

/**
 * Foil confetti from a point on the screen, in the page's colours. Each piece tumbles, catches the
 * light as it turns and drifts down. `big` adds a throw from both lower corners, for a sent message.
 */
export function celebrate(x, y, { big = false } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas');
  const c = cv.getContext('2d');
  if (!c) return;
  const W = innerWidth;
  const H = innerHeight;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = W * dpr;
  cv.height = H * dpr;
  cv.className = 'confetti';
  cv.setAttribute('aria-hidden', 'true');

  const bits = [];
  const spray = (n, px, py, angle, spread, power, wait) => {
    for (let i = 0; i < n; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const v = power * (0.35 + Math.random() * 0.65);
      const ribbon = Math.random() < 0.22;
      bits.push({
        x: px,
        y: py,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        w: ribbon ? 3 : 6 + Math.random() * 5,
        h: ribbon ? 20 + Math.random() * 14 : 8 + Math.random() * 7,
        round: !ribbon && Math.random() < 0.25,
        r: Math.random() * 6.3,
        vr: (Math.random() - 0.5) * 7,
        t: Math.random() * 6.3,
        vt: 5 + Math.random() * 8,
        fall: 95 + Math.random() * 110,
        wait: wait + Math.random() * 0.09,
        c: COLOURS[(Math.random() * COLOURS.length) | 0],
      });
    }
  };
  const up = -Math.PI / 2;
  const small = W < 900;
  if (big) {
    const far = Math.sqrt(W * W + H * H);
    spray(small ? 44 : 80, x, y, up, 2.3, Math.min(1500, H * 1.9), 0);
    spray(small ? 26 : 60, -10, H + 10, up + 0.52, 0.7, Math.min(2300, far * 1.75), 0.2);
    spray(small ? 26 : 60, W + 10, H + 10, up - 0.52, 0.7, Math.min(2300, far * 1.75), 0.2);
  } else spray(34, x, y, up, 2.6, 720, 0);

  document.body.append(cv);
  const life = big ? 4.6 : 2.2;
  let last = performance.now();
  let age = 0;
  const frame = (now) => {
    const dt = Math.min(0.034, (now - last) / 1000);
    last = now;
    age += dt;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    let left = 0;
    for (const b of bits) {
      if (age < b.wait) {
        left++;
        continue;
      }
      // Air slows the throw quickly; after that each piece settles to its own falling speed.
      const drag = Math.exp(-2.5 * dt);
      b.vx *= drag;
      b.vy = b.fall + (b.vy - b.fall) * drag;
      b.t += b.vt * dt;
      b.r += b.vr * dt * (0.35 + drag * 0.3);
      b.x += (b.vx + Math.sin(b.t * 0.45) * 46) * dt;
      b.y += b.vy * dt;
      const fade = Math.min(1, (life - age) / 1.1);
      if (b.y > H + 40 || fade <= 0) continue;
      left++;
      const turn = Math.cos(b.t);
      c.save();
      c.globalAlpha = fade;
      c.translate(b.x, b.y);
      c.rotate(b.r);
      c.scale(1, turn);
      c.fillStyle = turn > 0 ? b.c[0] : b.c[1];
      if (b.round) {
        c.beginPath();
        c.arc(0, 0, b.w / 2, 0, 6.3);
        c.fill();
      } else c.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      c.restore();
    }
    if (left && age < life) requestAnimationFrame(frame);
    else cv.remove();
  };
  requestAnimationFrame(frame);
}
