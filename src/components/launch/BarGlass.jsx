'use client';

import { useEffect, useRef } from 'react';

/**
 * How the rim of the glass bends light, as a picture: red and green say which way and how far to look, and blue
 * says where the rim is. The bend is steepest at the very edge and gone a little way in, like a rounded lens.
 */
function lens(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  const im = g.createImageData(w, h);
  const r = h / 2;
  const rim = h * 0.27;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5;
      const cx = Math.min(w - r, Math.max(r, px));
      const [dx, dy] = [px - cx, y + 0.5 - r];
      const d = Math.hypot(dx, dy) || 1;
      const t = Math.min(1, Math.max(0, 1 - (r - d) / rim));
      const bend = t * t * 0.5;
      const i = (y * w + x) * 4;
      im.data[i] = 255 * (0.5 - (dx / d) * bend);
      im.data[i + 1] = 255 * (0.5 - (dy / d) * bend);
      im.data[i + 2] = 255 * Math.min(1, t * 1.5);
      im.data[i + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  return cv.toDataURL();
}

// Each colour bends by a slightly different amount, so the rim splits light a little.
const SPLIT = [
  ['r', 21, '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0'],
  ['g', 19.5, '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0'],
  ['b', 18, '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0'],
];

/**
 * The top bar's glass. The page really passes through it: frosted in the middle, so the links stay readable, and
 * bent around the rim. Only Chromium can bend what is behind an element; elsewhere it is
 * frosted glass. Over the white of Education it turns pale, with dark text.
 */
export default function BarGlass() {
  const ref = useRef(null);
  const map = useRef(null);

  useEffect(() => {
    const el = ref.current;
    const bar = el.parentElement;
    let size = '';
    const bends = /Chrome\/\d/.test(navigator.userAgent) && CSS.supports('backdrop-filter', 'url(#a)');
    const fit = () => {
      const [w, h] = [el.offsetWidth, el.offsetHeight];
      if (!w || !h || size === `${w} ${h}`) return;
      size = `${w} ${h}`;
      map.current.setAttribute('width', w);
      map.current.setAttribute('height', h);
      map.current.setAttribute('href', lens(w, h));
      el.style.backdropFilter = 'url(#bar-lens)';
    };
    const ro = bends ? new ResizeObserver(fit) : null;
    ro?.observe(el);

    // What is behind the middle of the bar decides which way round the text is.
    const pale = document.getElementById('education');
    const io = new IntersectionObserver(([e]) => bar.toggleAttribute('data-pale', e.isIntersecting), { rootMargin: '-5% 0px -94.5% 0px' });
    if (pale) io.observe(pale);
    return () => {
      ro?.disconnect();
      io.disconnect();
    };
  }, []);

  return (
    <span className="bar-g" ref={ref} aria-hidden="true">
      <svg className="defs" width="0" height="0" focusable="false">
        <filter id="bar-lens" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage ref={map} x="0" y="0" preserveAspectRatio="none" result="map" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="frost" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.3" result="clear" />
          {SPLIT.map(([k, scale, only]) => [
            <feDisplacementMap key={`${k}d`} in="clear" in2="map" scale={scale} xChannelSelector="R" yChannelSelector="G" result={`${k}d`} />,
            <feColorMatrix key={k} in={`${k}d`} values={only} result={k} />,
          ])}
          <feBlend in="r" in2="g" mode="screen" result="rg" />
          <feBlend in="rg" in2="b" mode="screen" result="bent" />
          <feColorMatrix in="map" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="rim" />
          <feComposite in="bent" in2="rim" operator="in" result="edge" />
          <feMerge result="glass">
            <feMergeNode in="frost" />
            <feMergeNode in="edge" />
          </feMerge>
          <feColorMatrix in="glass" type="saturate" values="1.35" />
        </filter>
      </svg>
    </span>
  );
}
