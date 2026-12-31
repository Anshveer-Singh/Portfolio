'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Rest from './Rest';
import Thumb from './Thumb';
import { EXHIBIT, WORK } from '@/lib/work';

// How long a project takes to unfold on a phone.
const FOLD = 560;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const ORDER = ['driver-analysis', 'vall', 'examguide', 'realpro', 'checksum', 'self-healing', 'mental-health'].map((id) => WORK.find((w) => w.id === id));
// Made-up bytes for the driver's picture, with the call that matters lit up.
const BYTES = Array.from({ length: 11 }, (_, i) => Array.from({ length: 24 }, (_, j) => (((i * 97 + j * 57 + i * j * 31 + 41) * 73) % 256).toString(16).padStart(2, '0')).join(' '));

function Art({ id }) {
  if (id === 'checksum')
    return (
      <span className="art-cs" style={{ display: 'block' }}>
        {['midnight', 'marigold', 'checksum'].map((n) => (
          <img key={n} src={`/launch/checksum/looks/${n}.webp`} alt="" width="540" height="1200" loading="lazy" decoding="async" />
        ))}
      </span>
    );
  if (id === 'driver-analysis')
    return (
      <div className="art-dr" aria-hidden="true">
        {BYTES.map((b, i) => (
          <p key={b} data-hot={i > 4 && i < 8 ? '' : undefined}>
            {b}
          </p>
        ))}
        <pre>
          {'va = '}
          <b>MmMapIoSpace</b>
          {'(\n  req->PhysAddr,\n  req->Length,\n  MmNonCached);'}
        </pre>
      </div>
    );
  return <Thumb id={id} />;
}

/**
 * Every project by name, and the chosen one shown: its picture, the problem, what he did, what came of it, and
 * a way into its full page. On a phone the same thing is a list that opens where it is tapped.
 */
