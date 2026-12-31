'use client';

import { useEffect, useRef } from 'react';
import { intro } from './introState';

// Where his face sits in the photo, as fractions of its size.
const FACE = { x: 0.583, y: 0.279 };
const sheet = (w, h, k) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const x = c.getContext('2d');
  x.scale(k, k);
  return [c, x];
};

/** Copies a piece of the opening, its text, pills and small drawings, exactly where the page has it. */
const copy = async (el, k) => {
  const all = [el, ...el.querySelectorAll('*')].filter((n) => !n.closest('.sr-only'));
  const rects = all.map((n) => n.getBoundingClientRect()).filter((r) => r.width && r.height);
  if (!rects.length) return null;
  // Large type is set tight, so its tails hang out of its own box.
  const pad = Math.max(6, parseFloat(getComputedStyle(el).fontSize) * 0.3);
  const x0 = Math.min(...rects.map((r) => r.left)) - pad;
  const y0 = Math.min(...rects.map((r) => r.top)) - pad;
  const w = Math.max(...rects.map((r) => r.right)) + pad - x0;
  const h = Math.max(...rects.map((r) => r.bottom)) + pad - y0;
  const [c, x] = sheet(w, h, k);
  x.translate(-x0, -y0);
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = walk.currentNode; n; n = walk.nextNode()) {
    const host = n.nodeType === 3 ? n.parentElement : n;
    if (host.closest('.sr-only')) continue;
    const cs = getComputedStyle(host);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    if (n.nodeType === 3) {
      x.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      x.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
      x.fillStyle = cs.color;
      for (const m of n.data.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(n, m.index);
        range.setEnd(n, m.index + m[0].length);
        const r = range.getBoundingClientRect();
        if (!r.width) continue;
        const f = x.measureText(m[0]);
        x.fillText(m[0], r.left, r.top + (r.height - f.fontBoundingBoxAscent - f.fontBoundingBoxDescent) / 2 + f.fontBoundingBoxAscent);
      }
    } else if (n.tagName === 'path') {
      const t = n.getScreenCTM();
      if (!t) continue;
      const p = new Path2D(n.getAttribute('d'));
      x.save();
      x.transform(t.a, t.b, t.c, t.d, t.e, t.f);
      if (cs.fill !== 'none') {
        x.fillStyle = cs.fill;
        x.fill(p);
      }
      if (cs.stroke !== 'none') {
        x.strokeStyle = cs.stroke;
        x.lineWidth = parseFloat(cs.strokeWidth);
        x.lineCap = cs.strokeLinecap;
        x.lineJoin = cs.strokeLinejoin;
        x.stroke(p);
      }
      x.restore();
    } else if (!(n instanceof SVGElement)) {
      const r = n.getBoundingClientRect();
      const b = parseFloat(cs.borderTopWidth) || 0;
      if (cs.backgroundColor === 'rgba(0, 0, 0, 0)' && !b) continue;
      x.beginPath();
      x.roundRect(r.left + b / 2, r.top + b / 2, r.width - b, r.height - b, Math.min(parseFloat(cs.borderTopLeftRadius) || 0, r.height / 2));
      x.fillStyle = cs.backgroundColor;
      x.fill();
      if (b) {
        x.strokeStyle = cs.borderTopColor;
        x.lineWidth = b;
        x.stroke();
      }
    }
  }
  return { bmp: await createImageBitmap(c), x: x0, y: y0, w, h };
};

/**
 * The way in. The opening and About share one pinned stage, and scrolling takes the first into the second: it
 * tenses, he falls away with everything round him, light breaks over the frame, and he comes forward again with
 * the words. A worker draws it (journey.worker.js) and keeps its pace; this places it and swaps the real page
 * in at both ends. With reduced motion, or without WebGL, the two sections simply follow each other.
 */
