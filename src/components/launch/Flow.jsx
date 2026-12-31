'use client';

import { useEffect, useRef } from 'react';
import { intro } from './introState';
import { globe } from './Planets';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// Slow to leave, quick across, slow to land.
const travel = (x) => {
  const t = clamp(x);
  return t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
};

// Where an element is on the page, leaving out any transform or pinning it has at the moment.
const box = (el, root) => {
  let x = 0;
  let y = 0;
  for (let n = el; n && n !== root; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, r: x + el.offsetWidth, b: y + el.offsetHeight, w: el.offsetWidth, h: el.offsetHeight, m: y + el.offsetHeight / 2 };
};

const curve = (p) => {
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
    for (let s = 0; s < 18; s++) {
      const t = s / 18;
      out.push([0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)));
    }
  }
  out.push(p[p.length - 1]);
  return out;
};

const bez = (a, b, c, d, n) =>
  Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const u = 1 - t;
    return [0, 1].map((m) => u ** 3 * a[m] + 3 * u * u * t * b[m] + 3 * u * t * t * c[m] + t ** 3 * d[m]);
  });

/**
 * One route: along something in the section being left, through the space between, and along something in the
 * next. A length of light covers the first part at the start and the last part at the end.
 */
const route = (src, via, dst, o = {}) => {
  const from = src[src.length - 1];
  const pts = [...src, ...curve([from, ...via, dst[0]]), ...dst];
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, at, a: at[src.length - 1], b: at[pts.length - dst.length], len: at[at.length - 1], z: 0.5, late: 0, ...o };
};

