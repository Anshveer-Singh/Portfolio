'use client';

import { useEffect, useRef } from 'react';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;

/** The ground of the page's end is the top of a circle this large. Flow lays its last light along the same one. */
export const globe = (W) => (W < 900 ? { r: W * 1.15, h: 132 } : { r: W * 2.4, h: Math.max(168, W * 0.11) });

const VERT = `#version 300 es
in vec2 aP;
void main() { gl_Position = vec4(aP, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uWH;
uniform float uQ;
uniform vec3 uBig;
uniform vec3 uSmall;
uniform float uGap;
uniform float uNear;
uniform float uDawn;
uniform float uT;
uniform vec2 uLight;
uniform float uSquash;
uniform vec3 uHit;
uniform vec4 uWave[3];
float h12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uWH.y * uQ - gl_FragCoord.y) / uQ;
  vec3 ice = vec3(0.90, 0.94, 1.0);
  vec3 blue = vec3(0.42, 0.55, 1.0);
  vec2 bd = p - uBig.xy;
  float db = length(bd) - uBig.z;
  // Where they have touched, a wave leaves: a swell running along the ground, and a ring of light in the air over it.
  float ring = 0.0;
  float face = 0.0;
  for (int i = 0; i < 3; i++) {
    vec4 w = uWave[i];
    if (w.w <= 0.0) continue;
    float wide = 26.0 + w.z * 0.05;
    float along = (abs(p.x - w.x) - w.z) / wide;
    float swell = exp(-along * along) * cos(along * 2.1);
    float depth = max(-db, 0.0);
    // On the ground the ring lies flat, so it is seen at a slant.
    float lie = (length(vec2(p.x - w.x, depth * 3.4)) - w.z) / (wide * 1.15);
    face += (exp(-lie * lie) - 0.7 * exp(-(lie + 1.5) * (lie + 1.5))) * w.w;
    db -= swell * uSmall.z * 0.13 * w.w;
    float sky = length(vec2(p.x - w.x, p.y - w.y)) - w.z;
    ring += (exp(-pow(sky / (3.0 + w.z * 0.012), 2.0)) * 0.5 + exp(-max(-sky, 0.0) / (22.0 + w.z * 0.12)) * step(sky, 0.0) * 0.16) * w.w * w.w * smoothstep(uSmall.z * 3.4, uSmall.z * 1.1, w.z) * 1.25;
  }
  ring *= smoothstep(0.0, 170.0, p.y);
  // It is gone before it is wide enough to run through the words; the swell goes on alone.
  vec2 sd = p - uSmall.xy;
  sd = vec2(sd.x / (1.0 + uSquash * 0.55), (sd.y - uSmall.z * uSquash) / (1.0 - uSquash));
  float ds = length(sd) - uSmall.z;
  vec4 c = vec4(0.0);

  // Air over the large one, brighter under the small one.
  float under = exp(-pow((p.x - uSmall.x) / (uSmall.z * 1.5), 2.0)) * uNear;
  float air = exp(-max(db, 0.0) / 20.0) * 0.5 + exp(-max(db, 0.0) / 105.0) * 0.42;
  air *= 1.0 - 0.72 * under * exp(-max(ds, 0.0) / (uSmall.z * 0.22));
  // The edge warms where the small one is about to come up.
  float dawn = uDawn * exp(-pow((p.x - uSmall.x) / (uSmall.z * 1.1), 2.0)) * exp(-max(db, 0.0) / (uSmall.z * 0.34));
  c.rgb += mix(blue, ice, 0.55) * dawn * 0.75;
  c.a = max(c.a, dawn * 0.5);
  c.rgb += blue * air;
  c.a += air * 0.42;
  c.rgb += mix(blue, ice, 0.4) * ring * 0.8;
  c.a = max(c.a, ring * 0.4);

  // The large one: pale and polished, with slow bands turning under the gloss.
  float inB = clamp(0.5 - db * uQ, 0.0, 1.0);
  if (inB > 0.0) {
    float s = -db;
    float a = bd.x / uWH.x;
    float band = sin(a * 9.0 + s * 0.022 + 0.9 * sin(a * 5.0 - s * 0.015 + uT * 0.11) + uT * 0.07);
    vec3 g = mix(vec3(0.95, 0.97, 1.0), vec3(0.66, 0.75, 1.0), smoothstep(0.0, 70.0, s));
    g = mix(g, vec3(0.50, 0.62, 1.0), smoothstep(50.0, 190.0, s));
    g += band * vec3(0.02, 0.03, 0.045) * smoothstep(0.0, 40.0, s);
    g += vec3(0.10, 0.04, 0.12) * exp(-pow((s - 20.0) / 13.0, 2.0)) * (0.5 + 0.5 * sin(a * 7.0 + uT * 0.2));
    // The small one, mirrored in it.
    vec2 m = vec2((p.x - uSmall.x) / (uSmall.z * 0.92), (s - uGap * 0.6 - uSmall.z * 0.34) / (uSmall.z * 0.34));
    float mir = smoothstep(1.3, 0.2, length(m)) * uNear;
    g = mix(g, vec3(0.20, 0.29, 0.80), mir * 0.62);
    g += face * vec3(0.24, 0.22, 0.16) * smoothstep(0.0, 14.0, s);
    g = mix(g, vec3(1.0), exp(-max(s, 0.0) / 3.0) * 0.8);
    c = mix(c, vec4(g, 1.0), inB);
  }

  // The small one: dark glass. It carries the ground's light underneath and a window of light on its shoulder.
  // Anything of it still below the horizon is behind the large one.
  float inS = clamp(0.5 - ds * uQ, 0.0, 1.0) * (1.0 - inB);
  c.rgb += blue * exp(-max(ds, 0.0) / (uSmall.z * 0.2)) * 0.13 * (1.0 - inS) * (1.0 - inB);
  if (inS > 0.0) {
    vec2 q = sd / uSmall.z;
    float z = sqrt(max(0.0, 1.0 - dot(q, q)));
    vec3 n = vec3(q, z);
    vec3 r = 2.0 * z * n - vec3(0.0, 0.0, 1.0);
    float rim = pow(1.0 - z, 2.6);
    // Silk inside the glass.
    vec2 w = q * 1.25 + vec2(0.0, 0.18) * uLight;
    w += 0.34 * vec2(sin(w.y * 2.6 + uT * 0.23), cos(w.x * 2.3 - uT * 0.19));
    w += 0.18 * vec2(sin(w.y * 4.7 - uT * 0.17), cos(w.x * 4.1 + uT * 0.21));
    // Each fold rises softly and drops off along one edge, as cloth does.
    float f = fract((w.x * 0.8 + w.y * 1.15) * 0.62 + 0.18);
    float fold = smoothstep(0.0, 0.86, f) * smoothstep(1.0, 0.9, f);
    vec3 g = mix(vec3(0.014, 0.018, 0.06), vec3(0.13, 0.19, 0.66), fold * fold);
    g += vec3(0.34, 0.40, 0.72) * pow(fold, 5.0) * 0.5;
    g *= 0.3 + 0.8 * z;
    // A soft film of colour toward the edge, kept to blue, ice and a little violet.
    float ph = (1.0 - z) * 7.0 + fold * 1.6 + uT * 0.1;
    g += (vec3(0.36, 0.42, 0.95) + vec3(0.24, 0.12, 0.05) * cos(ph + vec3(0.0, 1.6, 3.1))) * rim * 0.95;
    // Ground light from below, and none from the dark above.
    float low = smoothstep(0.15, 1.0, r.y);
    g += ice * low * (0.22 + 0.7 * uNear) * smoothstep(0.98, 0.45, z);
    g += blue * smoothstep(0.55, 1.0, q.y) * uNear * 0.55;
    vec3 l = normalize(vec3(-0.52 + uLight.x * 0.22, -0.60 + uLight.y * 0.16, 0.62));
    float spec = max(dot(r, l), 0.0);
    // A long soft window along the shoulder, following the curve of the glass.
    float ang = atan(q.y, q.x) - atan(l.y, l.x);
    ang = atan(sin(ang), cos(ang));
    float arc = exp(-pow((length(q) - 0.80) / 0.065, 2.0)) * smoothstep(0.95, 0.1, abs(ang));
    g += ice * (arc * 0.62 + pow(spec, 7.0) * 0.16);
    c = mix(c, vec4(g, 1.0), inS);
  }

  // The light held between them: brightest where they are nearest, and let go when they meet.
  float apart = max(db, 0.0) + max(ds, 0.0);
  float lean = (db - ds) / (uGap * 0.16);
  float slit = exp(-lean * lean) * exp(-max(apart - uGap, 0.0) / 5.0) * 0.95 + exp(-max(apart - uGap, 0.0) / 14.0) * 0.1;
  c.rgb += mix(blue, vec3(1.0), 0.72) * slit * uNear * (1.0 - inS) * (1.0 - inB);
  float hit = uHit.z * exp(-length((p - uHit.xy) * vec2(0.45, 1.0)) / (uSmall.z * 0.16)) * (1.0 - 0.75 * inS);
  c.rgb += mix(blue, vec3(1.0), 0.75) * hit;
  c.a = clamp(max(c.a, max(slit * uNear, hit) * 0.6), 0.0, 1.0);
  c.rgb += (h12(gl_FragCoord.xy) - 0.5) / 160.0 * c.a;
  o = vec4(c.rgb, c.a);
}`;

