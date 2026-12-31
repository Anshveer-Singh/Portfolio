// The site's soundtrack and interface sounds, synthesised live with the Web Audio API: there are no audio files.
// An original phonk-style groove at 130 BPM: a distorted 808 kick and bass, a pitched cowbell riff,
// broken funk drums and a dark pad. Loaded only after the visitor turns sound on, and off again with one click.

const BPM = 130;
const SIX = 60 / BPM / 4; // one sixteenth note, in seconds
const BAR = SIX * 16;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const mod = (a, n) => ((a % n) + n) % n;

// D minor with a Phrygian turn, four bars: Dm, Dm, B flat, A.
const PROG = [
  { root: 38, chord: [62, 65, 69] },
  { root: 38, chord: [62, 65, 69] },
  { root: 34, chord: [58, 62, 65] },
  { root: 33, chord: [57, 61, 64] },
];
// Kick and 808 hits within a bar: [sixteenth, semitones above the root].
const LOW = [
  [0, 0],
  [3, 0],
  [7, 12],
  [10, 0],
  [13, 7],
];
// The cowbell riff, two bars long: [sixteenth, midi note].
const BELL = [
  [0, 81], [2, 81], [3, 82], [5, 81], [6, 79], [8, 77], [10, 79], [11, 81], [13, 74],
  [16, 81], [18, 81], [19, 84], [21, 82], [22, 81], [24, 79], [26, 77], [27, 75], [29, 74],
];
// The energy level each layer needs, how loud it plays, and how hard it is driven.
const NEED = { pad: 0, bell: 0, drums: 1, bass: 2, rolls: 3, top: 4 };
const VOL = { pad: 0.85, bell: 0.9, drums: 0.95, bass: 0.85, rolls: 0.6, top: 0.5 };
const DRIVE = { drums: 2.4, bass: 3.6, bell: 1.5 };
const DOMAIN = 32; // after the drop, two bars play at full energy

let ctx, master, music, dark, fx, verb, echo, noise, analyser, timer, stopping, penGain, penTone;
let step = 0;
let next = 0;
let level = 0;
let boostTo = 0; // full energy until this step
let running = false;
let onBeat = null;
const inp = {};
const layer = {};

function noiseBuffer() {
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function impulse(seconds, decay) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
  }
  return b;
}

function shaper(k) {
  const s = ctx.createWaveShaper();
  const c = new Float32Array(1024);
  for (let i = 0; i < c.length; i++) {
    const x = (i / (c.length - 1)) * 2 - 1;
    c[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  s.curve = c;
  s.oversample = '2x';
  return s;
}

function lowpass(f, q = 0.7) {
  const n = ctx.createBiquadFilter();
  n.type = 'lowpass';
  n.frequency.value = f;
  n.Q.value = q;
  return n;
}

function setup() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = 0;
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -10;
  limit.knee.value = 4;
  limit.ratio.value = 10;
  limit.attack.value = 0.003;
  limit.release.value = 0.14;
  analyser = ctx.createAnalyser();
  analyser.fftSize = 64;
  analyser.smoothingTimeConstant = 0.7;
  master.connect(limit).connect(analyser).connect(ctx.destination);

  // The music runs through a lowpass, so it can be darkened as a whole.
  music = ctx.createGain();
  music.gain.value = 0.6;
  dark = lowpass(20000);
  music.connect(dark).connect(master);
  fx = ctx.createGain();
  fx.gain.value = 0.6;
  fx.connect(master);

  verb = ctx.createConvolver();
  verb.buffer = impulse(2.2, 3);
  const wet = ctx.createGain();
  wet.gain.value = 0.2;
  verb.connect(wet).connect(master);

  echo = ctx.createDelay(1);
  echo.delayTime.value = SIX * 3;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.28;
  const echoOut = ctx.createGain();
  echoOut.gain.value = 0.22;
  echo.connect(lowpass(3200)).connect(feedback).connect(echo);
  echo.connect(echoOut).connect(music);

  noise = noiseBuffer();
  for (const k of Object.keys(NEED)) {
    inp[k] = ctx.createGain();
    layer[k] = ctx.createGain();
    layer[k].gain.value = 0;
    let at = inp[k];
    if (DRIVE[k]) at = at.connect(shaper(DRIVE[k]));
    if (k === 'bass') at = at.connect(lowpass(1300));
    at.connect(layer[k]).connect(music);
  }

  // A marker on paper, louder the faster the line is drawn.
  const s = ctx.createBufferSource();
  s.buffer = noise;
  s.loop = true;
  penTone = ctx.createBiquadFilter();
  penTone.type = 'bandpass';
  penTone.frequency.value = 2200;
  penTone.Q.value = 0.9;
  penGain = ctx.createGain();
  penGain.gain.value = 0;
  s.connect(penTone).connect(penGain).connect(fx);
  s.start();
}

const env = (g, t, peak, attack, end) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
};