export default function Work() {
  const [at, setAt] = useState(ORDER[0].id);
  // The project being left, while the glass is still passing over it.
  const [prev, setPrev] = useState(null);
  const [fresh, setFresh] = useState(false);
  // On a phone, the ones still folding shut.
  const [shut, setShut] = useState([]);
  const art = useRef(null);
  const held = useRef(null);

  // Opening one project closes another; the name that was pressed stays under the finger.
  useLayoutEffect(() => {
    const h = held.current;
    held.current = null;
    if (!h) return undefined;
    const top = () => h.el.getBoundingClientRect().top;
    const by = (d) => d && scrollBy({ top: d, behavior: 'instant' });
    if (!h.folds) {
      by(top() - h.top);
      return undefined;
    }
    // One clock for all of it: the old project folds shut as the new one unfolds, and the page is moved by the same
    // amount in the same frame. The name drifts only as far as it must for the picture and the problem to be on the screen.
    const root = document.documentElement;
    const mine = h.el.parentElement.querySelector('.wk-f');
    const full = mine.firstElementChild.offsetHeight;
    const folds = [...h.el.closest('.wk-l').querySelectorAll('.wk-f')].map((el) => ({
      el,
      from: el === mine && !el.style.height ? 0 : el.offsetHeight,
      to: el === mine ? full : 0,
    }));
    const lay = (e) => folds.forEach((f) => (f.el.style.height = `${Math.round(f.from + (f.to - f.from) * e)}px`));
    const need = Math.min(full, mine.querySelector('.wk-art').offsetHeight + 110);
    const bar = parseFloat(getComputedStyle(root).scrollPaddingTop) || 76;
    const drift = Math.max(bar, Math.min(h.top, innerHeight - 20 - h.el.offsetHeight - need)) - h.top;
    let free = false;
    let raf = 0;
    let t0 = 0;
    const letGo = () => (free = true);
    const frame = (e) => {
      const was = top();
      lay(e);
      // Once the visitor scrolls, the page is only kept from jumping and is otherwise theirs.
      by(top() - (free ? was : h.top + Math.round(drift * e)));
    };
    const step = (now) => {
      t0 ||= now;
      const t = Math.min(1, (now - t0) / FOLD);
      frame(t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
      if (t < 1) {
        raf = requestAnimationFrame(step);
        return;
      }
      mine.style.height = '';
      setShut([]);
    };
    root.style.overflowAnchor = 'none';
    frame(0);
    raf = requestAnimationFrame(step);
    addEventListener('touchstart', letGo, { passive: true });
    addEventListener('wheel', letGo, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      root.style.overflowAnchor = '';
      removeEventListener('touchstart', letGo);
      removeEventListener('wheel', letGo);
    };
  }, [at]);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('flow:measure'));
  }, [at]);

  // A pane of glass crosses the frame: the old picture bends as it nears, and the new one straightens behind it.
  useEffect(() => {
    const el = art.current;
    if (!prev || !el) return undefined;
    const maps = innerWidth < 900 ? [] : ['glass-out', 'glass-in'].map((id) => document.querySelector(`#${id} feDisplacementMap`));
    let raf = 0;
    let off = false;
    let t0 = 0;
    const step = (now) => {
      t0 ||= now;
      const t = Math.min(1, (now - t0) / 820);
      const g = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      el.style.setProperty('--g', g.toFixed(4));
      maps[0]?.setAttribute('scale', (105 * g).toFixed(1));
      maps[1]?.setAttribute('scale', (105 * (1 - g)).toFixed(1));
      if (t < 1) raf = requestAnimationFrame(step);
      else setPrev(null);
    };
    // It waits a moment for a picture that has not loaded, so it never uncovers an empty frame.
    const ready = [...el.querySelectorAll('.wk-in img')].map((i) => {
      i.loading = 'eager';
      return i.decode().catch(() => {});
    });
    Promise.race([Promise.all(ready), new Promise((r) => setTimeout(r, 500))]).then(() => {
      if (!off) raf = requestAnimationFrame(step);
    });
    return () => {
      off = true;
      cancelAnimationFrame(raf);
    };
  }, [at, prev]);

  return (
    <section className="sec wk" id="work" data-scene="3" aria-labelledby="work-h">
      <div className="wk-top">
        <h2 id="work-h" tabIndex={-1}>
          Selected work
        </h2>
        <p>Security, AI, systems and products.</p>
      </div>
      <ul className="wk-l">
        {ORDER.map((p) => {
          const on = p.id === at;
          const e = EXHIBIT[p.id];
          const going = !on && shut.includes(p.id);
          return (
            <li key={p.id}>
              <button
                type="button"
                className="wk-b"
                aria-expanded={on}
                aria-controls={on ? 'wk-now' : undefined}
                onClick={(ev) => {
                  if (on) return;
                  const folds = innerWidth < 900 && !still();
                  held.current = { el: ev.currentTarget, top: ev.currentTarget.getBoundingClientRect().top, folds };
                  setFresh(true);
                  setPrev(folds || still() ? null : at);
                  setShut(folds ? [...shut.filter((id) => id !== p.id), at] : []);
                  setAt(p.id);
                }}
              >
                <span className="wk-pic" aria-hidden="true">
                  <Art id={p.id} />
                </span>
                <span className="wk-n">{p.title}</span>
                <span className="wk-k">{p.type}</span>
              </button>
              {(on || going) && (
                <div className="wk-f" inert={going}>
                  <div className="wk-p xv-card" id={on ? 'wk-now' : undefined} data-new={on && fresh ? '' : undefined}>
                    <div className="wk-art" ref={on ? art : undefined} data-glass={on && prev ? '' : undefined} style={on && prev ? { '--g': 0 } : undefined}>
                      <Rest className="wk-in" data-vt={on ? p.id : undefined}>
                        <Art id={p.id} />
                      </Rest>
                      {on && prev && (
                        <>
                          <div className="wk-old" aria-hidden="true">
                            <Art id={prev} />
                          </div>
                          <i className="wk-pane" aria-hidden="true" />
                        </>
                      )}
                    </div>
                    <div className="wk-t">
                      <div>
                        <h3>{e.problem}</h3>
                        <p>{e.did}</p>
                      </div>
                      <div>
                        <p className="wk-out">{e.result}</p>
                        <p className="wk-with">{p.stack.join(', ')}</p>
                        <button type="button" className="lk" data-open={p.id}>
                          Open {p.title}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