/**
 * The end of the page: the ground under the form is the top of a large, bright body that rises as the page runs
 * out. A small dark one then comes up from behind its edge, lifts clear and hangs just above. They go on
 * breathing, and never touch by themselves: a small scroll here knocks the small one down, and where it lands a
 * wave sets out over the large one. The stylesheet's plain ground stays where there is no WebGL; with reduced motion they are simply in place.
 */
export default function Planets() {
  const ref = useRef(null);

  useEffect(() => {
    const host = ref.current;
    const sec = host.closest('.ct');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const line = sec.parentElement.querySelector('.flow-w');
    const cv = document.createElement('canvas');
    let gl = null;
    let u = null;
    let L = null;
    let raf = 0;
    let seen = false;
    let q = 1;
    // How far the large one has risen, and how far along the small one is after it.
    let rise = still ? 1 : 0;
    let moon = still ? 1 : 0;
    let told = '';
    let last = 0;
    let slow = 0;
    let time = 0;
    // How far round the small one is, once a message has been sent.
    let lap = 1;
    // The knock: the small one's distance from where it hangs, its speed, and the waves it has set going.
    let off = 0;
    let speed = 0;
    let falling = false;
    let squash = 0;
    let flash = 0;
    let rest = 0;
    let pushed = 0;
    let lastY = scrollY;
    const hits = [0, 0];
    let waves = [];
    const wave = new Float32Array(12);
    const aim = [0, 0];
    const light = [0, 0];

    const start = () => {
      gl = cv.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
      if (!gl) return false;
      const p = gl.createProgram();
      for (const [t, src] of [
        [gl.VERTEX_SHADER, VERT],
        [gl.FRAGMENT_SHADER, FRAG],
      ]) {
        const s = gl.createShader(t);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        if (process.env.NODE_ENV !== 'production') console.warn('Planets:', gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(' '));
        gl = null;
        return false;
      }
      gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(p, 'aP');
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      u = Object.fromEntries(['WH', 'Q', 'Big', 'Small', 'Gap', 'Near', 'Dawn', 'T', 'Light', 'Squash', 'Hit', 'Wave'].map((k) => [k, gl.getUniformLocation(p, `u${k}`)]));
      host.append(cv);
      sec.dataset.lit = '';
      return true;
    };

    const measure = () => {
      const W = sec.clientWidth;
      const narrow = W < 900;
      const H = Math.round(Math.min(sec.offsetHeight, narrow ? 620 : innerHeight * 1.1));
      const g = globe(W);
      // Always over the middle of the large one. On a wide screen that is between the address and the form.
      const x = W / 2;
      let r = Math.min(W * 0.235, 120);
      if (!narrow) {
        const a = Math.max(...[...sec.querySelectorAll('.ct-mail a, .ct-mail button, .ct-sub')].map((n) => n.getBoundingClientRect().right));
        const b = sec.querySelector('.ct-form').getBoundingClientRect().left;
        r = clamp(Math.min(x - a, b - x) * 0.8, 50, innerHeight * 0.19);
      }
      L = { W, H, narrow, x, r, g };
      cv.style.height = `${H}px`;
      cv.width = Math.round(W * q);
      cv.height = Math.round(H * q);
    };

    const draw = (now) => {
      raf = 0;
      if (!gl || !L) return;
      const dt = last ? Math.min(60, now - last) : 16;
      // On hardware that cannot keep up, draw fewer pixels rather than fewer frames.
      if (last && now - last > 27 && now - last < 300 && ++slow === 12 && q > 0.7) {
        q = Math.max(0.7, q * 0.7);
        slow = 0;
        measure();
      }
      last = now;
      if (!still) {
        time += dt / 1000;
        const max = document.documentElement.scrollHeight - innerHeight;
        const goal = clamp(1.05 - (max - scrollY) / (innerHeight * 0.3));
        rise += (goal - rise) * (1 - Math.exp(-dt / 430));
        moon = clamp(moon + (goal > 0.7 && rise > 0.8 ? dt / 2300 : goal < 0.5 ? -dt / 700 : 0));
        if (moon === 1) lap = Math.min(1, lap + dt / 3400);
        const s = rise > 0.998 ? '1' : rise.toFixed(3);
        if (s !== told) {
          sec.style.setProperty('--up', (told = s));
          // The line that drew the horizon goes into the ground as it arrives, before the small one is up.
          if (line) line.style.opacity = clamp(1.1 - rise * 1.4).toFixed(3);
        }
        for (const i of [0, 1]) light[i] += (aim[i] - light[i]) * (1 - Math.exp(-dt / 420));
      }
      const { W, H, narrow, g } = L;
      const top = H - g.h + (1 - rise) * (g.h + 130);
      const cy = top + g.r;
      // Once round: away over the right of the horizon, growing small, behind it, and back from the left.
      const out = clamp(lap / 0.42) ** 2.2;
      const back = 1 - (1 - clamp((lap - 0.5) / 0.5)) ** 2.8;
      const deep = lap >= 1 ? 0 : lap < 0.46 ? out : 1 - back;
      const r = L.r * (1 - (narrow ? 0.55 * deep : 0.68 * (1 - (1 - deep) ** 2.6)));
      // Up from behind the edge, a little past its height, and back down to where it hangs.
      const v = clamp((moon - 0.12) / 0.88) - 1;
      const k = 1 + 1.75 * v ** 3 + 0.75 * v ** 2;
      const hang = (narrow ? 13 : 17) + 7 * (1 + Math.sin(time * 0.62));
      let landed = false;
      if (!still) {
        const t = dt / 1000;
        rest -= t;
        if (falling) {
          speed -= 620 * t;
          off += speed * t;
          if (hang + off <= 0) {
            landed = moon > 0.9;
            falling = false;
            off = -hang;
            speed = 235;
            squash = flash = 1;
            rest = 0.75;
          }
        } else {
          // Back up past its place, and settling there without coming down on the ground again.
          speed += (-34 * off - 7.2 * speed) * t;
          off = Math.max(3 - hang, off + speed * t);
        }
        squash *= Math.exp(-t * 9);
        flash *= Math.exp(-t * 5.5);
        const run = clamp(W * 0.52, 250, 900);
        for (const n of waves) n.t += t;
        waves = waves.filter((n) => n.t < 2.6);
        wave.fill(0);
        waves.forEach((n, i) => {
          const e = n.t / 2.6;
          wave.set([n.x, n.y + (1 - rise) * (g.h + 130), 6 + run * (n.t - n.t * n.t * 0.09), Math.min(1, n.t / 0.16) * (1 - e) ** 1.35], i * 4);
        });
      }
      const gap = lerp(-2 * r - 24, hang + off, k);
      const side = lap >= 1 ? 0 : lap < 0.46 ? out * (W - L.x + L.r * 1.4) : (back - 1) * (L.x + L.r * 1.4);
      const x = L.x + (1 - k) * L.r * 0.5 + light[0] * 7 + side;
      const far = g.r + gap + r;
      const s = clamp((x - W / 2) / far, -0.9, 0.9);
      const y = cy - Math.sqrt(1 - s * s) * far;
      if (landed) {
        const m = g.r / far;
        hits[0] = W / 2 + (x - W / 2) * m;
        hits[1] = cy + (y - cy) * m - (1 - rise) * (g.h + 130);
        waves = [...waves.slice(-2), { x: hits[0], y: hits[1], t: 0 }];
        dispatchEvent(new CustomEvent('sfx', { detail: 'tick' }));
      }
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(u.WH, W, H);
      gl.uniform1f(u.Q, cv.width / W);
      gl.uniform3f(u.Big, W / 2, cy, g.r);
      gl.uniform3f(u.Small, x, y, r);
      gl.uniform1f(u.Squash, squash * 0.075);
      gl.uniform3f(u.Hit, hits[0], hits[1] + (1 - rise) * (g.h + 130), flash);
      gl.uniform4fv(u.Wave, wave);
      gl.uniform1f(u.Gap, Math.max(5, gap));
      gl.uniform1f(u.Dawn, Math.sin(Math.PI * clamp(moon / 0.62)) ** 2);
      gl.uniform1f(u.Near, clamp((moon - 0.5) / 0.4) ** 2 * (1 - 0.18 * Math.sin(time * 0.62)));
      gl.uniform1f(u.T, time + 4);
      gl.uniform2f(u.Light, light[0], light[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (seen && !still) raf = requestAnimationFrame(draw);
    };
    const kick = () => {
      if (!raf && gl) raf = requestAnimationFrame(draw);
    };
    const size = () => {
      if (!gl) return;
      measure();
      kick();
    };
    const io = new IntersectionObserver(
      ([x]) => {
        seen = x.isIntersecting;
        last = 0;
        if (!seen) {
          if (!still) rise = moon = 0;
          off = speed = squash = flash = 0;
          falling = false;
          waves = [];
          wave.fill(0);
          line?.style.removeProperty('opacity');
          told = '';
          return;
        }
        if (!gl) {
          q = Math.min(1.5, devicePixelRatio || 1);
          if (!start()) {
            io.disconnect();
            return;
          }
          measure();
        }
        kick();
      },
      { rootMargin: '10% 0px' },
    );
    const move = (ev) => {
      if (!seen || ev.pointerType === 'touch') return;
      aim[0] = (ev.clientX / innerWidth) * 2 - 1;
      aim[1] = (ev.clientY / innerHeight) * 2 - 1;
    };
    // A few pixels either way are enough, once both are in place.
    const knock = () => {
      const by = Math.abs(scrollY - lastY);
      lastY = scrollY;
      if (!seen || still || moon < 1 || lap < 1 || falling || rest > 0) {
        pushed = 0;
        return;
      }
      pushed += by;
      if (pushed < 6) return;
      pushed = 0;
      falling = true;
      speed = Math.min(speed, 0) - 30;
    };
    const orbit = () => {
      if (gl && !still && lap >= 1) lap = 0;
    };
    const lost = () => {
      gl = null;
      cancelAnimationFrame(raf);
      io.disconnect();
      cv.remove();
      delete sec.dataset.lit;
      line?.style.removeProperty('opacity');
    };
    io.observe(host);
    const ro = new ResizeObserver(size);
    ro.observe(sec);
    cv.addEventListener('webglcontextlost', lost);
    addEventListener('pointermove', move, { passive: true });
    addEventListener('scroll', knock, { passive: true });
    addEventListener('planets:orbit', orbit);
    return () => {
      removeEventListener('pointermove', move);
      removeEventListener('scroll', knock);
      removeEventListener('planets:orbit', orbit);
      ro.disconnect();
      lost();
    };
  }, []);

  return (
    <div className="ct-bg" ref={ref} aria-hidden="true">
      <i />
    </div>
  );
}