function burst(t, len, type, freq, peak, dest, q = 0.8) {
  const s = ctx.createBufferSource();
  s.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, peak, 0.002, t + len);
  s.connect(f).connect(g).connect(dest);
  s.start(t, Math.random() * 0.5);
  s.stop(t + len + 0.02);
  return g;
}

function kick(t) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(200, t);
  o.frequency.exponentialRampToValueAtTime(55, t + 0.07);
  o.frequency.exponentialRampToValueAtTime(44, t + 0.3);
  g.gain.setValueAtTime(1, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  o.connect(g).connect(inp.drums);
  o.start(t);
  o.stop(t + 0.34);
  burst(t, 0.014, 'highpass', 2800, 0.3, inp.drums);
}

function bass(t, m, len, from) {
  const o = ctx.createOscillator();
  const f = mtof(m);
  if (from) {
    o.frequency.setValueAtTime(mtof(from), t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.1);
  } else {
    o.frequency.setValueAtTime(f * 1.8, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.035);
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.62, t + 0.006);
  g.gain.setValueAtTime(0.62, t + len * 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(inp.bass);
  o.start(t);
  o.stop(t + len + 0.02);
}

// The 808 cowbell: two square waves a fifth-and-a-bit apart, through a bandpass, pitched to play a riff.
function bell(t, m, peak, dest) {
  const f = mtof(m);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = f * 1.7;
  bp.Q.value = 1.3;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = f * 0.85;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.002);
  g.gain.exponentialRampToValueAtTime(peak * 0.32, t + 0.045);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
  for (const r of [1, 1.4818]) {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = f * r;
    o.connect(bp);
    o.start(t);
    o.stop(t + 0.38);
  }
  bp.connect(hp).connect(g);
  g.connect(dest);
  g.connect(echo);
}

function clap(t, peak = 0.62) {
  const s = ctx.createBufferSource();
  s.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1500;
  f.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  for (const o of [0, 0.01, 0.021]) {
    g.gain.setValueAtTime(peak, t + o);
    g.gain.exponentialRampToValueAtTime(peak * 0.12, t + o + 0.008);
  }
  g.gain.setValueAtTime(peak * 0.8, t + 0.031);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  s.connect(f).connect(g);
  g.connect(inp.drums);
  g.connect(verb);
  s.start(t);
  s.stop(t + 0.24);
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(230, t);
  o.frequency.exponentialRampToValueAtTime(160, t + 0.07);
  const b = ctx.createGain();
  env(b, t, peak * 0.5, 0.002, t + 0.09);
  o.connect(b).connect(inp.drums);
  o.start(t);
  o.stop(t + 0.1);
}

const hat = (t, open, peak, dest = inp.drums) => burst(t, open ? 0.16 : 0.035, 'highpass', 8200, peak, dest, 0.7);

// A funk-style tom.
function tom(t, peak) {
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(240, t);
  o.frequency.exponentialRampToValueAtTime(120, t + 0.12);
  const g = ctx.createGain();
  env(g, t, peak, 0.002, t + 0.16);
  o.connect(g).connect(inp.rolls);
  o.start(t);
  o.stop(t + 0.18);
}

