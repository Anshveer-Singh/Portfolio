import Thumb from './Thumb';

// What is printed on each plate of the teardown: the project's real screen on the interface plate, and
// a small drawing of the documented part on the others. Drawn on a 300 by 216 board.

const Cyl = ({ cx, cy, rx = 44, h = 70 }) => (
  <g>
    <path className="s soft" d={`M${cx - rx} ${cy}v${h}c0 8 ${rx * 0.45} 14 ${rx} 14s${rx} -6 ${rx} -14V${cy}`} />
    <ellipse className="s soft" cx={cx} cy={cy} rx={rx} ry="14" />
    <path className="w" d={`M${cx - rx} ${cy + h / 3}c0 8 ${rx * 0.45} 14 ${rx} 14s${rx} -6 ${rx} -14 M${cx - rx} ${cy + (2 * h) / 3}c0 8 ${rx * 0.45} 14 ${rx} 14s${rx} -6 ${rx} -14`} />
  </g>
);

const Phone = ({ x, y }) => (
  <g>
    <rect className="s soft" x={x} y={y} width="62" height="118" rx="12" />
    <rect className="fw" x={x + 21} y={y + 8} width="20" height="4" rx="2" />
    <rect className="w" x={x + 9} y={y + 24} width="44" height="70" rx="4" />
  </g>
);