/** The six passages. Each is measured from the layout, and keeps to margins and gaps so it never runs through words. */
function routes(main, W) {
  const $ = (q) => main.querySelector(q);
  const all = (q) => [...main.querySelectorAll(q)].map((e) => box(e, main));
  const at = (q) => box($(q), main);
  const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) : 0.5));
  // About is pinned while the way in plays, so it is measured from its own corner and placed where it comes to rest.
  const ab = $('.ab');
  const top = at('#about').y;
  const inAbout = (e) => {
    const b = box(e, ab);
    return { ...b, y: b.y + top, b: b.b + top, m: b.m + top };
  };
  const copy = inAbout($('.ab-copy'));
  const ways = [...ab.querySelectorAll('.ab-ways li')].map(inAbout);
  const abEnd = top + ab.offsetHeight;
  const [xp, wk, ed, cp, ct] = ['#experience', '#work', '#education', '#skills', '#contact'].map(at);
  const gut = parseFloat(getComputedStyle($('#experience')).paddingLeft);
  const lane = gut * 0.5;

  // A wide band of light comes in beside him, passes behind him, and on his other side parts into the three
  // things he works on. It is as tall as his head and some of it clears the top, so it is plainly behind him
  // and not coming from him. A few lines pass the names by, down to the next section.
  const nod = (k) => [ways[k].x - 14, ways[k].m];
  const [IN, BY] = [24, 6];
  const me = inAbout($('.ab-me'));
  // Where his hair ends on either side.
  const [hl, hr] = [me.x + me.w * 0.24, me.x + me.w * 0.75];
  const wide = Math.max(60, Math.min(190, W * 0.125, ways[0].x - 30 - (hr + 30)));
  const stream = (i) => {
    const off = i / (IN + BY - 1);
    const k = Math.floor((i / IN) * 3);
    const x = ways[0].x - 16;
    const a = Math.max(top + 78, me.y + me.h * 0.1);
    const y = lerp(a, me.y + me.h * 0.5, off);
    const behind = bez([-30, y + 46 - off * 10], [hl, y + 30], [hr - (hr - hl) * 0.45, y - 14], [hr, y], 26);
    if (i >= IN) {
      const n = i - IN;
// Round under his shoulder and away to the left, where the next section starts.
      const end = [x - 40 - wide * 1.1 + n * 5, abEnd - 22 + n * 4];
      return [...behind, ...bez([hr, y], [hr + wide * 1.5, y + 6], [end[0] + wide * 1.15, end[1] - 34], end, 30).slice(1)];
    }
    const n = nod(k);
    const col = x - 26 - off * wide;
    return [...behind, ...bez([hr, y], [col, y + 10], [col - 14, n[1]], n, 30).slice(1)];
  };
  const river = seq(IN, (i, z) => {
    const pts = stream(i);
    const at = [0];
    for (let m = 1; m < pts.length; m++) at.push(at[m - 1] + Math.hypot(pts[m][0] - pts[m - 1][0], pts[m][1] - pts[m - 1][1]));
    return { pts, at, len: at[at.length - 1], z, k: Math.floor((i / IN) * 3), seed: (i * 0.618) % 1 };
  });
  const by = seq(BY, (i) => stream(IN + i));

  // The timeline.
  const ln = at('.xp-line');
  const time = [[-5, 20], [0, 52], [33, 96], [80, 28], [101, 50]].map(([x, y]) => [ln.x + (x / 100) * ln.w, ln.y + (y / 128) * ln.h]);

  // The planes behind the chosen project: each a little further back, and as far in on the left as on the right.
  const f = at('.wk-art');
  const plane = (k) => {
    const o = (k + 1) * 8;
const d = o * 1.6;
    return { bl: [f.x + d, f.y], tl: [f.x + d, f.y - o], tr: [f.r - d, f.y - o], br: [f.r - d, f.y] };
  };

  // The layers of the degree, and the ray that goes down through them.
  const lay = all('.ed-s li');
  const s = at('.ed-s');
  const rw = 104;
  const RAY = [[40, 48, 54, 58], [44, 58, 70, 78], [52, 68, 84, 97]];
  const sink = (k) => {
    const y = [lay[0].y, lay[1].y, lay[2].y, lay[2].b];
    const x = RAY[k].map((v) => s.x + (v / 100) * rw);
    return [[lay[k].r, lay[k].y], ...y.slice(k).map((v, i) => [x[i + k], v])];
  };

  // Capabilities: a stem down the margin with a branch to each kind of skill.
  const rows = all('.cp-r');
  const ry = rows.map((r) => r.y + 30);
  const twig = (i) => [[lane, ry[i]], [rows[i].x - 12, ry[i]]];

  // Down the margin past the last row before turning, so nothing runs under its name.
  const foot = rows[rows.length - 1].b;
  const turn = (i) => [[lane, foot - 40], [lane + 7, foot - 6], [lane + 34, foot + 18 + i * 2], [lane + 110, foot + 38 + i * 4]];

  // One horizon, met from both ends.
  const { r: big, h: H } = globe(W);
  const ground = Array.from({ length: 48 }, (_, k) => {
    const x = lerp(-24, W + 24, k / 47);
    return [x, ct.b - H + big - Math.sqrt(big ** 2 - (x - W / 2) ** 2)];
  });

  return [
    { rest: top, river, list: by.map((b, i) => route([b[0]], [], b.slice(1), { z: i / BY, late: 0.1 + i * 0.02 })) },
    // What passed the names by runs on under them, gathers in the gap and goes along the timeline.
    {
      from: xp.y,
      list: by.map((b, i) => route(b, [[W * 0.2, abEnd + 22 + i * 5], [W * 0.05, xp.y + 44 + i * 5], [-50, xp.y + 84 + i * 3], [-60, time[0][1] - 24]], time, { z: i / 5, late: i * 0.032 })),
    },
    // The timeline runs off its far end, folds round, and splits along the edges of the first project.
    {
      from: wk.y,
      list: seq(6, (i, z) => {
        const p = plane(i % 3);
        return route(time, [[W - 8 - i * 5, lerp(xp.y, xp.b, 0.62)], [W - 14 - i * 5, wk.y - 10], [W - 18 - i * 3, f.y - 90]], i % 2 ? [p.tr, p.br] : [p.tr, p.tl, p.bl], { z, late: z * 0.14 });
      }),
    },
    // The frame opens at its corner and each plane slides down to become a layer.
    {
      from: ed.y,
      list: seq(6, (i, z) => {
        const p = plane(i % 3);
        const x = W - 14 - (i % 3) * 13;
        return route([p.bl, p.tl, p.tr, p.br], [[x, f.y + 40], [x, f.b + 60], [x, wk.b - 30], [W + 16, lay[i % 3].y - 60]], sink(i % 3), { z, late: (i % 3) * 0.1 });
      }),
    },
    // What sank through the layers gathers, crosses under the page's edge, and branches to every kind of skill.
    {
      from: cp.y,
      node: true,
      list: seq(rows.length, (i, z) => {
        const g = sink(i % 3);
        return route(g, [[g[g.length - 1][0] - 20, ed.b - 50 + i * 6], [W * 0.3, cp.y - 24 + i * 11], [lane + 18, cp.y + 60]], [[lane, ry[0]], ...twig(i)], { z, row: i, late: z * 0.22 });
      }),
    },
    // Every branch comes back to the stem, and the stem lies down into the horizon.
    {
      from: ct.y,
      list: seq(rows.length, (i, z) => {
        const stem = [...twig(i)].reverse().concat([[lane, ry[ry.length - 1]]]);
        const half = ground.length / 2;
        if (i % 2 === 0) return route(stem, [[lane - 2, ct.y + 40], [lane - 4 - i, ct.b - H * 2.2], [-22, ct.b - H]], ground.slice(0, half + 1), { z, row: i, late: z * 0.1 });
        const far = W - lane + 2 + i;
        return route(stem, [...turn(i), [W * 0.3, cp.b - 26 + i * 7], [W * 0.72, ct.y + 8 + i * 7], [far, ct.y + 190], [far, ct.b - H * 2.2], [W + 22, ct.b - H]], ground.slice(half).reverse(), { z, row: i, late: z * 0.1 });
      }),
    },
  ].map((p) => ({ ...p, ed: [ed.y + 40, ed.b - 40] }));
}

