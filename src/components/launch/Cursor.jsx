'use client';

import { useEffect, useRef } from 'react';

const HUG_MAX_W = 280; // controls wider than this get a label instead of a hug
const HUG_MAX_H = 120;
const PULL = 0.3; // how far a magnetic control leans toward the cursor
const REACH = 14; // and at most, in pixels
const TEXT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="submit"]), textarea, [contenteditable="true"]';

/**
 * A cursor that changes with what it is over, controls that lean toward it,
 * and shadows that fall away from it as if it were a light. Only for a mouse or a trackpad.
 */
export default function Cursor() {
  const ring = useRef(null);
  const dot = useRef(null);
  const text = useRef(null);
  const light = useRef(null);

  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches) return undefined;
    const html = document.documentElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const R = ring.current;
    const D = dot.current;
    const T = text.current;
    const L = light.current;
    html.classList.add('cur-on');

    let x = -200;
    let y = -200;
    let rx = -200;
    let ry = -200;
    let raf = 0;
    let hug = null;
    let hugRadius = '';
    let mag = null;
    let magBase = null;
    let seen = false;

    // Shadows: only for elements on screen.
    const lit = new Set();
    const sio = new IntersectionObserver((es) => {
      for (const e of es) {
        if (e.isIntersecting) lit.add(e.target);
        else lit.delete(e.target);
      }
    });
    const known = new WeakSet();
    const scan = () => {
      for (const el of document.querySelectorAll('[data-shadow]')) {
        if (known.has(el)) continue;
        known.add(el);
        sio.observe(el);
      }
    };
    scan();
    let scanQueued = false;
    const mo = new MutationObserver(() => {
      if (scanQueued) return;
      scanQueued = true;
      requestAnimationFrame(() => {
        scanQueued = false;
        scan();
        for (const el of lit) if (!el.isConnected) lit.delete(el);
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });

    const shade = () => {
      if (!lit.size) return;
      const list = [...lit];
      const rects = list.map((el) => el.getBoundingClientRect());
      const w = innerWidth;
      const h = innerHeight;
      list.forEach((el, i) => {
        const r = rects[i];
        const dx = (r.left + r.width / 2 - x) / w;
        const dy = (r.top + r.height / 2 - y) / h;
        el.style.setProperty('--sx', (dx * 36).toFixed(1));
        el.style.setProperty('--sy', (dy * 36).toFixed(1));
      });
    };

    const release = () => {
      if (!mag) return;
      mag.style.translate = '';
      mag.classList.remove('mag-on');
      mag = null;
      magBase = null;
    };

    const setMode = (target) => {
      const el = target instanceof Element ? target : null;
      let mode = '';
      let label = '';
      hug = null;
      const c = el?.closest('[data-cursor]');
      const v = c?.dataset.cursor;
      if (!el) mode = 'gone';
      else if (v === 'none' || v === 'lens') mode = 'none';
      else if (el.closest(TEXT)) mode = 'text';
      else if (v) {
        mode = 'label';
        label = v === 'open' ? 'Open' : v === 'drag' ? 'Drag' : v;
      } else {
        const a = el.closest('a, button, [role="radio"], summary, label[for], select');
        if (a) {
          const r = a.getBoundingClientRect();
          if (r.width <= HUG_MAX_W && r.height <= HUG_MAX_H) {
            mode = 'hug';
            hug = a;
            hugRadius = getComputedStyle(a).borderRadius;
          } else mode = 'link';
        }
      }
      R.dataset.mode = mode;
      D.dataset.mode = mode;
      if (T.textContent !== label) T.textContent = label;
      if (mode === 'hug') {
        const r = hug.getBoundingClientRect();
        R.style.width = `${r.width + 12}px`;
        R.style.height = `${r.height + 12}px`;
        R.style.borderRadius = hugRadius === '0px' ? '10px' : hugRadius;
      } else {
        R.style.width = '';
        R.style.height = '';
        R.style.borderRadius = '';
      }
      // Magnetic controls lean toward the cursor while it is over them.
      const m = el?.closest('[data-magnetic]');
      if (m !== mag) {
        release();
        if (m && !reduced) {
          mag = m;
          magBase = m.getBoundingClientRect();
          m.classList.add('mag-on');
        }
      }
    };

    const frame = () => {
      raf = 0;
      let tx = x;
      let ty = y;
      if (hug?.isConnected) {
        const r = hug.getBoundingClientRect();
        const hx = r.left + r.width / 2;
        const hy = r.top + r.height / 2;
        tx = hx + (x - hx) * 0.1;
        ty = hy + (y - hy) * 0.1;
      }
      const k = reduced ? 1 : 0.22;
      rx += (tx - rx) * k;
      ry += (ty - ry) * k;
      R.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0) translate(-50%,-50%)`;
      D.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
      L.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
      if (Math.abs(tx - rx) > 0.15 || Math.abs(ty - ry) > 0.15) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    let shadeQueued = false;
    const queueShade = () => {
      if (shadeQueued) return;
      shadeQueued = true;
      requestAnimationFrame(() => {
        shadeQueued = false;
        shade();
      });
    };

    const move = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      x = e.clientX;
      y = e.clientY;
      if (!seen) {
        seen = true;
        rx = x;
        ry = y;
        html.classList.add('cur-seen');
      }
      if (mag && magBase) {
        const dx = x - (magBase.left + magBase.width / 2);
        const dy = y - (magBase.top + magBase.height / 2);
        const cap = (v) => Math.max(-REACH, Math.min(REACH, v * PULL));
        mag.style.translate = `${cap(dx).toFixed(1)}px ${cap(dy).toFixed(1)}px`;
      }
      kick();
      queueShade();
    };
    const over = (e) => setMode(e.target);
    const out = (e) => {
      if (!e.relatedTarget) {
        R.dataset.mode = 'gone';
        D.dataset.mode = 'gone';
        release();
      }
    };
    const down = () => R.classList.add('press');
    const up = () => R.classList.remove('press');
    const onScroll = () => {
      release();
      if (hug) kick();
      queueShade();
    };

    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerover', over, { passive: true });
    document.addEventListener('pointerout', out, { passive: true });
    document.addEventListener('pointerdown', down, { passive: true });
    document.addEventListener('pointerup', up, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      release();
      sio.disconnect();
      mo.disconnect();
      html.classList.remove('cur-on', 'cur-seen');
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerout', out);
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointerup', up);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <div className="cr" aria-hidden="true">
      <div className="cr-light" ref={light} />
      <div className="cr-ring" ref={ring}>
        <span className="cr-t" ref={text} />
      </div>
      <div className="cr-dot" ref={dot} />
    </div>
  );
}
