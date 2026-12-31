'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Rest from './Rest';
import Thumb from './Thumb';
import { EXHIBIT, WORK } from '@/lib/work';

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
  const art = useRef(null);
  const held = useRef(null);

  // Opening one project closes another; the name that was pressed stays under the finger.
  useLayoutEffect(() => {
    const h = held.current;
    held.current = null;
    if (h) scrollBy({ top: h.el.getBoundingClientRect().top - h.top, behavior: 'instant' });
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
          return (
            <li key={p.id}>
              <button
                type="button"
                className="wk-b"
                aria-expanded={on}
                aria-controls={on ? 'wk-now' : undefined}
                onClick={(ev) => {
                  if (on) return;
                  held.current = { el: ev.currentTarget, top: ev.currentTarget.getBoundingClientRect().top };
                  setFresh(true);
                  setPrev(matchMedia('(prefers-reduced-motion: reduce)').matches ? null : at);
                  setAt(p.id);
                }}
              >
                <span className="wk-pic" aria-hidden="true">
                  <Art id={p.id} />
                </span>
                <span className="wk-n">{p.title}</span>
                <span className="wk-k">{p.type}</span>
              </button>
              {on && (
                <div className="wk-p xv-card" id="wk-now" data-new={fresh ? '' : undefined}>
                  <div className="wk-art" ref={art} data-glass={prev ? '' : undefined} style={prev ? { '--g': 0 } : undefined}>
                    <Rest className="wk-in" data-vt={p.id}>
                      <Art id={p.id} />
                    </Rest>
                    {prev && (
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
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