function pad(t, notes, len, dest = inp.pad, from = 900, to = 900) {
  const f = lowpass(from, 1.2);
  if (to !== from) f.frequency.exponentialRampToValueAtTime(to, t + len);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.06, t + 0.3);
  g.gain.setValueAtTime(0.06, t + len - 0.2);
  g.gain.linearRampToValueAtTime(0.0001, t + len + 0.4);
  f.connect(g);
  g.connect(dest);
  g.connect(verb);
  for (const m of notes) {
    for (const cents of [-11, 9]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mtof(m);
      o.detune.value = cents;
      o.connect(f);
      o.start(t);
      o.stop(t + len + 0.5);
    }
  }
}

function crash(t, peak, dest) {
  const g = burst(t, 1.6, 'highpass', 3800, peak, dest, 0.5);
  g.connect(verb);
}

// One bar of build before the groove: a clock ticks slower and slower, everything sinks
// under a closing filter, and time stops. Then the drop.
// The riser into the drop, from t to the drop at end: usually one bar, shorter when joining late.
function build(t, end = t + BAR) {
  if (end - t < 0.7) return;
  pad(t, PROG[0].chord, end - t - 0.1, fx, 2400, 220);
  const r = ctx.createBufferSource();
  r.buffer = noise;
  r.loop = true;
  const rf = ctx.createBiquadFilter();
  rf.type = 'bandpass';
  rf.Q.value = 2;
  rf.frequency.setValueAtTime(400, t);
  rf.frequency.exponentialRampToValueAtTime(6500, end - 0.35);
  const rg = ctx.createGain();
  rg.gain.setValueAtTime(0.0001, t);
  rg.gain.exponentialRampToValueAtTime(0.16, end - 0.4);
  rg.gain.exponentialRampToValueAtTime(0.0001, end - 0.3);
  r.connect(rf).connect(rg).connect(fx);
  r.start(t);
  r.stop(end);
  const sink = ctx.createOscillator();
  sink.type = 'sawtooth';
  sink.frequency.setValueAtTime(mtof(50), t);
  sink.frequency.exponentialRampToValueAtTime(mtof(22), end - 0.3);
  const sf = lowpass(900);
  sf.frequency.exponentialRampToValueAtTime(90, end - 0.3);
  const sg = ctx.createGain();
  sg.gain.setValueAtTime(0.0001, t);
  sg.gain.exponentialRampToValueAtTime(0.1, t + 0.6);
  sg.gain.exponentialRampToValueAtTime(0.0001, end - 0.3);
  sink.connect(sf).connect(sg).connect(fx);
  sink.start(t);
  sink.stop(end);
  // The clock slows down and stops.
  [0, 0.3, 0.57, 0.81, 1.02, 1.19, 1.32].forEach((o, i) => {
    const c = ctx.createOscillator();
    c.type = 'square';
    c.frequency.value = 1900 - i * 120;
    const g = ctx.createGain();
    env(g, t + o, 0.05, 0.001, t + o + 0.025);
    c.connect(g).connect(fx);
    c.start(t + o);
    c.stop(t + o + 0.04);
  });
  // The drop: a distorted sub hit and a crash.
  const boom = ctx.createOscillator();
  boom.frequency.setValueAtTime(90, end);
  boom.frequency.exponentialRampToValueAtTime(30, end + 1.2);
  const bg = ctx.createGain();
  env(bg, end, 0.85, 0.004, end + 1.4);
  boom.connect(shaper(3)).connect(bg).connect(fx);
  boom.start(end);
  boom.stop(end + 1.5);
  crash(end, 0.22, fx);
}

// Skip building notes for layers that are silent and staying silent.
const live = (k, L) => L >= NEED[k] || layer[k].gain.value > 0.002;

