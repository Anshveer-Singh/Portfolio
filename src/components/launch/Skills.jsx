'use client';

import { useEffect, useState } from 'react';
import { skills } from '@/lib/data';
import { PROOF, WORK } from '@/lib/work';

/**
 * What he works with, by kind, each next to the projects it was used in. Choosing a project, by mouse, touch
 * or keyboard, picks out everything that went into it.
 */
export default function Skills() {
  const [pick, setPick] = useState(null);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('flow:redraw'));
  }, [pick]);
  const stack = pick ? WORK.find((w) => w.id === pick).stack.join(' ').toLowerCase() : '';

  return (
    <section className="sec cp" id="skills" data-scene="5" aria-labelledby="skl-h">
      <h2 id="skl-h" tabIndex={-1}>
        What I work with
      </h2>
      <div className="cp-pick" role="group" aria-label="Show what went into a project">
        {WORK.map((w) => (
          <button key={w.id} type="button" aria-pressed={pick === w.id} onClick={() => setPick((p) => (p === w.id ? null : w.id))}>
            {w.title}
          </button>
        ))}
      </div>
      <div className="cp-l" data-pick={pick ? '' : undefined}>
        {Object.entries(skills).map(([kind, list]) => {
          const p = PROOF[kind] ?? { used: [], in: [] };
          const sorted = [...list].sort((a, b) => p.used.includes(b) - p.used.includes(a));
          const on = pick && p.in.includes(pick);
          // Only the skills that project's own record names.
          const went = (s) => on && stack.includes(s.toLowerCase());
          return (
            <div key={kind} className="cp-r" data-on={on ? '' : undefined}>
              <h3>{kind.replace('&', 'and')}</h3>
              <p className="cp-s">
                {sorted.map((s, i) => (
                  <span key={s}>
                    {p.used.includes(s) ? <b data-went={went(s) ? '' : undefined}>{s}</b> : s}
                    {i < sorted.length - 1 && ', '}
                  </span>
                ))}
              </p>
              <p className="cp-e">
                {p.in.map((id) => (
                  <button key={id} type="button" className="lk" data-open={id}>
                    {WORK.find((w) => w.id === id).title}
                  </button>
                ))}
                {p.link && (
                  <a className="lk" href={p.link[0]}>
                    {p.link[1]}
                  </a>
                )}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
