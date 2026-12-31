// A project's picture: a screenshot where there is one, otherwise a small drawing of what it does.
// Used by the strip, the exploded view and the project page, so it has no hooks.

const MINI_GRAPH = {
  n: [
    [50, 40, 9],
    [92, 26, 6],
    [128, 52, 7],
    [84, 72, 11],
    [40, 94, 6],
    [128, 104, 8],
    [170, 80, 5],
    [176, 30, 4],
  ],
  e: [
    [0, 1],
    [0, 3],
    [1, 2],
    [2, 3],
    [3, 4],
    [3, 5],
    [2, 6],
    [5, 6],
    [6, 7],
    [1, 7],
  ],
};

// The classifier's boundary, and points on either side of it.
const bound = (x) => 66 + 16 * Math.sin(x / 26);
const BOUND_D = `M${Array.from({ length: 21 }, (_, i) => `${i * 10} ${bound(i * 10).toFixed(1)}`).join(' L')}`;
const DOTS = Array.from({ length: 46 }, (_, i) => {
  const a = (i * 137.5 * Math.PI) / 180;
  const r = 14 + ((i * 53) % 70);
  const x = Math.round(100 + Math.cos(a) * r * 1.25);
  const y = Math.round(66 + Math.sin(a) * r * 0.62);
  return [x, y, y > bound(x) ? 1 : 0];
});

export default function Thumb({ id }) {
  switch (id) {
    case 'checksum':
      return (
        <div className="th th-cs">
          <img src="/launch/checksum/looks/checksum.webp" alt="" width="540" height="1200" loading="lazy" decoding="async" />
        </div>
      );
    case 'driver-analysis':
      return (
        <div className="th th-dr" aria-hidden="true">
          <pre className="th-hex">
            {'48 8b c4 48 89 58 08 48\n89 68 10 48 89 70 18 57\n41 54 41 55 41 56 41 57\n48 83 ec 40 4c 8b f1 48\n8b 0d 7a 2f 00 00 33 db\n4c 8b e2 48 85 c9 74 12'}
          </pre>
          <pre className="th-code">
            {'va = '}
            <b>MmMapIoSpace</b>
            {'(\n  req->PhysAddr,\n  req->Length,\n  MmNonCached);'}
          </pre>
        </div>
      );
    case 'examguide':
      return (
        <svg className="th th-svg th-eg" viewBox="0 0 200 132" aria-hidden="true">
          {MINI_GRAPH.e.map(([a, b]) => (
            <line key={`${a}-${b}`} x1={MINI_GRAPH.n[a][0]} y1={MINI_GRAPH.n[a][1]} x2={MINI_GRAPH.n[b][0]} y2={MINI_GRAPH.n[b][1]} />
          ))}
          {MINI_GRAPH.n.map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} style={{ '--i': i }} className={`g${i % 3}`} />
          ))}
        </svg>
      );
    case 'self-healing':
      return (
        <div className="th th-sh" aria-hidden="true">
          <span className="th-lb">Nginx</span>
          <span className="th-nodes">
            <i />
            <i />
            <i />
          </span>
        </div>
      );
    case 'realpro':
      return (
        <div className="th th-img">
          <img src="/lemon.png" alt="" width="800" height="387" loading="lazy" decoding="async" />
        </div>
      );
    case 'vall':
      return (
        <div className="th th-img">
          <img src="/vall.png" alt="" width="800" height="382" loading="lazy" decoding="async" />
        </div>
      );
    case 'mental-health':
      return (
        <svg className="th th-svg th-mh" viewBox="0 0 200 132" aria-hidden="true">
          <path className="th-bound" d={BOUND_D} />
          {DOTS.map(([x, y, k], i) => (
            <circle key={i} cx={x} cy={y} r="3" className={k ? 'k1' : 'k0'} />
          ))}
        </svg>
      );
    default:
      return null;
  }
}
