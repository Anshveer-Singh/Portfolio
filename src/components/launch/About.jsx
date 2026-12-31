'use client';

import { useEffect, useState } from 'react';
import { beyond, campus, workTypes } from '@/lib/data';
import { WORK } from '@/lib/work';

// The three kinds of work the light comes to a focus on, on the far side of him (Flow.jsx).
const WAYS = [
  ['applied-ai', 'Applied AI'],
  ['systems', 'Software systems'],
  ['products', 'Products'],
].map(([id, name]) => {
  const type = workTypes.find((w) => w.id === id);
  return { id, name, line: type.line, made: WORK.filter((w) => w.type === type.label) };
});

/**
 * Who he is: him, close, a short hello, and the three things he is drawn to. Pointing at one of them, tapping it
 * or pressing Enter on it sends light down its line and names the projects it led to.
 */
export default function About() {
  const [on, setOn] = useState(null);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('flow:way', { detail: on }));
  }, [on]);

  return (
    <section className="sec ab" aria-labelledby="about-h">
      <img className="ab-me" src="/launch/story/face.webp" alt="Anshveer, facing the camera" width="960" height="1200" loading="lazy" decoding="async" />
      <div className="ab-copy">
        <h2 id="about-h" tabIndex={-1}>
          Hi, I’m Anshveer.
        </h2>
        <p>I’m in my final year of computer science at VIT, and I like building software people end up using, from the model or the ledger underneath to the screen on top.</p>
      </div>
      <div className="ab-ways">
        <h3 className="vh">What I like to work on</h3>
        <ul>
          {WAYS.map((w, k) => (
            <li
              key={w.id}
              data-on={on === k ? '' : undefined}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setOn(k)}
              onPointerLeave={(e) => e.pointerType === 'mouse' && setOn(null)}
            >
              <button type="button" aria-expanded={on === k} aria-controls={`way-${w.id}`} onClick={(e) => setOn(on === k && e.nativeEvent.pointerType !== 'mouse' ? null : k)}>
                {w.name}
              </button>
              <span className="ab-line">{w.line}</span>
              <p className="ab-made" id={`way-${w.id}`}>
                {w.made.map((p) => (
                  <button key={p.id} type="button" className="lk" data-open={p.id}>
                    {p.title}
                  </button>
                ))}
              </p>
            </li>
          ))}
        </ul>
      </div>
      <dl className="ab-now">
        <div>
          <dt>Studying</dt>
          <dd>VIT Vellore, class of {campus.classOf}</dd>
        </div>
        <div>
          <dt>Based in</dt>
          <dd>Bengaluru</dd>
        </div>
        <div>
          <dt>Away from the screen</dt>
          <dd>Brown belt, {beyond.style}</dd>
        </div>
      </dl>
    </section>
  );
}
