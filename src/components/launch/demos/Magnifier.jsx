'use client';

import { useEffect, useRef, useState } from 'react';

const SHOTS = {
  realpro: { src: '/lemon.png', w: 800, h: 387, alt: 'The Lemon storefront, built on RealPro Nexus.' },
  vall: { src: '/vall.png', w: 800, h: 382, alt: 'The VALL Social app.' },
};
const ZOOM = 2.4;

/** A loupe over a screenshot of the live product: move it to read the small print. */
export default function Magnifier({ id }) {
  const shot = SHOTS[id] ?? SHOTS.realpro;
  const box = useRef(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const el = box.current;
    const place = (e) => {
      const r = el.getBoundingClientRect();
      const x = Math.min(r.width, Math.max(0, e.clientX - r.left));
      const y = Math.min(r.height, Math.max(0, e.clientY - r.top));
      el.style.setProperty('--x', `${x}px`);
      el.style.setProperty('--y', `${y}px`);
      el.style.setProperty('--bw', `${r.width * ZOOM}px`);
      el.style.setProperty('--bh', `${r.height * ZOOM}px`);
      el.style.setProperty('--bx', `${-x * ZOOM}px`);
      el.style.setProperty('--by', `${-y * ZOOM}px`);
    };
    const enter = (e) => {
      place(e);
      setActive(true);
    };
    const leave = (e) => {
      if (e.pointerType !== 'touch') setActive(false);
    };
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointerdown', enter);
    el.addEventListener('pointermove', place);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointerdown', enter);
      el.removeEventListener('pointermove', place);
      el.removeEventListener('pointerleave', leave);
    };
  }, []);

  return (
    <div className="mg-wrap">
      <div className={`mg${active ? ' on' : ''}`} ref={box} data-cursor="lens" style={{ '--src': `url(${shot.src})`, aspectRatio: `${shot.w} / ${shot.h}` }}>
        <img src={shot.src} alt={shot.alt} width={shot.w} height={shot.h} decoding="async" draggable="false" />
        <i className="mg-lens" aria-hidden="true" />
      </div>
      <div className="demo-row">
        <p className="demo-hint">{active ? 'Move to look around.' : 'Point at the screenshot, or touch and drag, to look closer.'}</p>
        <p className="demo-cap">A screenshot of the live site.</p>
      </div>
    </div>
  );
}