function play(s, t) {
  if (s === -16) build(t);
  const b = mod(s, 16);
  if (b % 4 === 0 && onBeat) {
    const wait = Math.max(0, (t - ctx.currentTime) * 1000);
    const detail = { i: Math.floor(s / 4), bar: b === 0, drop: s === 0 };
    setTimeout(() => onBeat?.(detail), wait);
  }
  if (s < 0) return;
  const L = s < boostTo ? 4 : level;
  const bar = Math.floor(s / 16) % 4;
  const p = PROG[bar];
  if (b === 0 && live('pad', L)) pad(t, p.chord, BAR);
  if (live('bell', L)) {
    for (const [st, m] of BELL) if (st === s % 32) bell(t, m, L > 0 ? 0.5 : 0.34, inp.bell);
  }
  if (live('drums', L)) {
    for (const [st] of LOW) if (st === b) kick(t);
    if (b === 4 || b === 12) clap(t);
    if (b % 2 === 0) hat(t, b === 6, b % 4 === 0 ? 0.07 : 0.05);
  }
  if (live('bass', L)) {
    const k = LOW.findIndex(([st]) => st === b);
    if (k >= 0) {
      const nextAt = k + 1 < LOW.length ? LOW[k + 1][0] : 16;
      const m = p.root + LOW[k][1];
      const prev = k > 0 ? p.root + LOW[k - 1][1] : null;
      bass(t, m, Math.min(0.9, (nextAt - b) * SIX + 0.04), k === 3 && prev !== m ? prev : null);
    }
  }
  if (live('rolls', L)) {
    if (b === 5 || b === 9) tom(t, 0.42);
    if (bar % 2 === 1 && b >= 14) for (let r = 0; r < 2; r++) hat(t + r * SIX * 0.5, false, 0.045, inp.rolls);
    if (s % 64 >= 60) clap(t, 0.3);
  }
  if (live('top', L)) {
    if (s % 64 === 0) crash(t, 0.16, inp.top);
    for (const [st, m] of BELL) if (st === s % 32 && st % 4 === 0) bell(t, m - 12, 0.3, inp.top);
    if (b % 2 === 1) hat(t, false, 0.03, inp.top);
  }
}

function schedule() {
  while (next < ctx.currentTime + 0.12) {
    play(step, next);
    next += SIX;
    step++;
    if (step === boostTo) levels(level, next, 1.4);
  }
}

// Fades each layer to where energy level n wants it, starting at time t.
function levels(n, t, ramp) {
  for (const k of Object.keys(layer)) {
    const g = layer[k].gain;
    const v = n >= NEED[k] ? VOL[k] : 0;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    if (ramp) g.linearRampToValueAtTime(v, t + ramp);
    else g.setValueAtTime(v, t);
  }
}

/** Energy from 0 (pad and cowbell) to 4 (everything). */
export function setLevel(n) {
  level = n;
  if (!ctx || !running || step < boostTo) return;
  levels(n, ctx.currentTime, 1.4);
}

/**
 * Starts the music with one bar of build. Resolves with how many milliseconds until the drop.
 * Given dropAt, the milliseconds until a drop that is already on its way (or since one that has passed),
 * it joins that timeline instead: a shorter build that lands on it, or straight into the music after it.
 */
export async function start(beat, dropAt = null) {
  setup();
  onBeat = beat ?? null;
  clearTimeout(stopping);
  await ctx.resume();
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(master.gain.value, t);
  master.gain.linearRampToValueAtTime(0.55, t + 0.2);
  if (running) return { dropIn: 0 };
  running = true;
  boostTo = DOMAIN;
  const latency = ctx.outputLatency || ctx.baseLatency || 0;
  let drop;
  if (dropAt === null || !Number.isFinite(dropAt) || dropAt / 1000 - latency > BAR + 0.1) {
    step = -16;
    next = t + 0.1;
    drop = next + BAR;
    levels(0, t, 0);
  } else {
    // Heard at dropAt from now, so scheduled a little earlier to cover the output's delay.
    drop = t + dropAt / 1000 - latency;
    if (drop > t + 0.06) {
      step = Math.max(-16, -Math.floor((drop - t - 0.05) / SIX));
      next = drop + step * SIX;
      levels(0, t, 0);
      if (step > -16) build(t + 0.02, drop);
    } else {
      step = Math.ceil((t + 0.06 - drop) / SIX);
      next = drop + step * SIX;
      levels(step < boostTo ? 4 : level, t, 0.05);
    }
  }
  if (step < 0) levels(4, drop, 0);
  timer = setInterval(schedule, 25);
  schedule();
  return { dropIn: (drop - ctx.currentTime + latency) * 1000 };
}