/**
 * On a phone the room is between things, not beside them. So nothing runs down an edge: ribbons cross the whole
 * width in the gaps, leave the screen on one side and come back in from it at the next. Each stays inside its gap.
 */
function crossings(main, W) {
  const $ = (q) => main.querySelector(q);
  const at = (q) => box($(q), main);
  const all = (q) => [...main.querySelectorAll(q)].map((e) => box(e, main));
  const ab = $('.ab');
  const top = at('#about').y;
  const inAbout = (q) => [...ab.querySelectorAll(q)].map((e) => {
    const b = box(e, ab);
    return { ...b, y: b.y + top, b: b.b + top };
  });
  const [xp, wk, ed, cp, ct] = ['#experience', '#work', '#education', '#skills', '#contact'].map(at);
  const stops = all('.xp-i');
  const rows = all('.cp-r');
  const list = [];
  const add = (a, b, n, o = {}) => {
    const h = Math.min(116, b - a - 12);
    if (h > 18) list.push({ m: (a + b) / 2, h: h / 2, n, dir: list.length % 2 ? 1 : -1, seed: (list.length * 0.618) % 1, ...o });
  };
  const ways = inAbout('.ab-ways li');
  ab.querySelectorAll('.ab-ways li').forEach((e, k) => add(ways[k].y, ways[k].y + parseFloat(getComputedStyle(e).paddingTop), 7, { k, about: true }));
  add(inAbout('.ab-now')[0].b, at('#xp-h').y, 12);
  main.querySelectorAll('.xp-i').forEach((e, i) => i && add(stops[i].y, stops[i].y + parseFloat(getComputedStyle(e).paddingTop), 8));
  add(stops[stops.length - 1].b, at('.wk h2').y, 12);
  main.querySelectorAll('.ed-s li').forEach((e) => {
    const y = box(e, main).y;
    add(y, y + parseFloat(getComputedStyle(e).paddingTop), 6, { pale: true });
  });
  add(ed.b, at('.cp h2').y, 10);
  main.querySelectorAll('.cp-r').forEach((e, row) => add(rows[row].y, rows[row].y + parseFloat(getComputedStyle(e).paddingTop), 3, { row }));
  add(rows[rows.length - 1].b, at('.ct h2').y, 12);

  // Beside him and then behind him, from one side of the screen to the other.
  const me = inAbout('.ab-me')[0];
  const [hl, hr] = [me.x + me.w * 0.24, me.x + me.w * 0.75];
  const N = 18;
  // Never as low as his name, however short the screen is.
  const foot = Math.min(me.y + me.h * 0.47, inAbout('.ab-copy')[0].y - 52);
  const river = Array.from({ length: N }, (_, i) => {
    const off = i / (N - 1);
    const y = lerp(Math.max(top + 80, me.y + me.h * 0.1), foot, off);
    const pts = [...bez([-30, y + 58 - off * 20], [hl * 0.5, y + 44], [lerp(hl, hr, 0.4), y - 14], [hr, y], 24), ...bez([hr, y], [hr + 24, y + 5], [W + 10, y + 16], [Math.max(W, hr) + 40, y + 30], 8).slice(1)];
    const at = [0];
    for (let m = 1; m < pts.length; m++) at.push(at[m - 1] + Math.hypot(pts[m][0] - pts[m - 1][0], pts[m][1] - pts[m - 1][1]));
    return { pts, at, len: at[at.length - 1], z: off, k: i % 3, seed: (i * 0.618) % 1 };
  });
  return Object.assign([{ rest: top, river }, ...[xp, wk, ed, cp, ct].map((b) => ({ from: b.y }))], { list });
}

