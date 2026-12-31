// Draws the way in, off the main thread, on the graphics card, in two pictures and a lens.
// The first picture is the opening itself: the page hands over its own pieces and where they sit, so the first
// frame matches the page. Space sinks behind him, the light around him is bent into arcs and drawn out into
// lines, and he goes in with it. The second picture is About, with him close up, already moving. When the
// light gives way, a wave opens from that point: the first world is still folding outside it, the second is
// inside it, and the edge between them refracts both.
import { planFor } from './journeyPlan';

const now = () => performance.timeOrigin + performance.now();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const nextFrame = (fn) => (self.requestAnimationFrame ? self.requestAnimationFrame(fn) : setTimeout(fn, 16));

const HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uWH;
uniform vec2 uF;
uniform float uD;
uniform vec2 uRoll;
uniform float uW0;
// From positions around the focal point, in CSS pixels with z away from the viewer, to the screen.
vec4 proj(vec3 v) {
  v.xy = vec2(uRoll.x * v.x - uRoll.y * v.y, uRoll.y * v.x + uRoll.x * v.y);
  float w = (uD + v.z) / uD;
  vec2 c = (uF / uWH * 2.0 - 1.0) * w + v.xy / uWH * 2.0;
  return vec4(c.x, -c.y, 0.0, w);
}
`;

// The field every piece of the opening goes through.
const FIELD = `
uniform float uTense;
uniform float uPull;
uniform float uReach;
vec3 field(vec3 p) {
  float r = length(p.xy);
  float q = r / uReach;
  float dip = uTense / (1.0 + q * q * 7.0);
  float s = clamp(uPull * 1.32 - 0.62 * min(q, 1.6), 0.0, 1.0);
  float a = pow(s, 2.5);
  float k = (1.0 - 0.14 * dip) * (1.0 - 0.985 * a);
  float tw = 0.1 * dip + 0.8 * a;
  return vec3(mat2(cos(tw), sin(tw), -sin(tw), cos(tw)) * p.xy * k, p.z + uW0 * (0.5 * dip + 3.0 * a));
}
`;

const NOISE = `
float h12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h12(i), h12(i + vec2(1.0, 0.0)), f.x), mix(h12(i + vec2(0.0, 1.0)), h12(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

// Everything behind the pieces, for every pixel: the same plate of light the page uses, seen through a point
// mass (light that passes near it is bent into arcs), and lines of light that lengthen as things speed up.
const SKY_F = `#version 300 es
precision highp float;
in vec2 vU;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uWH;
uniform vec2 uF;
uniform vec3 uPlate;
uniform float uTheta;
uniform float uZoom;
uniform float uSpin;
uniform float uFast;
uniform float uFlow;
uniform float uArc;
uniform float uDim;
${NOISE}
vec3 plate(vec2 p) {
  vec2 t = (p - uPlate.xy) / uPlate.z + 0.5;
  vec2 e = smoothstep(vec2(0.0), vec2(0.06), t) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - t);
  return max(texture(uTex, clamp(t, 0.0, 1.0)).rgb - vec3(0.0275, 0.0275, 0.051), 0.0) * e.x * e.y;
}
void main() {
  vec2 q = vec2(vU.x, 1.0 - vU.y) * uWH - uF;
  float r = length(q) + 1e-3;
  float a = atan(q.y, q.x);
  float R = uWH.y > uWH.x ? max(uWH.x, uWH.y * 0.62) : uWH.y;
  float bent = uTheta * uTheta / (r * r + uTheta * uTheta * 0.3 + 1.0);
  float a2 = a + uSpin * R * 0.35 / (r + R * 0.2);
  vec2 s = vec2(cos(a2), sin(a2)) * r * (1.0 - bent) * uZoom;
  vec3 c = plate(uF + s) * uDim;
  // Lines of light. Near the centre they are swept round it; further out they run straight at it.
  float lr = log(r / R + 0.02);
  float sweep = a + uSpin * 1.1 / (r / R * 3.0 + 0.35) + uTheta / (r + uTheta) * 1.6 * (1.0 - uFast);
  vec3 lines = vec3(0.0);
  for (int k = 0; k < 3; k++) {
    float n = k == 0 ? 90.0 : k == 1 ? 170.0 : 310.0;
    float u = fract(sweep / 6.2831853 + float(k) * 0.137) * n;
    float id = floor(u);
    float h = h12(vec2(id, float(k) * 7.0 + 1.0));
    float h2 = h12(vec2(id + 31.0, float(k) * 3.0 + 5.0));
    float len = mix(0.05, 0.62, uFast) * (0.4 + h2);
    float ph = fract(lr * 0.42 + h * 9.0 + uFlow * (0.5 + h2));
    float seg = smoothstep(0.0, len, ph) * smoothstep(len + 0.02, len, ph);
    float px = abs(u - id - 0.5) * 6.2831853 * r / n;
    float w = 0.6 + 1.7 * h2 * uFast * smoothstep(0.1, 1.2, r / R);
    float line = smoothstep(w + 0.8, w - 0.4, px) * step(0.42, h);
    lines += mix(vec3(0.34, 0.42, 1.0), vec3(0.93, 0.97, 1.0), h2 * h2) * line * seg * (0.25 + h2);
  }
  float open = smoothstep(uTheta * 0.95, uTheta * 1.5 + 2.0, r);
  c += lines * uFast * open * (0.45 + 0.8 * smoothstep(1.3, 0.1, r / R));
  // The arc light makes round the mass: never whole, brightest on the side the plate is lit from.
  float side = pow(0.5 + 0.5 * cos(a + 1.05 - uSpin), 2.0) + 0.45 * pow(0.5 + 0.5 * cos(a - 2.1 - uSpin), 5.0);
  float fil = noise(vec2(a * 3.0 + 9.0, r / R * 60.0));
  vec3 d = (vec3(r) - uTheta * vec3(1.0, 1.012, 1.028)) / (1.6 + uTheta * 0.02);
  vec3 g = (r - uTheta) > 0.0 ? vec3(exp(-(r - uTheta) / (uTheta * 0.34 + 1.0))) : vec3(0.0);
  c += (exp(-d * d) * vec3(0.92, 0.97, 1.1) * 1.5 + g * vec3(0.2, 0.27, 0.8) * (0.3 + fil)) * side * uArc;
  o = vec4(vec3(0.0275, 0.0275, 0.051) + c, 1.0);
}`;

// Pictures and words, flat in space. The photo's edges trail behind his face as he is drawn in.
const PLANE_V = `${HEAD}${FIELD}
in vec4 aV;
uniform vec3 uO;
uniform vec3 uU;
uniform vec3 uV;
uniform float uField;
uniform vec4 uTrail;
out vec2 vT;
void main() {
  vT = aV.zw;
  vec3 p = uO + uU * aV.x + uV * aV.y;
  if (uTrail.w > 0.0) {
    float q = length((aV.xy - uTrail.xy) * vec2(uTrail.z, 1.0));
    p.z -= uTrail.w * uW0 * q * q;
    p.x += uTrail.w * 0.12 * uW0 * q * q * sign(aV.x - uTrail.x);
  }
  if (uField > 0.5) p = field(p);
  gl_Position = proj(p);
}`;
const PLANE_F = `#version 300 es
precision highp float;
in vec2 vT;
out vec4 o;
uniform sampler2D uTex;
uniform float uAlpha;
uniform float uGain;
uniform vec4 uFog;
uniform vec2 uFade;
uniform float uSweep;
uniform float uSoft;
uniform vec4 uHeat;
void main() {
  vec4 c = texture(uTex, vT);
  float a = uAlpha;
  if (uFade.y > 0.0) a *= clamp((uFade.y - vT.y) / (uFade.y - uFade.x), 0.0, 1.0);
  if (uSoft > 0.0) {
    vec2 e = smoothstep(vec2(0.0), vec2(uSoft), vT) * smoothstep(vec2(0.0), vec2(uSoft), 1.0 - vT);
    a *= e.x * e.y;
  }
  float lit = 1.0;
  if (uSweep < 1.5) {
    a *= smoothstep(uSweep, uSweep - 0.22, vT.x);
    lit += 1.4 * smoothstep(0.2, 0.0, abs(vT.x - uSweep + 0.14));
  }
  c.rgb = mix(c.rgb * uGain * lit, uFog.rgb * c.a, uFog.a);
  // Still made of light: hot at first, then line by line it is paper.
  float form = smoothstep(uHeat.w - 0.25, uHeat.w + 0.05, 1.0 - vT.y);
  c.rgb = mix(c.rgb, uHeat.rgb * c.a, uHeat.w > 0.0 ? 1.0 - (1.0 - uHeat.w) * (0.4 + 0.6 * form) : 0.0);
  o = c * a;
}`;

// The lens. The whole picture, his photo's edges included, is squeezed and turned toward one point and smeared
// along the way in; then a wave of light opens from it, and shows the second picture behind it.
const FULL_V = `#version 300 es
in vec2 aP;
out vec2 vU;
void main() { vU = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }`;
const POST_F = `#version 300 es
precision highp float;
in vec2 vU;
out vec4 o;
uniform sampler2D uTex;
uniform sampler2D uNext;
uniform vec2 uC;
uniform vec2 uAsp;
uniform float uLens;
uniform float uTwist;
uniform float uBlur;
uniform float uBlurB;
uniform int uN;
uniform float uCore;
uniform float uWaveR;
uniform float uWave;
uniform float uAfter;
uniform float uSeed;
${NOISE}
// Past the edge the last of the picture stretches; mirrored, it showed the ring a second time.
vec2 hold(vec2 p) {
  const float b = 0.07;
  vec2 lo = b * exp(min(p - b, 0.0) / b);
  vec2 hi = 1.0 - b * exp(min(1.0 - b - p, 0.0) / b);
  return mix(mix(lo, p, step(b, p)), hi, step(1.0 - b, p));
}
void main() {
  vec2 d = (vU - uC) * uAsp;
  float r = length(d);
  vec2 dir = d / max(r, 1e-4);
  float a = atan(d.y, d.x);
  float jit = h12(gl_FragCoord.xy + uSeed);
  // The front is not a perfect circle: it runs ahead where the light is thicker.
  float ray = noise(vec2(cos(a), sin(a)) * 3.0 + 7.0) * 0.6 + noise(vec2(cos(a), sin(a)) * 11.0 + 3.0) * 0.4;
  float R = uWaveR * (0.95 + 0.1 * noise(vec2(cos(a), sin(a)) * 1.6 + 7.0));
  float e = r - R;
  float width = 0.02 + 0.09 * uWaveR;
  float band = uWave * exp(-e * e / (width * width));
  // Glass at the front: both worlds bend across it, and the bend splits the light a little.
  float push = band * 0.16 * (e > 0.0 ? 1.0 : -0.8);
  vec3 c = vec3(0.0);
  vec3 sum = vec3(0.0);
  float g = exp(-r * r / 0.2);
  float tw = uTwist * exp(-r * r / 0.3);
  vec2 m = d * (1.0 + uLens * g);
  m = vec2(cos(tw) * m.x - sin(tw) * m.y, sin(tw) * m.x + cos(tw) * m.y);
  float inB = uWave > 0.0 ? smoothstep(0.012, -0.012, e) : uAfter;
  float blur = mix(uBlur, uBlurB, inB);
  for (int j = 0; j < 14; j++) {
    if (j >= uN) break;
    float w = (float(j) + jit) / float(uN);
    vec3 sp = uN > 1 ? mix(vec3(1.0), clamp(1.5 - abs(w * 3.0 - vec3(2.1, 1.5, 0.9)), 0.15, 1.5), 0.3) : vec3(1.0);
    float k = 1.0 - blur * w;
    vec2 pa = uC + (m * k + dir * push * (1.0 + 0.35 * w)) / uAsp;
    vec2 pb = uC + (d * k + dir * push * (1.0 + 0.35 * w)) / uAsp;
    vec3 s = vec3(0.0);
    if (inB < 0.999) s += texture(uTex, hold(pa)).rgb * (1.0 - inB);
    if (inB > 0.001) s += texture(uNext, hold(pb)).rgb * inB;
    c += s * sp;
    sum += sp;
  }
  c /= sum;
  // The light itself: a point, then a front with depth to it, never a sheet over the whole screen.
  vec3 ice = vec3(0.80, 0.90, 1.0);
  vec3 deep = vec3(0.20, 0.26, 0.95);
  c += (ice * exp(-r * r / 0.0035) + mix(ice, deep, 0.55) * exp(-r / 0.075) * (0.3 + 1.1 * ray)) * uCore;
  float shafts = pow(noise(vec2(cos(a), sin(a)) * 24.0 + 40.0), 2.2) * 2.4;
  c += uWave * ice * exp(-e * e / (0.0007 + 0.012 * uWaveR * uWaveR)) * (0.5 + 1.1 * ray);
  c += uWave * (e > 0.0 ? mix(ice, deep, 0.6) * exp(-e / 0.16) * (0.25 + shafts) * 0.9 : deep * exp(e / 0.13) * 0.4);
  o = vec4(mix(c, 0.5 + 0.5 * (1.0 - exp(-(c - 0.5) * 2.0)), step(0.5, c)), 1.0);
}`;

let run = null;

self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'init') init(m);
  else if (m.type === 'go' && run) run.go(m);
  else if (m.type === 'p' && run) run.to(m.p, m.snap, m.rush);
};