export default function Intro({ children }) {
  const root = useRef(null);
  const host = useRef(null);

  useEffect(() => {
    const el = root.current;
    const html = document.documentElement;
    const flat = () => {
      html.classList.add('flat');
      intro.p = 1;
      dispatchEvent(new CustomEvent('flow:measure'));
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      intro.p = 1;
      return undefined;
    }
    if (typeof Worker === 'undefined' || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) {
      flat();
      return () => html.classList.remove('flat');
    }
    const about = el.querySelector('.ab');
    let kit = null;
    let gone = false;
    let snapUntil = 0;
    let shown = '';
    let raf = 0;
    let timer = 0;
    let dog = 0;
    let heard = 0;

    const run = () => el.offsetHeight - about.offsetHeight;
    // The last stretch of the pin is stillness, to read in.
    const goal = () => Math.min(1, Math.max(0, scrollY / (run() * 0.78)));

    // What the page shows at a point of the way in. The canvas covers it only in between.
    const place = (p, drawn) => {
      const was = intro.p;
      intro.p = p;
      const beat = p <= 0.004 ? 'rest' : p >= 0.996 ? 'done' : drawn ? 'run' : p < 0.6 ? 'rest' : 'done';
      if (beat !== shown) {
        shown = beat;
        el.dataset.beat = beat;
      }
      const open = Math.min(1, Math.max(0, (p - 0.65) / 0.14));
      el.style.setProperty('--w', (open * open * (3 - 2 * open)).toFixed(4));
      if (was < 0.58 && p >= 0.58 && drawn) dispatchEvent(new CustomEvent('sfx', { detail: 'whoosh' }));
      dispatchEvent(new CustomEvent('flow:redraw'));
    };

    const drop = () => {
      kit?.worker.terminate();
      kit?.canvas.remove();
      kit = null;
    };
    // Without its drawing the page still shows what belongs at this point of the scroll.
    const quit = () => {
      drop();
      place(goal(), false);
    };
    const watch = () => {
      clearTimeout(dog);
      dog = setTimeout(() => {
        if (document.hidden || !kit?.ready || Math.abs(intro.p - goal()) < 0.004) return;
        if (performance.now() - heard > 900) quit();
        else watch();
      }, 1000);
    };
    const build = async () => {
      if (kit || gone || el.getBoundingClientRect().bottom < innerHeight * 0.5) return;
      const canvas = document.createElement('canvas');
      host.current.append(canvas);
      const W = host.current.clientWidth;
      const H = host.current.clientHeight;
      const narrow = W < 900;
      const worker = new Worker(new URL('./journey.worker.js', import.meta.url), { type: 'module' });
      const k = { worker, canvas, W, H, ready: false };
      kit = k;
      const fail = (e) => {
        if (process.env.NODE_ENV !== 'production') console.warn('Intro is flat:', e?.message ?? e);
        drop();
        flat();
      };
      const made = new Promise((yes, no) => {
        worker.onmessage = ({ data }) => {
          if (data.type === 'ready') yes();
          else if (data.type === 'fail') {
            if (k.ready && kit === k) quit();
            else no(new Error(data.log ?? 'no WebGL'));
          }
          else if (data.type === 'at' && kit === k) {
            k.ready = true;
            heard = performance.now();
            if (performance.now() > snapUntil) place(data.p, true);
          }
        };
        worker.onerror = no;
      });
      const low = (navigator.hardwareConcurrency ?? 8) <= 4 || (navigator.deviceMemory ?? 8) <= 4;
      const off = canvas.transferControlToOffscreen();
      worker.postMessage({ type: 'init', canvas: off, W, H, dpr: devicePixelRatio || 1, narrow, tier: low ? 'low' : 'high' }, [off]);
      try {
        const dpr = Math.min(2, devicePixelRatio || 1);
        for (const a of el.querySelector('.open').getAnimations?.({ subtree: true }) ?? [])
          if (a.timeline === document.timeline && a.effect?.getComputedTiming().endTime < 1e5) a.finish();
        await document.fonts.ready;
        const me = el.querySelector('.op-me');
        const plate = el.querySelector('.op-veil');
        const close = el.querySelector('.ab-me');
        close.loading = 'eager';
        await Promise.all([me.decode(), plate.decode(), close.decode()]);
        const y = el.querySelector('.open').getBoundingClientRect().top;
        const [bmp, light, next, ...hero] = await Promise.all([
          createImageBitmap(me),
          createImageBitmap(plate),
          createImageBitmap(close),
          ...['.op-hi', '.op-name', '.op-sub'].map((q) => copy(el.querySelector(q), dpr)),
        ]);
        await made;
        if (gone || kit !== k) return;
        const r = me.getBoundingClientRect();
        const v = plate.getBoundingClientRect();
        const good = hero.filter(Boolean).map((h) => ({ ...h, y: h.y - y }));
        // Where About has him, whatever the page is doing to him at the moment.
        const to = { x: close.offsetLeft, y: close.offsetTop, w: close.offsetWidth, h: close.offsetHeight };
        worker.postMessage(
          {
            type: 'go',
            me: { bmp, x: r.left, y: r.top - y, w: r.width, h: r.height, fx: FACE.x, fy: FACE.y },
            hero: good,
            focus: { x: r.left + r.width * FACE.x, y: r.top - y + r.height * FACE.y },
            plate: { bmp: light, x: v.left + v.width / 2, y: v.top - y + v.height / 2, s: v.width },
            next: { bmp: next, x: to.x + to.w / 2, y: to.y + to.h / 2, w: to.w, h: to.h, mask: narrow ? 0.42 : 0.32 },
            p: goal(),
          },
          [bmp, light, next, ...good.map((h) => h.bmp)],
        );
      } catch (e) {
        if (!gone && kit === k) fail(e);
      }
    };

    const step = () => {
      raf = 0;
      const p = goal();
      const snap = performance.now() < snapUntil;
      if (!kit) build();
      // Someone already past the pin is reading, so what is left of the way in gets out of the way.
      kit?.worker.postMessage({ type: 'p', p, snap, rush: scrollY > run() });
      watch();
      if (!kit?.ready || snap) place(p, false);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(step);
    };
    // A link to a section goes there without playing what lies between.
    const jump = () => {
      snapUntil = performance.now() + 760;
      kick();
    };
    const resize = () => {
      if (!kit || kit.W === host.current.clientWidth) return;
      drop();
      place(goal(), false);
      kick();
    };
    place(goal(), false);
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', resize);
    addEventListener('page:jump', jump);
    // Got ready once the opening has finished arriving, or as soon as the visitor scrolls.
    timer = setTimeout(kick, 1500);
    return () => {
      gone = true;
      clearTimeout(timer);
      clearTimeout(dog);
      cancelAnimationFrame(raf);
      removeEventListener('scroll', kick);
      removeEventListener('resize', resize);
      removeEventListener('page:jump', jump);
      drop();
    };
  }, []);

  return (
    <div className="intro" ref={root}>
      {/* Links to About, and the bar's sense of where the page is, go by these: the sections themselves are pinned. */}
      <i className="in-mark" data-scene="0" />
      <i className="in-mark in-about" data-scene="1" />
      <span id="about" />
      <div className="in-stage" ref={host} aria-hidden="true" />
      {children}
      <div className="in-run" />
    </div>
  );
}
