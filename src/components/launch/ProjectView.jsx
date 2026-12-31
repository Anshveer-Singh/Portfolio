'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef } from 'react';
import Thumb from './Thumb';
import { WORK, colourOf, partsOf } from '@/lib/work';

const wait = () => <p className="demo-wait">Loading the demo…</p>;
const DEMOS = {
  checksum: dynamic(() => import('./demos/LookPicker'), { ssr: false, loading: wait }),
  'driver-analysis': dynamic(() => import('./demos/XRay'), { ssr: false, loading: wait }),
  examguide: dynamic(() => import('./demos/Graph'), { ssr: false, loading: wait }),
  'self-healing': dynamic(() => import('./demos/Cluster'), { ssr: false, loading: wait }),
  realpro: dynamic(() => import('./demos/Magnifier'), { ssr: false, loading: wait }),
  vall: dynamic(() => import('./demos/Magnifier'), { ssr: false, loading: wait }),
  'mental-health': dynamic(() => import('./demos/Boundary'), { ssr: false, loading: wait }),
};
const DEMO_TITLE = {
  checksum: 'Pick a look',
  'driver-analysis': 'Look under the bytes',
  examguide: 'Pull the graph around',
  'self-healing': 'Crash a replica',
  realpro: 'Look closer',
  vall: 'Look closer',
  'mental-health': 'Move a new case',
};

/** A project's own page, opened over the site. Its picture grows into place from the card that opened it. */
export default function ProjectView({ id, onClose, onNext }) {
  const box = useRef(null);
  const i = WORK.findIndex((p) => p.id === id);
  const p = WORK[i];
  const nxt = WORK[(i + 1) % WORK.length];
  const Demo = DEMOS[id];

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.scrollTop = 0;
    el.focus({ preventScroll: true });
  }, [id]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!p) return null;
  const n = String(i + 1).padStart(2, '0');
  return (
    <div className="pv" role="dialog" aria-modal="true" aria-labelledby="pv-t" tabIndex={-1} ref={box} style={{ '--c': colourOf(p) }}>
      <div className="pv-bar">
        <p className="pv-crumb">
          <span>
            {n} / {String(WORK.length).padStart(2, '0')}
          </span>
          Selected work
        </p>
        <button type="button" className="pv-x" onClick={onClose} data-magnetic>
          Close <kbd>Esc</kbd>
        </button>
      </div>

      <header className="pv-hero">
        <div className="pv-media" style={{ viewTransitionName: 'pm' }}>
          <Thumb id={p.id} />
        </div>
        <div className="pv-head">
          <p className="pv-k">
            {p.type} · {p.context}
          </p>
          <h2 id="pv-t" className="pv-t" data-text={p.title}>
            {p.title}
          </h2>
          <p className="pv-sum">{p.summary}</p>
          <ul className="pv-stack" aria-label="Built with">
            {p.stack.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          {(p.url || p.site) && (
            <p className="pv-links">
              {p.url && (
                <a className="btn-w" href={p.url} target="_blank" rel="noopener noreferrer" data-magnetic>
                  {p.urlLabel ?? 'Open'}
                </a>
              )}
              {p.site && (
                <a className="btn-o" href={p.site} target="_blank" rel="noopener noreferrer" data-magnetic>
                  Website
                </a>
              )}
            </p>
          )}
        </div>
      </header>

      {Demo && (
        <section className="pv-demo" aria-labelledby="pv-d">
          <h3 id="pv-d" className="pv-h">
            {DEMO_TITLE[id]}
          </h3>
          <Demo id={p.id} />
        </section>
      )}

      <section className="pv-more" aria-label="Details">
        <div>
          <h3 className="pv-h">What it does</h3>
          <ul className="pv-pts">
            {p.points.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          {p.note && <p className="pv-note">{p.note.replace(' — ', ': ')}</p>}
        </div>
        <div>
          <h3 className="pv-h">How it is built</h3>
          <dl className="pv-parts">
            {partsOf(p.id).map(({ layer, part }) => (
              <div key={layer}>
                <dt>{layer}</dt>
                <dd>{part}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <button type="button" className="pv-next" onClick={() => onNext(nxt.id)} style={{ '--c': colourOf(nxt) }}>
        <span>Next project</span>
        <b>{nxt.title}</b>
      </button>
    </div>
  );
}
