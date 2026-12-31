'use client';

import { useRef, useState } from 'react';

// The app's fourteen looks: name, the colour the stage floods with, whether that colour is light, and the card's foil.
const LOOKS = [
  ['checksum', 'Checksum', '#0C214A', 0, '#379B76'],
  ['vermilion', 'Vermilion', '#DE5039', 0, '#E3B75E'],
  ['cobalt', 'Cobalt', '#1C40D1', 0, '#D2D5DD'],
  ['marigold', 'Marigold', '#F5B71D', 1, '#5E6168'],
  ['racing', 'Racing green', '#13412F', 0, '#D79167'],
  ['petal', 'Petal', '#F3A9BB', 1, '#E9B39F'],
  ['mono', 'Mono', '#17191A', 0, '#D2D5DD'],
  ['ivory', 'Ivory', '#F3E9D0', 1, '#6462CE'],
  ['onyx', 'Onyx & Gold', '#1C1A17', 0, '#E3B95F'],
  ['lagoon', 'Lagoon', '#0A6E9A', 0, '#3BA0BD'],
  ['blossom', 'Blossom', '#9E2B7A', 0, '#D2659B'],
  ['sage', 'Sage', '#4A6B1E', 0, '#829F4E'],
  ['midnight', 'Midnight', '#111336', 0, '#6564CE'],
  ['deepsea', 'Deep Sea', '#0C4A61', 0, '#3FA4BE'],
];

export default function LookPicker() {
  const [at, setAt] = useState(0);
  const [from, setFrom] = useState({ i: 0, x: '50%', y: '50%' });
  const stage = useRef(null);
  const phone = useRef(null);
  const frame = useRef(0);
  const [id, name, colour, light] = LOOKS[at];

  const pick = (i, e) => {
    if (i === at) return;
    const box = stage.current.getBoundingClientRect();
    const b = e.currentTarget.getBoundingClientRect();
    setFrom({ i: at, x: `${b.left + b.width / 2 - box.left}px`, y: `${b.top + b.height / 2 - box.top}px` });
    setAt(i);
  };

  const onKey = (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const i = (at + d + LOOKS.length) % LOOKS.length;
    const btn = e.currentTarget.children[i];
    btn.focus();
    btn.click();
  };

  // Tilt the phone toward the pointer; the foil's highlight follows it.
  const tilt = (e) => {
    if (e.pointerType === 'touch') return;
    const r = phone.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const s = phone.current.style;
      s.setProperty('--ry', `${((x - 0.5) * 22).toFixed(2)}deg`);
      s.setProperty('--rx', `${((0.5 - y) * 16).toFixed(2)}deg`);
      s.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
      s.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
      phone.current.dataset.live = '';
    });
  };
  const rest = () => {
    cancelAnimationFrame(frame.current);
    delete phone.current.dataset.live;
    for (const k of ['--rx', '--ry', '--gx', '--gy']) phone.current.style.removeProperty(k);
  };

  return (
    <div className="looks" ref={stage} data-light={light ? '' : undefined} style={{ '--flood': LOOKS[from.i][2] }}>
      <div key={at} className="flood" style={{ '--to': colour, '--ox': from.x, '--oy': from.y }} aria-hidden="true" />
      <div className="looks-copy">
        <p className="looks-h">Fourteen looks for the home card.</p>
        <p>Each look has its own colours and its own foil on the card. Point at the phone to tilt it.</p>
        <div className="swatches" role="radiogroup" aria-label="Look" onKeyDown={onKey}>
          {LOOKS.map(([lid, lname, c, , foil], i) => (
            <button
              key={lid}
              type="button"
              role="radio"
              aria-checked={i === at}
              aria-label={lname}
              tabIndex={i === at ? 0 : -1}
              className="sw"
              style={{ '--c': c, '--f': foil }}
              data-sfx="snap"
              onClick={(e) => pick(i, e)}
            />
          ))}
        </div>
        <p className="look-name" aria-live="polite">
          <span>{String(at + 1).padStart(2, '0')} / 14</span> {name}
        </p>
      </div>
      <div className="looks-stage" onPointerMove={tilt} onPointerLeave={rest}>
        <div className="phone" ref={phone}>
          <div className="screen">
            <img key={id} src={`/launch/checksum/looks/${id}.webp`} alt={`The Checksum home screen in the ${name} look.`} width="540" height="1200" decoding="async" />
            <i className="foil" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
