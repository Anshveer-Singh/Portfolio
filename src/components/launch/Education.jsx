import { campus, profile } from '@/lib/data';

// The coursework as layers, the ones everything rests on last.
const LAYERS = [
  ['Applied', ['Artificial Intelligence', 'NLP', 'Software Engineering']],
  ['Systems', ['Operating Systems', 'Computer Networks', 'Compiler Design', 'Cloud Architecture', 'Embedded Systems', 'Cryptography & Network Security']],
  ['Foundations', ['Design & Analysis of Algorithms', 'Theory of Computation', 'Linear Algebra']],
];

/** What he studies, drawn as light sinking through the layers of the degree. */
export default function Education() {
  const credly = profile.socials.find((s) => s.label === 'Credly')?.url;
  return (
    <section className="sec ed" id="education" data-scene="4" aria-labelledby="edu-h">
      <div className="ed-bg" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="ed-g">
        <div>
          <h2 id="edu-h" tabIndex={-1}>
            Computer science, at VIT Vellore.
          </h2>
          <p className="ed-lead">Theory at the base, systems on top of it, and applied work in AI and software above that.</p>
          <dl className="ed-f">
            <div>
              <dt>Degree</dt>
              <dd>B.Tech, Computer Science and Engineering</dd>
            </div>
            <div>
              <dt>Class of</dt>
              <dd>{campus.classOf}</dd>
            </div>
            <div>
              <dt>CGPA</dt>
              <dd>{campus.cgpa}</dd>
            </div>
          </dl>
          <a className="lk" href={credly} target="_blank" rel="noopener noreferrer">
            Certifications and badges on Credly
          </a>
        </div>
        <div className="ed-s">
          <svg className="ed-ray" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path d="M8 0L38 11L56 40L70 70L78 100" stroke="#fff" strokeWidth="9" opacity="0.75" />
            <path d="M8 0L38 11L56 40L70 70L78 100" stroke="#2f4fe0" strokeWidth="1.6" />
            <path d="M38 11L64 40L84 70L97 100" stroke="#7a5cf0" strokeWidth="1.2" opacity="0.75" />
            <path d="M38 11L48 40L55 70L58 100" stroke="#2aa7dc" strokeWidth="1.2" opacity="0.85" />
          </svg>
          <ol>
            {LAYERS.map(([name, list]) => (
              <li key={name}>
                <h3>{name}</h3>
                <p>{list.join(', ')}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