function init({ canvas, W, H, dpr, narrow, tier }) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) {
    self.postMessage({ type: 'fail' });
    return;
  }
  canvas.addEventListener('webglcontextlost', () => self.postMessage({ type: 'fail' }));
  // Drawn at close to the screen's own resolution where the hardware can take it, and never above 1.5.
  let q = Math.min(tier === 'low' ? 1 : 1.5, dpr);
  canvas.width = Math.round(W * q);
  canvas.height = Math.round(H * q);

  // Compiled together, so the driver can work on them side by side.
  const make = (v, f, attrs) => {
    const p = gl.createProgram();
    for (const [t, src] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ]) {
      const s = gl.createShader(t);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
    gl.linkProgram(p);
    return p;
  };
  const progs = {
    sky: make(FULL_V, SKY_F, ['aP']),
    plane: make(PLANE_V, PLANE_F, ['aV']),
    post: make(FULL_V, POST_F, ['aP']),
  };
  const U = {};
  for (const [k, p] of Object.entries(progs)) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join('\n');
      self.postMessage({ type: 'fail', log: `${k}: ${gl.getProgramInfoLog(p)} ${log}` });
      return;
    }
    U[k] = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name;
      U[k][name.replace('[0]', '')] = gl.getUniformLocation(p, name);
    }
  }

  // Meshes.
  const mesh = (data, size, idx) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
    if (idx) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    return { vao, n: idx ? idx.length : data.length / size };
  };
  const lattice = (nx, ny, fn, size) => {
    const v = [];
    const idx = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push(...fn(i / nx, j / ny));
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i;
        idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
      }
    return mesh(v, size, idx);
  };
  const unit = lattice(18, 22, (x, y) => [x, y, x, y], 4);
  const full = mesh([-1, -1, 3, -1, -1, 3], 2);

  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const texture = (bmp) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    bmp.close?.();
    return t;
  };

  // Each picture is drawn into its own texture, and the lens looks at both.
  const views = [0, 1].map(() => ({ fbo: gl.createFramebuffer(), tex: gl.createTexture() }));
  const size = () => {
    for (const v of views) {
      gl.bindTexture(gl.TEXTURE_2D, v.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, v.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, v.tex, 0);
    }
  };
  size();
  gl.disable(gl.DEPTH_TEST);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const T = planFor(narrow);
  const D0 = Math.max(W, H) * 0.95;
  // The point it all goes to: his face at first, then, on the way in, a place well inside the screen.
  let F0 = { x: W / 2, y: H * 0.4 };
  let F = F0;
  let reach = Math.hypot(W, H) / 2;
  const S = { hero: [], me: null, next: null, plate: null, p: 0, goal: 0, raf: 0, slow: 0, n: 0 };

  // `at` is the point the camera looks along, and `f.D` how far away flat things sit.
  const common = (f, at) => {
    gl.useProgram(progs.plane);
    const u = U.plane;
    gl.uniform2f(u.uWH, W, H);
    gl.uniform2f(u.uF, at.x, at.y);
    gl.uniform1f(u.uD, f.D);
    gl.uniform2f(u.uRoll, Math.cos(f.roll), Math.sin(f.roll));
    gl.uniform1f(u.uW0, D0);
    gl.uniform1f(u.uTense, f.tense);
    gl.uniform1f(u.uPull, f.pull);
    gl.uniform1f(u.uReach, reach);
    return u;
  };

  const NONE = [0, 0, 0, 0];
  const drawPlane = (u, p) => {
    gl.bindTexture(gl.TEXTURE_2D, p.tex);
    gl.uniform3fv(u.uO, p.O);
    gl.uniform3fv(u.uU, p.U);
    gl.uniform3fv(u.uV, p.V);
    gl.uniform1f(u.uField, p.field ? 1 : 0);
    gl.uniform4fv(u.uTrail, p.trail ?? NONE);
    gl.uniform1f(u.uAlpha, p.alpha ?? 1);
    gl.uniform1f(u.uGain, p.gain ?? 1);
    gl.uniform4fv(u.uFog, p.fog ?? NONE);
    gl.uniform2fv(u.uFade, p.fade ?? [0, 0]);
    gl.uniform1f(u.uSoft, p.soft ?? 0);
    gl.uniform1f(u.uSweep, 2);
    gl.uniform4fv(u.uHeat, p.heat ?? NONE);
    const m = p.mesh ?? unit;
    gl.bindVertexArray(m.vao);
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
  };

  const sky = (at, plate, v) => {
    gl.disable(gl.BLEND);
    gl.useProgram(progs.sky);
    const u = U.sky;
    gl.bindTexture(gl.TEXTURE_2D, S.plate);
    gl.uniform2f(u.uWH, W, H);
    gl.uniform2f(u.uF, at.x, at.y);
    gl.uniform3f(u.uPlate, plate.x, plate.y, plate.s);
    for (const k of ['Theta', 'Zoom', 'Spin', 'Fast', 'Flow', 'Arc', 'Dim']) gl.uniform1f(u['u' + k], v[k]);
    gl.bindVertexArray(full.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
  };
  const into = (v) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, v.fbo);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  // The opening, going in.
  const before = (t) => {
    const p = clamp((t - T.pull) / (T.drop - T.pull), 0, 1.35);
    const q = Math.min(p, 1);
    const tense = smooth(0, T.drop * 0.62, t);
    const f = { tense, pull: p ** 1.35, roll: -0.09 * q ** 2, D: D0 * (1 - 0.2 * q ** 2) };
    into(views[0]);
    const big = Math.min(W, H);
    sky(F, { ...S.plate0, x: S.plate0.x + F.x - F0.x, y: S.plate0.y + F.y - F0.y }, {
      Theta: big * (0.05 * tense + 0.3 * smooth(0, 0.72, p)) * (1 - 0.86 * smooth(0.74, 1, p)),
      Zoom: 1 + 0.18 * tense + 2.1 * q ** 2.6,
      Spin: 0.12 * tense + 1.5 * q ** 2.2,
      Fast: 0.05 * tense + 0.95 * q ** 1.5,
      Flow: 0.05 * tense + 1.7 * q ** 3,
      Arc: smooth(0.02, 0.4, p) * (1 + 0.6 * q),
      Dim: 1 + 0.5 * tense,
    });
    const u = common(f, F);
    for (const h of S.hero.filter((h) => h.back)) piece(u, h, p);
    const m = S.me;
    if (m) {
      // He leans away first, then falls: slowly, then all at once, turning a little as he goes.
      const z = 0.16 * smooth(0, T.pull, t) + 0.5 * smooth(T.pull, T.drop, t) + 7.5 * q ** 3.4;
      const slide = smooth(0.15, 0.95, p);
      const cx = (m.x + m.w * m.fx - F0.x) * (1 - slide);
      const cy = (m.y + m.h * m.fy - F0.y) * (1 - slide);
      const yaw = 0.5 * q ** 2;
      drawPlane(u, {
        tex: m.tex,
        O: [cx - m.w * m.fx * Math.cos(yaw), cy - m.h * m.fy, z * D0 - m.w * m.fx * Math.sin(yaw)],
        U: [m.w * Math.cos(yaw), 0, m.w * Math.sin(yaw)],
        V: [0, m.h, 0],
        trail: [m.fx, m.fy, m.w / m.h, 1.15 * q ** 1.5],
        gain: 1 + 0.5 * q ** 3,
        fog: [0.55, 0.66, 1, 0.75 * smooth(0.62, 1, p)],
      });
    }
    for (const h of S.hero.filter((h) => !h.back)) piece(u, h, p);
  };
  const piece = (u, h, p) => drawPlane(u, { ...h, O: [0, 0, 0], U: [1, 0, 0], V: [0, 1, 0], field: true, alpha: 1 - smooth(1, 1.25, p), gain: 1 + 0.35 * p });

  // About, arriving: the camera is still going when it opens. He comes forward out of the light and stops
  // exactly where the page has him.
  const after = (t) => {
    const x = clamp((t - T.drop) / (T.end - T.drop));
    const k = 1 - (1 - x) ** 3.2;
    const left = 1 - k;
    const m = S.next;
    into(views[1]);
    sky(F, { x: F.x, y: F.y, s: Math.max(W, H) * 2.4 }, {
      Theta: Math.min(W, H) * 0.34 * left ** 1.6 * smooth(0, 0.12, x),
      Zoom: 1 / (1 + 2.4 * left ** 2),
      Spin: -1.1 * left ** 2,
      Fast: 0.95 * left ** 1.5,
      Flow: -1.5 * k,
      Arc: left ** 1.2 * 0.9,
      Dim: 1.5 * left,
    });
    const u = common({ tense: 0, pull: 0, roll: 0.1 * left ** 2, D: D0 }, F);
    const e = 1 - (1 - x) ** 2.8;
    const l = 1 - e;
    const yaw = -0.5 * l;
    const cx = (m.x - F.x) * e;
    const cy = (m.y - F.y) * e;
    if (x > 0.02)
      drawPlane(u, {
        tex: m.tex,
        O: [cx - (m.w / 2) * Math.cos(yaw), cy - m.h / 2, 4.2 * l ** 1.4 * D0 - (m.w / 2) * Math.sin(yaw)],
        U: [m.w * Math.cos(yaw), 0, m.w * Math.sin(yaw)],
        V: [0, m.h, 0],
        alpha: smooth(0.02, 0.1, x),
        fade: [1 - m.mask - 0.08, 0.88],
        gain: lerp(1.3, 1, k),
        fog: [0.72, 0.84, 1, 0.9 * (1 - smooth(0.06, 0.45, x))],
      });
  };

  const draw = (t) => {
    const u = Math.max(0, t - T.drop) / 1000;
    const p = clamp((t - T.pull) / (T.drop - T.pull));
    const pre = t < T.drop;
    // The front starts as a point, holds for a breath, then runs.
    const slide = smooth(T.pull * 0.5, T.pull + (T.drop - T.pull) * 0.62, t);
    F = { x: lerp(F0.x, W / 2, slide * 0.6), y: lerp(F0.y, H * (narrow ? 0.4 : 0.44), slide) };
    const run = clamp(u / 0.62);
    const waveR = pre ? 0 : 0.03 + 2.5 * run ** 1.9;
    const done = u > 0.62;
    if (!done) before(t);
    if (!pre) after(t);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(progs.post);
    const o = U.post;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, views[1].tex);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, views[0].tex);
    gl.uniform1i(o.uTex, 0);
    gl.uniform1i(o.uNext, 1);
    const aspect = W / H;
    gl.uniform2f(o.uC, F.x / W, 1 - F.y / H);
    // On a tall screen the light is measured a little larger, so it fills the frame it has.
    const tall = aspect < 1 ? 0.72 : 1;
    gl.uniform2f(o.uAsp, Math.max(1, aspect) * tall, Math.max(1, 1 / aspect) * tall);
    const tense = smooth(0, T.drop * 0.62, t);
    gl.uniform1f(o.uLens, 0.12 * tense + 0.9 * p ** 2.2);
    gl.uniform1f(o.uTwist, 0.05 * tense + 0.75 * p ** 2.6);
    const blur = 0.34 * p ** 3;
    const blurB = done ? 0.22 * Math.exp(-(u - 0.62) / 0.2) : 0.22;
    gl.uniform1f(o.uBlur, blur);
    gl.uniform1f(o.uBlurB, blurB);
    gl.uniform1i(o.uN, (pre ? blur : blurB) > 0.008 ? (narrow || tier === 'low' ? 8 : 14) : 1);
    gl.uniform1f(o.uCore, pre ? 1.5 * smooth(0.72, 1, p) ** 2 : 1.5 * Math.exp(-u / 0.16));
    gl.uniform1f(o.uWaveR, waveR);
    gl.uniform1f(o.uWave, pre || done ? 0 : 1 - run ** 3);
    gl.uniform1f(o.uAfter, done ? 1 : 0);
    gl.uniform1f(o.uSeed, (t * 0.061) % 91);
    gl.bindVertexArray(full.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // From the scroll to the scene's clock, in four beats: it holds its breath, lets go faster and faster, breaks
  // over the frame almost at once, and takes its time to settle.
  const WAVE = T.drop + 620;
  const clock = (p) => {
    if (p < 0.2) return 0.42 * T.drop * (p / 0.2) ** 1.5;
    if (p < 0.58) return T.drop * (0.42 + 0.58 * ((p - 0.2) / 0.38) ** 1.35);
    if (p < 0.7) return lerp(T.drop, WAVE, (p - 0.58) / 0.12);
    return lerp(WAVE, T.end, 1 - (1 - (p - 0.7) / 0.3) ** 1.9);
  };
  let last = 0;
  // It follows the scroll with a little weight, and never runs the whole way in under about a second.
  const frame = () => {
    S.raf = 0;
    const at = now();
    const dt = Math.min(50, last ? at - last : 16);
    const gap = S.goal - S.p;
    const step = gap * (1 - Math.exp(-dt / 90));
    const most = dt / (S.rush ? 260 : 1050);
    S.p = Math.abs(gap) < 0.0006 ? S.goal : S.p + clamp(step, -most, most);
    if (S.p > 0.002 && S.p < 0.998) draw(clock(S.p));
    self.postMessage({ type: 'at', p: S.p });
    // On hardware that cannot keep up, draw fewer pixels rather than fewer frames.
    if (last && at - last < 200 && S.n < 90) {
      S.n++;
      if (at - last > 26) S.slow++;
      if (S.slow === 9 && q > 0.8) {
        q = Math.max(0.8, q * 0.7);
        S.slow = 0;
        S.n = 0;
        canvas.width = Math.round(W * q);
        canvas.height = Math.round(H * q);
        size();
      }
    }
    last = at;
    if (S.p !== S.goal) S.raf = nextFrame(frame);
    else last = 0;
  };

  run = {
    go({ me, hero, focus, plate, next, p }) {
      F0 = focus;
      F = focus;
      reach = Math.hypot(Math.max(F.x, W - F.x), Math.max(F.y, H - F.y));
      S.plate = texture(plate.bmp);
      S.plate0 = plate;
      S.next = { ...next, tex: texture(next.bmp) };
      if (me) S.me = { ...me, tex: texture(me.bmp) };
      // Each hero piece keeps the shape the page gives it, as a fine mesh the field can pull apart.
      S.hero = hero.map((h) => {
        const nx = h.nx ?? 40;
        const ny = h.ny ?? 8;
        return { back: h.back, tex: texture(h.bmp), mesh: lattice(nx, ny, (x, y) => [h.x + x * h.w - F0.x, h.y + y * h.h - F0.y, x, y], 4) };
      });
      S.goal = p;
      S.p = p;
      frame();
    },
    to(p, snap, rush) {
      S.goal = p;
      S.rush = rush;
      if (snap) S.p = p;
      if (S.next && !S.raf) S.raf = nextFrame(frame);
    },
  };
  self.postMessage({ type: 'ready' });
}
