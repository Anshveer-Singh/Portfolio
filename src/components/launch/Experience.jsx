import { campus, experience } from '@/lib/data';

// What each role was, in plain words, and the project it led to. Oldest first, the way the line runs.
const MORE = {
  'Dell Technologies': {
    body: 'I worked on two projects. One was AI-assisted security analysis: Ghidra, paired with language models running locally, checking Windows drivers for vulnerabilities.',
    result: 'Analysis went from hours to minutes, at 96% detection accuracy.',
    project: ['driver-analysis', 'About the driver project'],
  },
  Smartbridge: {
    body: 'A training programme built on Google Cloud. I learned to train and deploy models on Vertex AI, and built a mental-health classifier with it.',
    project: ['mental-health', 'About the classifier'],
  },
};

/** Two internships on one line of light, which bends at each of them. */
export default function Experience() {
  return (
    <section className="sec xp" id="experience" data-scene="2" aria-labelledby="xp-h">
      <h2 id="xp-h" tabIndex={-1}>
        Experience
      </h2>
      <div className="xp-line" aria-hidden="true">
        <svg viewBox="0 0 100 128" preserveAspectRatio="none" focusable="false">
          <defs>
            <linearGradient id="xp-g" gradientUnits="userSpaceOnUse" x1="-5" x2="100" y1="0" y2="0">
              <stop offset="0" stopColor="#dfe8ff" stopOpacity="0" />
              <stop offset="0.06" stopColor="#dfe8ff" />
              <stop offset="0.36" stopColor="#fff" />
              <stop offset="0.8" stopColor="#8fa8ff" />
              <stop offset="1" stopColor="#8fa8ff" stopOpacity="0.2" />
            </linearGradient>
          </defs>
          <path d="M-5 20L0 52L33 96L80 28L100 50" stroke="url(#xp-g)" />
        </svg>
      </div>
      <ol className="xp-l">
        {[...experience].reverse().map((x) => {
          const m = MORE[x.company] ?? { body: x.body };
          return (
            <li key={x.company} className="xp-i">
              <i aria-hidden="true" />
              <p className="xp-when">{x.period.replace(' — ', ' to ')}</p>
              <h3>{x.company}</h3>
              <p className="xp-role">
                {x.role}, {x.place}
              </p>
              <p className="xp-b">{m.body}</p>
              {m.result && <p className="xp-r">{m.result}</p>}
              <p className="xp-x">
                {m.project && (
                  <button type="button" className="lk" data-open={m.project[0]}>
                    {m.project[1]}
                  </button>
                )}
                {x.links.map((l) => (
                  <a key={l.label} className="lk" href={l.url} target="_blank" rel="noopener noreferrer">
                    {l.label}
                  </a>
                ))}
              </p>
            </li>
          );
        })}
        <li className="xp-i">
          <p className="xp-when">{campus.classOf}</p>
          <p className="xp-role">Graduating from VIT.</p>
        </li>
      </ol>
    </section>
  );
}
