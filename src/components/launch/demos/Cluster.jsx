'use client';

import { useEffect, useRef, useState } from 'react';

const NAMES = ['replica-1', 'replica-2', 'replica-3'];
const DOWN_FOR = 1800; // the container is gone this long
const BOOT_FOR = 1600; // then restarting this long
const EVERY = 320; // a request every so often
const sfx = (name) => window.dispatchEvent(new CustomEvent('sfx', { detail: name }));

const fresh = () => NAMES.map((name) => ({ name, state: 'up', since: performance.now(), served: 0, cpu: 18 + Math.random() * 10, mem: 30 + Math.random() * 8 }));

/** Nginx in front of three replicas. Crash one and watch the others take the traffic until it comes back. */
export default function Cluster() {
  const [nodes, setNodes] = useState(fresh);
  const [stats, setStats] = useState({ served: 0, failed: 0 });
  const [now, setNow] = useState(() => performance.now());
  const live = useRef(nodes);
  const wrap = useRef(null);
  const lb = useRef(null);
  const cards = useRef([]);
  const cv = useRef(null);

  live.current = nodes;

  useEffect(() => {
    const el = wrap.current;
    const c = cv.current;
    const ctx = c.getContext('2d');
    let raf = 0;
    let on = false;
    let turn = 0;
    let lastReq = 0;
    let lastTick = 0;
    const dots = [];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let geo = null;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio || 1);
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const b = lb.current.getBoundingClientRect();
      geo = {
        w: r.width,
        h: r.height,
        src: [b.left - r.left + b.width / 2, 0],
        lb: [b.left - r.left + b.width / 2, b.bottom - r.top],
        to: cards.current.map((n) => {
          const q = n.getBoundingClientRect();
          return [q.left - r.left + q.width / 2, q.top - r.top];
        }),
      };
    };

    const step = (t) => {
      raf = on ? requestAnimationFrame(step) : 0;
      if (!geo) measure();
      // Containers that were killed restart, then come back.
      let changed = false;
      const next = live.current.map((n) => {
        if (n.state === 'down' && t - n.since > DOWN_FOR) {
          changed = true;
          return { ...n, state: 'boot', since: t };
        }
        if (n.state === 'boot' && t - n.since > BOOT_FOR) {
          changed = true;
          sfx('up');
          return { ...n, state: 'up', since: t };
        }
        return n;
      });
      // Nginx hands each request to the next replica that is up.
      if (t - lastReq > EVERY) {
        lastReq = t;
        const up = next.map((n, i) => (n.state === 'up' ? i : -1)).filter((i) => i >= 0);
        if (up.length) {
          const i = up[turn++ % up.length];
          dots.push({ i, t0: t, ok: true });
          next[i] = { ...next[i], served: next[i].served + 1 };
          changed = true;
          setStats((s) => ({ ...s, served: s.served + 1 }));
        } else {
          dots.push({ i: -1, t0: t, ok: false });
          setStats((s) => ({ ...s, failed: s.failed + 1 }));
        }
      }
      if (t - lastTick > 500) {
        lastTick = t;
        for (let i = 0; i < next.length; i++) {
          const n = next[i];
          if (n.state !== 'up') continue;
          const load = next.filter((m) => m.state === 'up').length;
          next[i] = { ...n, cpu: Math.min(96, Math.max(6, n.cpu + (Math.random() - 0.5) * 8 + (3 - load) * 6)), mem: Math.min(90, Math.max(20, n.mem + (Math.random() - 0.5) * 3)) };
        }
        changed = true;
        setNow(t);
      }
      if (changed) {
        live.current = next;
        setNodes(next);
      }

      // Draw the wires and the requests on them.
      const g = geo;
      ctx.clearRect(0, 0, g.w, g.h);
      ctx.lineWidth = 1.5;
      g.to.forEach((p, i) => {
        const st = live.current[i].state;
        ctx.strokeStyle = st === 'up' ? 'rgba(46,229,157,0.45)' : st === 'boot' ? 'rgba(255,210,63,0.45)' : 'rgba(255,77,77,0.3)';
        ctx.setLineDash(st === 'up' ? [] : [5, 6]);
        ctx.beginPath();
        ctx.moveTo(g.lb[0], g.lb[1]);
        ctx.bezierCurveTo(g.lb[0], g.lb[1] + 40, p[0], p[1] - 40, p[0], p[1]);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      for (let k = dots.length - 1; k >= 0; k--) {
        const d = dots[k];
        const life = (t - d.t0) / 700;
        if (life >= 1 || reduced) {
          dots.splice(k, 1);
          continue;
        }
        let x;
        let y;
        if (life < 0.4 || !d.ok) {
          const u = Math.min(1, life / 0.4);
          x = g.src[0];
          y = g.src[1] + (g.lb[1] - 30 - g.src[1]) * u;
          if (!d.ok && life >= 0.4) {
            ctx.fillStyle = `rgba(255,77,77,${1 - life})`;
            ctx.font = '700 13px ui-monospace, monospace';
            ctx.fillText('503', x + 12, y);
            continue;
          }
        } else {
          const u = (life - 0.4) / 0.6;
          const p = g.to[d.i];
          const a = g.lb;
          const b = [a[0], a[1] + 40];
          const e = [p[0], p[1] - 40];
          const v = 1 - u;
          x = v * v * v * a[0] + 3 * v * v * u * b[0] + 3 * v * u * u * e[0] + u * u * u * p[0];
          y = v * v * v * a[1] + 3 * v * v * u * b[1] + 3 * v * u * u * e[1] + u * u * u * p[1];
        }
        ctx.fillStyle = d.ok ? '#2ee59d' : '#ff4d4d';
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      if (on && !raf) raf = requestAnimationFrame(step);
    });
    io.observe(el);
    const ro = new ResizeObserver(() => {
      geo = null;
    });
    ro.observe(el);
    return () => {
      on = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  const kill = (i) => {
    const t = performance.now();
    const next = live.current.map((n, k) => (k === i && n.state === 'up' ? { ...n, state: 'down', since: t, cpu: 0, mem: 0 } : n));
    live.current = next;
    setNodes(next);
    sfx('down');
  };

  const up = nodes.filter((n) => n.state === 'up').length;
  return (
    <div className="cl">
      <div className="cl-stage" ref={wrap}>
        <canvas className="cl-wires" ref={cv} aria-hidden="true" />
        <div className="cl-lb" ref={lb}>
          <b>Nginx</b>
          <span>load balancer</span>
        </div>
        <ol className="cl-nodes">
          {nodes.map((n, i) => (
            <li key={n.name} className="cl-node" data-state={n.state} ref={(el) => (cards.current[i] = el)}>
              <p className="cl-name">{n.name}</p>
              <p className="cl-st">{n.state === 'up' ? 'Up' : n.state === 'boot' ? 'Restarting' : 'Down'}</p>
              <p className="cl-up">{n.state === 'up' ? `up ${Math.max(0, Math.floor((now - n.since) / 1000))} s` : n.state === 'boot' ? 'starting…' : 'crashed'}</p>
              <div className="cl-bars" aria-hidden="true">
                <span style={{ '--v': n.cpu / 100 }}>
                  <i />
                  CPU
                </span>
                <span style={{ '--v': n.mem / 100 }}>
                  <i />
                  Memory
                </span>
              </div>
              <p className="cl-n">{n.served} served</p>
              <button type="button" className="cl-kill" onClick={() => kill(i)} disabled={n.state !== 'up'} data-sfx="glitch">
                Kill<span className="cl-kn"> {n.name}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="demo-row">
        <p className="cl-sum" role="status">
          {up === 0 ? 'Every replica is down, so requests fail until one restarts.' : up < 3 ? `${up} of 3 replicas up. Nginx sends the traffic to the others.` : 'All three replicas are up.'}
          <span>
            {stats.served} served · {stats.failed} failed
          </span>
        </p>
        <p className="demo-cap">A simulation of the setup, running in your browser.</p>
      </div>
    </div>
  );
}