const DRAW = {
  checksum: {
    backend: (
      <>
        <Phone x={40} y={49} />
        <Phone x={198} y={49} />
        <path className="w dash" d="M108 90q42-26 84 0" />
        <path className="w dash" d="M192 128q-42 26-84 0" />
        <circle className="f" cx="150" cy="77" r="5" />
        <circle className="f" cx="150" cy="141" r="5" />
      </>
    ),
    algo: (
      <>
        {[22, 92, 162, 232].map((x, i) => (
          <g key={x}>
            <rect className="s soft" x={x} y="124" width="46" height="42" rx="6" />
            <path className="w" d={`M${x + 9} ${138}h28 M${x + 9} ${150}h18`} />
            {i < 3 && <path className="s" d={`M${x + 46} 145h24`} />}
            <path className="w dash" d={`M150 74L${x + 23} 124`} />
          </g>
        ))}
        <circle className="s soft" cx="150" cy="52" r="24" />
        <path className="s thick" d="M139 52l8 8 15-16" />
      </>
    ),
    data: (
      <>
        <Cyl cx={88} cy={62} />
        <Cyl cx={212} cy={62} />
      </>
    ),
  },
  'driver-analysis': {
    backend: (
      <>
        <rect className="w dash" x="34" y="24" width="232" height="168" rx="14" />
        <rect className="s soft" x="104" y="62" width="92" height="92" rx="10" />
        {[0, 1, 2, 3].map((i) => (
          <path key={i} className="w" d={`M${118 + i * 21} 62v-12 M${118 + i * 21} 154v12 M104 ${76 + i * 21}h-12 M196 ${76 + i * 21}h12`} />
        ))}
        {[
          [126, 84],
          [126, 108],
          [126, 132],
          [150, 96],
          [150, 120],
          [174, 108],
        ].map(([x, y], i) => (
          <circle key={i} className={i === 5 ? 'f' : 'fw'} cx={x} cy={y} r="4.5" />
        ))}
        <path className="w" d="M126 84L150 96L126 108L150 120L126 132 M150 96L174 108L150 120 M126 84L150 120 M126 132L150 96" />
      </>
    ),
    algo: (
      <>
        {Array.from({ length: 6 }, (_, r) =>
          Array.from({ length: 4 }, (_, c) => <rect key={`${r}-${c}`} className="fw dim" x={24 + c * 24} y={36 + r * 24} width="18" height="12" rx="2" />),
        )}
        <path className="s" d="M126 108h28 M146 100l8 8-8 8" />
        {[
          [170, 40, 96],
          [182, 62, 70],
          [182, 84, 84],
          [194, 106, 60],
          [182, 128, 78],
          [170, 150, 46],
        ].map(([x, y, w], i) => (
          <rect key={i} className={i === 3 ? 'f' : 'fw dim'} x={x} y={y} width={w} height="10" rx="3" />
        ))}
        <circle className="s" cx="268" cy="111" r="9" />
        <path className="s" d="M268 106v5 M268 115v.5" />
      </>
    ),
  },
  examguide: {
    algo: (
      <>
        {[
          [82, 74, 46],
          [214, 70, 42],
          [150, 158, 40],
        ].map(([cx, cy, r], k) => (
          <g key={k}>
            <circle className="w dash" cx={cx} cy={cy} r={r} />
            {Array.from({ length: 6 }, (_, i) => {
              const a = i * 1.05 + k;
              const d = r * (0.25 + (i % 3) * 0.22);
              return <circle key={i} className={k === 0 ? 'f' : 'fw'} cx={cx + Math.cos(a) * d} cy={cy + Math.sin(a) * d} r="4.5" />;
            })}
          </g>
        ))}
        <path className="w" d="M124 92L176 80 M106 112L130 134 M198 106L170 134" />
      </>
    ),
    data: (
      <>
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect className="s soft" x={52 + i * 34} y={30 + i * 14} width="112" height="146" rx="6" />
            {[0, 1, 2, 3, 4, 5].map((l) => (
              <rect key={l} className={i === 2 && l === 2 ? 'f' : 'fw dim'} x={66 + i * 34} y={50 + i * 14 + l * 18} width={l % 2 ? 60 : 84} height="7" rx="3" />
            ))}
          </g>
        ))}
      </>
    ),
  },
  'self-healing': {
    backend: (
      <>
        <rect className="s soft" x="24" y="82" width="78" height="52" rx="8" />
        <path className="fw" d="M48 96h6l14 18V96h6v24h-6L54 102v18h-6z" />
        {[34, 90, 146].map((y) => (
          <g key={y}>
            <path className="w" d={`M102 108C150 108 150 ${y + 18} 196 ${y + 18}`} />
            <rect className="s soft" x="196" y={y} width="80" height="36" rx="7" />
            <circle className="f" cx="212" cy={y + 18} r="4" />
            <rect className="fw dim" x="224" y={y + 15} width="38" height="6" rx="3" />
          </g>
        ))}
      </>
    ),
    algo: (
      <>
        {[62, 150, 238].map((cx, i) => (
          <g key={cx}>
            <circle className={i === 1 ? 'x' : 's soft'} cx={cx} cy="128" r="28" />
            {i === 1 ? <path className="x" d="M138 116l24 24 M162 116l-24 24" /> : <circle className="f" cx={cx} cy="128" r="6" />}
          </g>
        ))}
        <path className="x fill" d="M156 36l-20 30h14l-8 26 24-34h-14z" />
        <path className="w dash" d="M90 128h32 M178 128h32" />
        <path className="s" d="M62 164c0 26 176 26 176 0 M232 160l6 6 6-6" />
      </>
    ),
  },
  realpro: {
    backend: (
      <>
        <rect className="s soft" x="30" y="68" width="96" height="80" rx="10" />
        {[84, 100, 116, 132].map((y, i) => (
          <rect key={y} className="fw dim" x="44" y={y} width={i % 2 ? 46 : 68} height="7" rx="3" />
        ))}
        <path className="w dash" d="M126 108h52" />
        <Cyl cx={226} cy={74} rx={40} h={60} />
        <circle className="s" cx="152" cy="156" r="9" />
        <path className="s" d="M152 165v22 M152 180h8" />
      </>
    ),
    data: (
      <>
        <defs>
          <pattern id="xv-units" width="5" height="5" patternUnits="userSpaceOnUse">
            <rect width="3.6" height="3.6" rx="0.6" className="unit" />
          </pattern>
        </defs>
        <rect x="25" y="33" width="250" height="150" fill="url(#xv-units)" />
        <rect className="s" x="23" y="31" width="254" height="154" rx="4" />
      </>
    ),
  },
  vall: {
    data: (
      <>
        {[28, 116, 204].map((x, i) => (
          <g key={x}>
            <rect className="s soft" x={x} y={40 + i * 12} width="70" height="122" rx="8" />
            <path className="w" d={`M${x + 16} ${54 + i * 12}c-6 0-6 4-6 8v10c0 4-2 6-5 6 3 0 5 2 5 6v10c0 4 0 8 6 8`} />
            {[0, 1, 2, 3].map((l) => (
              <rect key={l} className={i === 1 && l === 1 ? 'f' : 'fw dim'} x={x + 22} y={60 + i * 12 + l * 16} width={l % 2 ? 26 : 36} height="7" rx="3" />
            ))}
          </g>
        ))}
      </>
    ),
  },
  'mental-health': {
    backend: (
      <>
        <rect className="s soft" x="110" y="52" width="80" height="112" rx="10" />
        {[68, 98, 128].map((y) => (
          <g key={y}>
            <rect className="w" x="122" y={y} width="56" height="20" rx="4" />
            <circle className="f" cx="133" cy={y + 10} r="3.5" />
          </g>
        ))}
        {[80, 108, 136].map((y) => (
          <circle key={y} className="fw" cx="38" cy={y} r="5" />
        ))}
        <path className="w" d="M48 108h54 M94 100l8 8-8 8 M190 108h54 M236 100l8 8-8 8" />
        <circle className="s soft" cx="268" cy="108" r="16" />
        <path className="s" d="M260 108l6 6 10-12" />
      </>
    ),
    algo: (
      <>
        <path
          className="w faint"
          d={[
            [60, [52, 88, 124, 160]],
            [150, [44, 76, 108, 140, 172]],
          ]
            .map(([x, ys], c) => {
              const next = c === 0 ? [44, 76, 108, 140, 172] : [84, 132];
              const nx = c === 0 ? 150 : 240;
              return ys.map((y) => next.map((ny) => `M${x} ${y}L${nx} ${ny}`).join(' ')).join(' ');
            })
            .join(' ')}
        />
        {[52, 88, 124, 160].map((y) => (
          <circle key={`a${y}`} className="fw" cx="60" cy={y} r="7" />
        ))}
        {[44, 76, 108, 140, 172].map((y) => (
          <circle key={`b${y}`} className="s soft" cx="150" cy={y} r="8" />
        ))}
        <circle className="f" cx="240" cy="84" r="11" />
        <circle className="s soft" cx="240" cy="132" r="11" />
      </>
    ),
  },
};

/** One plate of a project's teardown, or nothing when the project has no such part. */
export default function Plate({ id, layer }) {
  if (layer === 'ui') {
    return (
      <div className="xv-ui">
        <Thumb id={id} />
      </div>
    );
  }
  const d = DRAW[id]?.[layer];
  if (!d) return null;
  return (
    <svg className="xv-d" viewBox="0 0 300 216" aria-hidden="true">
      {d}
    </svg>
  );
}