/**
 * The light that carries one section into the next. While a section is being read it lies still along something
 * that is there: a timeline, a frame, a layer. Between two it leaves along its route, bunches and brightens
 * where they meet, and comes to rest on the next. The scroll is its only clock, so it runs backwards too. The
 * same reading gives the stylesheet `--in` and `--out`. With reduced motion each resting line is just drawn.
 */
export default function Flow() {
  const ref = useRef(null);

  useEffect(() => {
    const cv = ref.current;
    const main = cv.closest('main');
    const g = cv.getContext('2d');
    if (!g) return undefined;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const secs = [...main.querySelectorAll('.sec')];
    const rows = [...main.querySelectorAll('.cp-r')];
    const last = new Map();
    let S = null;
    let W = 0;
    let vh = 0;
    let q = 1;
    let raf = 0;
    let stale = true;
    // Which of the three things in About is being pointed at, since when, and how bright each one's share is.
    let way = null;
    let lit = -1e4;
    const glow = [1, 1, 1];
    let before = 0;
    let drawn = 0;
    let moved = true;
    // How far the light has come in behind him.
    let came = 0;
    let clock = 0;

    const set = (k, name, v) => {
      const s = v.toFixed(3);
      if (last.get(name + k) === s) return;
      last.set(name + k, s);
      secs[k].style.setProperty(name, s);
    };
    const measure = () => {
      stale = false;
      W = main.clientWidth;
      vh = innerHeight;
      q = Math.min(W < 900 ? 2 : 1.5, devicePixelRatio || 1);
      // Sizing a canvas wipes it and costs a frame, so only when it has really changed.
      const [cw, ch] = [Math.round(W * q), Math.round(vh * 1.5 * q)];
      if (cv.width !== cw) cv.width = cw;
      if (cv.height !== ch) cv.height = ch;
      cv.style.height = `${vh * 1.5}px`;
      S = W < 900 ? crossings(main, W) : routes(main, W);
    };

    // The part of a route between two lengths, as a few strokes so its tail can be fainter than its head.
    const lay = (r, u, v, bright, swell, ed) => {
      if (v - u < 1) return;
      const n = swell > 0.02 ? 9 : 3;
      for (let c = 0; c < n; c++) {
        const [s, e] = [lerp(u, v, c / n), lerp(u, v, (c + 1) / n)];
        const point = (d, i) => {
          const f = clamp((d - r.at[i - 1]) / (r.at[i] - r.at[i - 1] || 1));
          return [lerp(r.pts[i - 1][0], r.pts[i][0], f), lerp(r.pts[i - 1][1], r.pts[i][1], f)];
        };
        let i = 1;
        while (i < r.at.length - 1 && r.at[i] <= s) i++;
        const p0 = point(s, i);
        g.beginPath();
        g.moveTo(...p0);
        for (; i < r.at.length && r.at[i] < e; i++) g.lineTo(...r.pts[i]);
        g.lineTo(...point(e, Math.min(i, r.at.length - 1)));
        const pale = p0[1] > ed[0] && p0[1] < ed[1];
        const col = pale ? '62,92,232' : '196,210,255';
        const a = bright * lerp(1, 0.12 + 0.88 * ((c + 1) / n) ** 1.4, swell);
        const w = lerp(1.2, 0.8 + 2.2 * r.z, swell);
        if (swell > 0.05) {
          g.strokeStyle = `rgba(${col},${a * 0.14})`;
          g.lineWidth = w * 5;
          g.stroke();
        }
        g.strokeStyle = `rgba(${col},${a})`;
        g.lineWidth = w;
        g.stroke();
      }
    };
    const chosen = () => rows.some((r) => 'on' in r.dataset);
    const paint = (p, T, front) => {
      const pick = chosen();
      for (const r of p.list) {
        const t = clamp((T * 1.22 - r.late) / (1.22 - 0.22));
        // It draws itself in a touch before it goes; the head leads and the tail is slow to let go.
        const coil = Math.sin(Math.PI * clamp(t / 0.2)) * Math.min(30, r.a * 0.2);
        const head = front === undefined ? lerp(r.a, r.len, travel(t * 1.2)) - coil : r.len * front;
        const tail = front === undefined ? lerp(0, r.b, travel(t * 1.2 - 0.2)) : 0;
        const swell = front === undefined ? Math.sin(Math.PI * t) : 0;
        const on = r.row === undefined || !pick ? 1 : 'on' in rows[r.row].dataset ? 1.7 : 0.4;
        lay(r, tail, head, Math.min(1, lerp(0.46, 0.8, swell) * on), swell, p.ed);
        if (p.node && t > 0.9) {
          const [x, y] = r.pts[r.pts.length - 1];
          g.fillStyle = `rgba(223,232,255,${Math.min(1, 0.85 * on)})`;
          g.beginPath();
          g.arc(x, y, 3 * smooth(0.9, 1, t), 0, 7);
          g.fill();
        }
      }
    };

    // The stream beside About. It comes in with the words and drains into the three names as the page moves on.
    // While it is on screen it never lies quite still: it sways a little, and glints travel down it.
    const flow = (list, T, gone, now) => {
      const dt = Math.min(60, now - before);
      before = now;
      for (const k of [0, 1, 2]) glow[k] += ((way === null ? 1 : way === k ? 1.9 : 0.34) - glow[k]) * (still ? 1 : 1 - Math.exp(-dt / 130));
      const s = now / 1000;
      const burst = (now - lit) / 900;
      for (const r of list) {
        // One front, from his side of the screen to the names, a little uneven as brushed light is.
        const head = r.len * travel(T * 1.06 - r.seed * 0.06);
        const tail = r.len * travel(gone * 1.5 - r.seed * 0.3);
        if (head - tail < 2) continue;
        const n = r.pts.length;
        const pts = r.pts.map(([x, y], i) => {
          if (still) return [x, y];
          const [u, v] = [r.pts[Math.max(0, i - 1)], r.pts[Math.min(n - 1, i + 1)]];
          const d = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
          const f = r.at[i] / r.len;
          const a = (W < 900 ? 1.2 : 4.5) * Math.sin(Math.PI * f) * (Math.sin(f * 7 - s * 0.55 + r.z * 2.6) + 0.5 * Math.sin(f * 13 + s * 0.38 + r.seed * 6));
          return [x - ((v[1] - u[1]) / d) * a, y + ((v[0] - u[0]) / d) * a];
        });
        const spot = (d) => {
          let i = 1;
          while (i < n - 1 && r.at[i] < d) i++;
          const f = clamp((d - r.at[i - 1]) / (r.at[i] - r.at[i - 1] || 1));
          return [i, lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)];
        };
        const part = (u, v, a, w, col) => {
          if (v - u < 1) return;
          const [i0, x0, y0] = spot(u);
          const [i1, x1, y1] = spot(v);
          g.beginPath();
          g.moveTo(x0, y0);
          for (let i = i0; i < i1; i++) g.lineTo(...pts[i]);
          g.lineTo(x1, y1);
          g.strokeStyle = `rgba(${col},${Math.min(1, a)})`;
          g.lineWidth = w;
          g.stroke();
        };
        // Blue where it comes in beside him, clear and pale by the time it reaches a name.
        const base = (0.16 + 0.3 * r.seed) * glow[r.k];
        const C = 7;
        for (let c = 0; c < C; c++) {
          const f = (c + 0.5) / C;
          const col = `${Math.round(lerp(112, 214, f))},${Math.round(lerp(134, 224, f))},255`;
          part(lerp(tail, head, c / C), lerp(tail, head, (c + 1) / C), base * lerp(0.8, 1.25, f), 0.7 + 0.8 * r.seed, col);
        }
        if (still) continue;
        const shine = (at, long, a) => {
          // Soft at both ends, so it reads as light and not as a dash.
          for (let c = 0; c < 9; c++) part(clamp(at - long * (1 - c / 9), tail, head), clamp(at - long * (1 - (c + 1) / 9), tail, head), a * Math.sin(Math.PI * ((c + 0.7) / 9.4) ** 1.7) ** 2, 1.7, '236,242,255');
        };
        const every = 5.5 + 5 * r.seed;
        const go = ((s + r.seed * 40) % every) / 3.4;
        if (go < 1.15 && T > 0.95) shine(r.len * go * go * (1.6 - 0.6 * go), r.len * 0.13, 0.7 * Math.min(1, glow[r.k]));
        if (r.k === way && burst < 1.2) shine(r.len * travel(burst - r.seed * 0.18), r.len * 0.24, 1);
      }
      g.fillStyle = '#eef2ff';
      for (const k of [0, 1, 2]) {
        const r = list.find((x) => x.k === k);
        const a = smooth(0.92, 1, T) * smooth(0.5, 0.1, gone) * Math.min(1, 0.7 * glow[k]);
        if (a < 0.02) continue;
        g.globalAlpha = a;
        g.beginPath();
        g.arc(...r.pts[r.pts.length - 1], 2.6, 0, 7);
        g.fill();
        g.globalAlpha = 1;
      }
    };

    // One ribbon on a phone. It is drawn across as it comes up the screen, and turns over slowly as the page moves.
    const ribbon = (c, T, now) => {
      const s = still ? 0 : now / 1000;
      const head = travel(T * 0.9 + 0.1);
      if (head <= 0.001) return;
      const pick = c.row !== undefined && chosen();
      const on = c.k !== undefined ? glow[c.k] : !pick ? 1 : 'on' in rows[c.row].dataset ? 1.8 : 0.35;
      const turn = c.seed * 6.3 + T * 1.5 + s * 0.22;
      const X = (f) => (c.dir > 0 ? lerp(-16, W + 16, f) : lerp(W + 16, -16, f));
      const Y = (f, j) => c.m + c.h * (0.42 * Math.sin(f * 4.3 + turn * 0.7 + j * 0.3) + 0.56 * j * Math.sin(f * 3.4 + turn));
      const P = 40;
      const trace = (j, u, v) => {
        g.beginPath();
        const n = Math.max(2, Math.ceil((v - u) * P));
        for (let i = 0; i <= n; i++) {
          const f = lerp(u, v, i / n);
          g[i ? 'lineTo' : 'moveTo'](X(f), Y(f, j));
        }
      };
      const [deep, light] = c.pale ? ['74,104,240', '30,56,190'] : ['112,134,255', '222,231,255'];
      const ink = g.createLinearGradient(X(0), 0, X(head), 0);
      ink.addColorStop(0, `rgba(${deep},0.75)`);
      ink.addColorStop(0.5, `rgba(${light},1)`);
      ink.addColorStop(1, `rgba(${deep},${head < 1 ? 0 : 0.75})`);
      for (let i = 0; i < c.n; i++) {
        const j = c.n > 1 ? (i / (c.n - 1)) * 2 - 1 : 0;
        const own = (i * 0.618 + c.seed) % 1;
        g.strokeStyle = ink;
        g.globalAlpha = Math.min(1, (0.24 + 0.44 * own) * on);
        g.lineWidth = 0.8 + 0.7 * own;
        trace(j, 0, head);
        g.stroke();
        if (still) continue;
        // Now and then a glint runs along one of them; choosing something sends one down them all.
        const shine = (at, a) => {
          const [u, v] = [clamp(at - 0.24, 0, head), clamp(at, 0, head)];
          if (v - u < 0.01) return;
          const tone = c.pale ? '27,55,184' : '242,246,255';
          const soft = g.createLinearGradient(X(at - 0.24), 0, X(at), 0);
          soft.addColorStop(0, `rgba(${tone},0)`);
          soft.addColorStop(0.72, `rgba(${tone},${Math.min(1, a)})`);
          soft.addColorStop(1, `rgba(${tone},0)`);
          g.globalAlpha = 1;
          g.strokeStyle = soft;
          g.lineWidth = 1.6;
          trace(j, u, v);
          g.stroke();
        };
        const go = ((s + own * 37) % (7 + 6 * own)) / 2.6;
        if (go < 1.2) shine(go, 0.75 * Math.min(1, on));
        const burst = (now - lit) / 800;
        if (c.k !== undefined && c.k === way && burst < 1.3) shine(travel(burst - own * 0.2) * 1.2, 1);
      }
      g.globalAlpha = 1;
    };
    const phone = (y, y0, t, now) => {
      const hold = still ? 0 : Math.min(0, y - S[0].rest);
      let live = false;
      if (y < S[0].rest + vh * 1.2) {
        g.save();
        g.translate(0, hold);
        flow(S[0].river, still ? 1 : t[0], 0, now);
        g.restore();
        live = still || t[0] > 0;
      }
      for (const c of S.list) {
        const up = c.about ? hold : 0;
        if (c.m + up + c.h < y0 || c.m + up - c.h > y0 + vh * 1.5) continue;
        const T = still ? 1 : c.about && S[0].rest + vh - c.m > vh * 0.1 ? clamp(t[0] * 2.2 - 1.2) : clamp((y + vh - c.m - up) / (vh * 0.44)) * (c.about ? t[0] : 1);
        if (T <= 0) continue;
        g.save();
        g.translate(0, up);
        ribbon(c, T, now);
        g.restore();
        live = true;
      }
      if (live && !still) kick();
    };

    const draw = (now = performance.now()) => {
      raf = 0;
      // At rest on a phone, half the frames are plenty and spare the battery.
      if (S?.list && !stale && !moved && now - drawn < 30) {
        kick();
        return;
      }
      moved = false;
      drawn = now;
      if (stale) measure();
      const y = scrollY - main.offsetTop;
      const y0 = Math.round(y - vh * 0.25);
      // The canvas sits in the page, not over it, so between two frames it scrolls with the words.
      cv.style.transform = `translate3d(0,${y0}px,0)`;
      g.setTransform(q, 0, 0, q, 0, -y0 * q);
      g.clearRect(0, y0, W, vh * 1.5);
      g.lineJoin = 'round';
      g.lineCap = 'butt';
      if (still) {
        if (S.list) {
          phone(y, y0, null, now);
          return;
        }
        for (const p of S) paint(p, 1);
        flow(S[0].river, 1, 0, now);
        return;
      }
      const t = S.map((p, k) => (k ? clamp((y + vh - p.from) / (vh * 0.86)) : 0));
      // The way in covers part of the screen until its very end, so nothing is drawn under it. The light then has
      // the rest of the pin to itself, and crosses in one go however fast the page was scrolled.
      const wait = S[0].rest * 0.22;
      const want = intro.p < 0.996 ? 0 : clamp((y - S[0].rest + wait) / (wait * 0.8));
      const dt = Math.min(50, now - clock);
      clock = now;
      if (intro.p < 0.996) came = 0;
      else came += clamp((want - came) * (1 - Math.exp(-dt / 110)), -dt / 700, dt / 900);
      if (Math.abs(want - came) < 0.002) came = want;
      else kick();
      t[0] = came;
      if (S.list) phone(y, y0, t, now);
      let n = 0;
      for (let k = 1; k < S.length; k++) if (t[k] > 0) n = k;
      if (!S.list && t[n] > 0) {
        // While About is still pinned, its light is held with it.
        if (!n) g.translate(0, Math.min(0, y - S[0].rest));
        paint(S[n], t[n], n ? undefined : travel(t[0] * 1.06 - 0.03));
        if (n < 2 && t[1] < 0.8) {
          flow(S[0].river, t[0], t[1] / 0.8, now);
          kick();
        }
      }
      secs.forEach((_, k) => {
        set(k, '--in', k ? smooth(0, 1, t[k]) : 1);
        set(k, '--out', k < 5 ? smooth(0, 1, t[k + 1]) : 0);
      });
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const scrolled = () => {
      moved = true;
      kick();
    };
    const point = (e) => {
      way = e.detail;
      lit = performance.now();
      kick();
    };
    const again = () => {
      stale = true;
      kick();
    };
    document.documentElement.classList.add('flow');
    again();
    const ro = new ResizeObserver(again);
    ro.observe(main);
    addEventListener('scroll', scrolled, { passive: true });
    addEventListener('resize', again);
    addEventListener('flow:way', point);
    addEventListener('flow:redraw', kick);
    addEventListener('flow:measure', again);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener('scroll', scrolled);
      removeEventListener('resize', again);
      removeEventListener('flow:way', point);
      removeEventListener('flow:redraw', kick);
      removeEventListener('flow:measure', again);
      document.documentElement.classList.remove('flow');
    };
  }, []);

  // The frame keeps the canvas, which is taller than the screen, from adding to the length of the page.
  return (
    <div className="flow-w" aria-hidden="true">
      <canvas className="flow-c" ref={ref} />
    </div>
  );
}
