'use client';

import { useEffect, useRef, useState } from 'react';

// Sample output for an operating-systems syllabus: how often each topic came up in past papers (0 to 1),
// which cluster it fell into, and which topics share more than 35% of their material.
const TOPICS = [
  ['Processes', 0.72, 0],
  ['Threads', 0.48, 0],
  ['CPU scheduling', 0.95, 0],
  ['Synchronisation', 0.81, 0],
  ['Deadlocks', 0.66, 0],
  ['Memory management', 0.7, 1],
  ['Paging', 0.88, 1],
  ['Virtual memory', 0.77, 1],
  ['Page replacement', 0.6, 1],
  ['File systems', 0.55, 2],
  ['Disk scheduling', 0.62, 2],
  ['I/O systems', 0.34, 2],
];
const LINKS = [
  [0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [0, 4],
  [5, 6], [6, 7], [7, 8], [6, 8], [5, 7],
  [9, 10], [10, 11], [9, 11],
  [0, 5], [7, 9],
];
const COLOURS = ['#9b7bff', '#2ee59d', '#ffd23f'];
const W = 640;
const H = 420;
const rank = [...TOPICS.keys()].sort((a, b) => TOPICS[b][1] - TOPICS[a][1]);
const RANK = Object.fromEntries(rank.map((i, k) => [i, k + 1]));
const radius = (w) => 10 + w * 18;
const sfx = (name) => window.dispatchEvent(new CustomEvent('sfx', { detail: name }));

/** The knowledge graph, with physics: drag a topic and the rest follow, then settle. */
export default function Graph() {
  const svg = useRef(null);
  const nodeEls = useRef([]);
  const linkEls = useRef([]);
  const [focus, setFocus] = useState(2);

  useEffect(() => {
    const el = svg.current;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const P = TOPICS.map(([, w, g], i) => {
      const a = (i / TOPICS.length) * Math.PI * 2;
      return { x: W / 2 + Math.cos(a) * 150 + g * 10, y: H / 2 + Math.sin(a) * 120, vx: 0, vy: 0, r: radius(w), pinned: false };
    });
    let raf = 0;
    let on = false;
    let drag = null;
    let calm = 0;

    const draw = () => {
      P.forEach((p, i) => nodeEls.current[i]?.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`));
      LINKS.forEach(([a, b], k) => {
        const l = linkEls.current[k];
        if (!l) return;
        l.setAttribute('x1', P[a].x.toFixed(1));
        l.setAttribute('y1', P[a].y.toFixed(1));
        l.setAttribute('x2', P[b].x.toFixed(1));
        l.setAttribute('y2', P[b].y.toFixed(1));
      });
    };

    const tick = () => {
      raf = 0;
      let energy = 0;
      for (let i = 0; i < P.length; i++) {
        for (let j = i + 1; j < P.length; j++) {
          const a = P[i];
          const b = P[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          const d2 = Math.max(80, dx * dx + dy * dy);
          const f = 2600 / d2;
          const d = Math.sqrt(d2);
          dx /= d;
          dy /= d;
          a.vx -= dx * f;
          a.vy -= dy * f;
          b.vx += dx * f;
          b.vy += dy * f;
        }
      }
      for (const [i, j] of LINKS) {
        const a = P[i];
        const b = P[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        const f = (d - 104) * 0.012;
        a.vx += (dx / d) * f;
        a.vy += (dy / d) * f;
        b.vx -= (dx / d) * f;
        b.vy -= (dy / d) * f;
      }
      for (const p of P) {
        if (p.pinned) continue;
        p.vx += (W / 2 - p.x) * 0.0016;
        p.vy += (H / 2 - p.y) * 0.0022;
        p.vx *= 0.86;
        p.vy *= 0.86;
        p.x += p.vx;
        p.y += p.vy;
        // Elastic walls.
        if (p.x < p.r) {
          p.x = p.r;
          p.vx = Math.abs(p.vx) * 0.7;
        } else if (p.x > W - p.r) {
          p.x = W - p.r;
          p.vx = -Math.abs(p.vx) * 0.7;
        }
        if (p.y < p.r) {
          p.y = p.r;
          p.vy = Math.abs(p.vy) * 0.7;
        } else if (p.y > H - p.r - 14) {
          p.y = H - p.r - 14;
          p.vy = -Math.abs(p.vy) * 0.7;
        }
        energy += Math.abs(p.vx) + Math.abs(p.vy);
      }
      draw();
      calm = energy < 0.25 && !drag ? calm + 1 : 0;
      if (on && calm < 40) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      calm = 0;
      if (on && !raf) raf = requestAnimationFrame(tick);
    };
    if (reduced) for (let k = 0; k < 400; k++) tick();

    const toSvg = (e) => {
      const r = el.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
    };
    const down = (e) => {
      const g = e.target.closest('[data-i]');
      if (!g) return;
      const i = Number(g.dataset.i);
      const [x, y] = toSvg(e);
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      drag = { i, id: e.pointerId, ox: P[i].x - x, oy: P[i].y - y, lx: x, ly: y, vx: 0, vy: 0 };
      P[i].pinned = true;
      setFocus(i);
      sfx('snap');
      wake();
    };
    const move = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const [x, y] = toSvg(e);
      const p = P[drag.i];
      drag.vx = x - drag.lx;
      drag.vy = y - drag.ly;
      drag.lx = x;
      drag.ly = y;
      p.x = Math.min(W - p.r, Math.max(p.r, x + drag.ox));
      p.y = Math.min(H - p.r, Math.max(p.r, y + drag.oy));
      wake();
    };
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const p = P[drag.i];
      p.pinned = false;
      // Let go with the speed it was thrown at.
      p.vx = drag.vx * 0.9;
      p.vy = drag.vy * 0.9;
      drag = null;
      wake();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      if (on) wake();
    });
    io.observe(el);
    draw();
    return () => {
      on = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, []);

  const near = new Set(LINKS.flatMap(([a, b]) => (a === focus ? [b] : b === focus ? [a] : [])));
  const [name, weight, group] = TOPICS[focus];
  return (
    <div className="gr">
      <svg className="gr-svg" ref={svg} viewBox={`0 0 ${W} ${H}`} data-cursor="drag" role="img" aria-label="Knowledge graph of operating-systems topics. Drag a topic to move it.">
        <g className="gr-links">
          {LINKS.map(([a, b], k) => (
            <line key={k} ref={(l) => (linkEls.current[k] = l)} data-on={a === focus || b === focus ? '' : undefined} />
          ))}
        </g>
        {TOPICS.map(([t, w, g], i) => (
          <g
            key={t}
            ref={(n) => (nodeEls.current[i] = n)}
            data-i={i}
            className="gr-node"
            data-on={i === focus ? '' : near.has(i) ? 'near' : undefined}
            style={{ '--k': COLOURS[g] }}
            onPointerEnter={() => setFocus(i)}
          >
            <circle r={radius(w)} />
            <text y={radius(w) + 14} textAnchor="middle">
              {t}
            </text>
          </g>
        ))}
      </svg>
      <div className="demo-row">
        <p className="gr-info" aria-live="polite" style={{ '--k': COLOURS[group] }}>
          <b>{name}</b> ranks {RANK[focus]} of {TOPICS.length}, in {Math.round(weight * 40)} of 40 past questions. Shares material with {[...near].map((i) => TOPICS[i][0]).join(', ')}.
        </p>
        <p className="demo-cap">Sample output for an operating-systems syllabus. Bigger circles came up more often in past papers; colours are the clusters it found.</p>
      </div>
    </div>
  );
}
