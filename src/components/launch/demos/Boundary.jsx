'use client';

import { useEffect, useRef, useState } from 'react';

const W = 420;
const H = 280;
// The boundary a trained model might draw between two groups, and points on either side of it.
const bound = (x) => 140 + 46 * Math.sin(x / 70) - (x - W / 2) * 0.12;
const BOUND = `M0 ${bound(0).toFixed(1)} ${Array.from({ length: 43 }, (_, i) => `L${i * 10} ${bound(i * 10).toFixed(1)}`).join(' ')}`;
const POINTS = (() => {
  let s = 7;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  return Array.from({ length: 70 }, () => {
    const x = 14 + r() * (W - 28);
    const off = (r() - 0.5) * 220;
    const y = Math.min(H - 12, Math.max(12, bound(x) + off));
    return [x, y, y > bound(x) ? 1 : 0];
  });
})();
const sigmoid = (v) => 1 / (1 + Math.exp(-v));
const sfx = (name) => window.dispatchEvent(new CustomEvent('sfx', { detail: name }));

/** Drag a new case around the chart: the prediction flips when it crosses the boundary. */
export default function Boundary() {
  const svg = useRef(null);
  const [pt, setPt] = useState([300, 92]);
  const side = useRef(null);
  const d = pt[1] - bound(pt[0]);
  const p = sigmoid(d / 18);
  const group = p > 0.5 ? 'B' : 'A';
  const conf = Math.round(Math.max(p, 1 - p) * 100);

  useEffect(() => {
    if (side.current !== null && side.current !== group) sfx('tick');
    side.current = group;
  }, [group]);

  useEffect(() => {
    const el = svg.current;
    let drag = null;
    const at = (e) => {
      const r = el.getBoundingClientRect();
      return [Math.min(W - 10, Math.max(10, ((e.clientX - r.left) / r.width) * W)), Math.min(H - 10, Math.max(10, ((e.clientY - r.top) / r.height) * H))];
    };
    const down = (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      drag = e.pointerId;
      setPt(at(e));
    };
    const move = (e) => {
      if (drag === e.pointerId) setPt(at(e));
    };
    const up = (e) => {
      if (drag === e.pointerId) drag = null;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, []);

  const key = (e) => {
    const m = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
    if (!m) return;
    e.preventDefault();
    setPt(([x, y]) => [Math.min(W - 10, Math.max(10, x + m[0])), Math.min(H - 10, Math.max(10, y + m[1]))]);
  };

  return (
    <div className="bd">
      <svg className="bd-svg" ref={svg} viewBox={`0 0 ${W} ${H}`} data-cursor="drag" aria-hidden="true">
        <path className="bd-a" d={`${BOUND} L${W} 0 L0 0 Z`} />
        <path className="bd-b" d={`${BOUND} L${W} ${H} L0 ${H} Z`} />
        <path className="bd-line" d={BOUND} />
        {POINTS.map(([x, y, k], i) => (
          <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r="3.6" className={k ? 'k1' : 'k0'} />
        ))}
        <g className="bd-pt" data-g={group} transform={`translate(${pt[0]} ${pt[1]})`}>
          <circle r="15" />
          <path d="M-22 0H-8M8 0H22M0 -22V-8M0 8V22" />
        </g>
      </svg>
      <div className="demo-row">
        <div className="bd-read" tabIndex={0} role="slider" aria-label="New case" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)} aria-valuetext={`Group ${group}, ${conf}% confidence`} onKeyDown={key}>
          <p>
            Prediction: <b data-g={group}>Group {group}</b>
          </p>
          <span className="bd-bar" style={{ '--v': conf / 100 }} aria-hidden="true">
            <i />
          </span>
          <p>{conf}% confidence</p>
        </div>
        <p className="demo-cap">Drag the crosshair, or focus it and use the arrow keys. Illustrative data: it shows how a classifier sorts a new case, not the real model.</p>
      </div>
    </div>
  );
}
