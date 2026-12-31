'use client';

import { useEffect, useRef, useState } from 'react';

// An illustrative driver, not a real one: an IOCTL handler that maps whatever physical address it is given.
const CODE = [
  'NTSTATUS DispatchIoctl(PDEVICE_OBJECT dev, PIRP irp)',
  '{',
  '  PIO_STACK_LOCATION sp = IoGetCurrentIrpStackLocation(irp);',
  '  PMAP_REQUEST req = irp->AssociatedIrp.SystemBuffer;',
  '  ULONG code = sp->Parameters.DeviceIoControl.IoControlCode;',
  '  PVOID va;',
  '',
  '  switch (code) {',
  '  case IOCTL_READ_PORT:',
  '    req->Value = __inbyte(req->Port);',
  '    break;',
  '  case IOCTL_MAP_PHYSICAL:',
  '    va = MmMapIoSpace(req->PhysAddr, req->Length, MmNonCached);',
  '    RtlCopyMemory(req->Out, va, req->Length);',
  '    MmUnmapIoSpace(va, req->Length);',
  '    break;',
  '  }',
  '  IoCompleteRequest(irp, IO_NO_INCREMENT);',
  '  return STATUS_SUCCESS;',
  '}',
];
const FLAG = 12; // the line the tool flags

// The same rows as raw bytes, which is what you start from.
const HEX = (() => {
  let s = 20262027;
  const byte = () => {
    s = (s * 1103515245 + 12345) >>> 0;
    return ((s >>> 16) & 255).toString(16).padStart(2, '0');
  };
  // Laid out like a hex dump: offset, sixteen bytes, then the same bytes as text.
  return CODE.map((_, i) => {
    const bytes = Array.from({ length: 16 }, byte);
    const text = bytes.map((b) => {
      const c = parseInt(b, 16);
      return c > 32 && c < 127 ? String.fromCharCode(c) : '.';
    });
    return `${(0x11a40 + i * 16).toString(16).padStart(8, '0')}  ${bytes.slice(0, 8).join(' ')}  ${bytes.slice(8).join(' ')}  |${text.join('')}|`;
  });
})();

const sfx = (name) => window.dispatchEvent(new CustomEvent('sfx', { detail: name }));

/** A lens that turns the raw bytes of a driver into readable code where it passes, and stops on the dangerous line. */
export default function XRay() {
  const box = useRef(null);
  const flagRef = useRef(null);
  const [all, setAll] = useState(false);
  const [found, setFound] = useState(false);
  const foundRef = useRef(false);

  useEffect(() => {
    const el = box.current;
    let x = 0.3;
    let y = 0.2;
    let idle = true;
    let wake = 0;
    let raf = 0;
    let t0 = performance.now();
    let wide = 0; // how far the text reaches
    const resized = () => (wide = 0);
    window.addEventListener('resize', resized);
    const place = (px, py) => {
      el.style.setProperty('--x', `${px}px`);
      el.style.setProperty('--y', `${py}px`);
      // Is the lens over the flagged line?
      const r = el.getBoundingClientRect();
      const f = flagRef.current.getBoundingClientRect();
      const lens = parseFloat(getComputedStyle(el).getPropertyValue('--r')) || 90;
      const fy = f.top - r.top + f.height / 2;
      const hit = Math.abs(py - fy) < lens * 0.7 && px > f.left - r.left - lens * 0.3 && px < f.right - r.left + lens * 0.3;
      if (hit !== foundRef.current) {
        foundRef.current = hit;
        setFound(hit);
        if (hit) sfx('scan');
      }
    };
    // Left alone, the lens wanders over the text by itself, never over the empty space to its right.
    const wander = (now) => {
      raf = 0;
      if (!idle) return;
      const t = (now - t0) / 1000;
      const r = el.getBoundingClientRect();
      if (!wide) wide = Math.min(r.width, Math.max(...[...el.querySelectorAll('pre')].map((p) => p.scrollWidth)));
      x = 0.5 + 0.38 * Math.sin(t * 0.7);
      y = 0.5 + 0.36 * Math.sin(t * 0.43 + 1.2);
      place(x * wide, y * r.height);
      raf = requestAnimationFrame(wander);
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (e.isIntersecting && idle && !matchMedia('(prefers-reduced-motion: reduce)').matches) raf = requestAnimationFrame(wander);
    });
    io.observe(el);
    const move = (e) => {
      const r = el.getBoundingClientRect();
      idle = false;
      clearTimeout(wake);
      cancelAnimationFrame(raf);
      raf = 0;
      place(e.clientX - r.left, e.clientY - r.top);
      wake = setTimeout(() => {
        idle = true;
        t0 = performance.now();
        if (!raf) raf = requestAnimationFrame(wander);
      }, 2600);
    };
    // Arrow keys move the lens too.
    const key = (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const cx = parseFloat(el.style.getPropertyValue('--x')) || r.width / 2;
      const cy = parseFloat(el.style.getPropertyValue('--y')) || r.height / 2;
      move({ clientX: r.left + Math.min(r.width, Math.max(0, cx + d[0] * 24)), clientY: r.top + Math.min(r.height, Math.max(0, cy + d[1] * 18)) });
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerdown', move);
    el.addEventListener('keydown', key);
    return () => {
      io.disconnect();
      window.removeEventListener('resize', resized);
      cancelAnimationFrame(raf);
      clearTimeout(wake);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', move);
      el.removeEventListener('keydown', key);
    };
  }, []);

  return (
    <div className="xr-wrap">
      <div
        className={`xr${all ? ' all' : ''}${found ? ' found' : ''}`}
        ref={box}
        tabIndex={0}
        role="group"
        aria-label="X-ray lens over a driver. Move the pointer, or use the arrow keys, to read the code under the bytes."
        data-cursor="none"
      >
        <pre className="xr-hex" aria-hidden="true">
          {HEX.join('\n')}
        </pre>
        <pre className="xr-code">
          {CODE.map((line, i) => (
            <span key={i} ref={i === FLAG ? flagRef : undefined} className={i === FLAG ? 'xr-flag' : undefined}>
              {line || ' '}
              {'\n'}
            </span>
          ))}
        </pre>
        <i className="xr-lens" aria-hidden="true" />
        <div className="xr-find" role="status">
          {found && (
            <>
              <b>Flagged: high risk</b>
              <span>The physical address and the length come straight from the caller, and nothing checks them. Any program could read any memory.</span>
            </>
          )}
        </div>
      </div>
      <div className="demo-row">
        <label className="tog">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
          <span>Show all the code</span>
        </label>
        <p className="demo-cap">Illustrative code, not from a real driver. It shows the kind of pattern the tool looks for.</p>
      </div>
    </div>
  );
}