/** Starts the build again so that its drop lands dropAt milliseconds from now, while the music is playing. */
export function cue(dropAt) {
  if (!ctx || !running) return;
  const t = ctx.currentTime;
  const drop = t + dropAt / 1000 - (ctx.outputLatency || ctx.baseLatency || 0);
  if (!(drop > t + 0.3)) return;
  step = Math.max(-15, -Math.floor((drop - t - 0.05) / SIX));
  next = drop + step * SIX;
  boostTo = DOMAIN;
  levels(0, t, 0.12);
  build(t + 0.02, drop);
  levels(4, drop, 0);
}

export function stop() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(master.gain.value, t);
  master.gain.linearRampToValueAtTime(0, t + 0.3);
  penGain.gain.cancelScheduledValues(t);
  penGain.gain.setValueAtTime(0, t);
  clearTimeout(stopping);
  stopping = setTimeout(() => {
    clearInterval(timer);
    running = false;
    ctx.suspend();
  }, 360);
}

export function pause(hidden) {
  if (!ctx || !running) return;
  if (hidden) ctx.suspend();
  else ctx.resume();
}

/** The pen's scratch: v from 0 (still) to 1 (drawing fast). */
export function setPen(v) {
  if (!ctx || !running) return;
  const t = ctx.currentTime;
  const k = Math.min(1, Math.max(0, v));
  penGain.gain.setTargetAtTime(k * 0.05, t, 0.05);
  penTone.frequency.setTargetAtTime(1500 + k * 2600, t, 0.08);
}

/** Four bands, 0 to 1, for the equaliser. */
export function bands() {
  if (!analyser || !running) return [0, 0, 0, 0];
  const d = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(d);
  const pick = (a, b) => {
    let s = 0;
    for (let i = a; i < b; i++) s += d[i];
    return Math.min(1, s / (b - a) / 200);
  };
  return [pick(0, 2), pick(2, 5), pick(5, 10), pick(10, 20)];
}

function tone(t, f0, f1, len, type, peak) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
  const g = ctx.createGain();
  env(g, t, peak, 0.003, t + len);
  o.connect(g).connect(fx);
  o.start(t);
  o.stop(t + len + 0.02);
}

function hiss(t, len, from, to, peak, type = 'bandpass') {
  const s = ctx.createBufferSource();
  s.buffer = noise;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + len);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + len * 0.45);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(fx);
  g.connect(verb);
  s.start(t);
  s.stop(t + len + 0.02);
}

/** Interface sounds, in the music's key. */
export function sfx(name) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + 0.005;
  switch (name) {
    case 'tick':
      tone(t, 2900, 2900, 0.025, 'sine', 0.035);
      break;
    case 'click':
      bell(t, 86, 0.12, fx);
      break;
    case 'whoosh':
      hiss(t, 0.6, 280, 4600, 0.18);
      break;
    case 'glitch':
      for (let i = 0; i < 5; i++) tone(t + i * 0.03, 200 + Math.random() * 1800, 80 + Math.random() * 600, 0.028, 'square', 0.04);
      hiss(t, 0.16, 6000, 900, 0.1, 'highpass');
      break;
    case 'down':
      tone(t, 520, 70, 0.55, 'sawtooth', 0.1);
      hiss(t, 0.4, 2000, 200, 0.07);
      break;
    case 'up':
      bell(t, 74, 0.16, fx);
      bell(t + SIX, 77, 0.16, fx);
      bell(t + SIX * 2, 81, 0.18, fx);
      bell(t + SIX * 3, 86, 0.2, fx);
      break;
    case 'snap':
      tone(t, 1900, 1100, 0.05, 'square', 0.045);
      hiss(t, 0.07, 5200, 2500, 0.05, 'highpass');
      break;
    case 'scan':
      tone(t, 140, 420, 0.45, 'sawtooth', 0.035);
      break;
    case 'start':
      bell(t, 81, 0.14, fx);
      break;
    default:
  }
}
