import { profile } from '@/lib/data';

/**
 * The first shot: him, the light bent round him, and his name across the foot of the frame.
 * Scrolling is the way in; the sections, the résumé and the sound switch are in the bar.
 */
export default function Opening() {
  const [first, last] = profile.name.split(' ');
  return (
    <section className="open" id="top" aria-labelledby="open-h">
      <img className="op-veil" src="/launch/story/veil.webp" alt="" width="1600" height="1600" fetchPriority="high" />
      <img
        className="op-me"
        src="/launch/story/me.webp"
        srcSet="/launch/story/me-640.webp 640w, /launch/story/me.webp 900w"
        sizes="(max-width: 899px) 120vw, 46vw"
        alt="Anshveer Singh, looking up and to the side"
        width="900"
        height="975"
        fetchPriority="high"
        decoding="async"
      />
      <div className="op-copy">
        <p className="op-hi">It’s me,</p>
        <h1 id="open-h" className="op-name">
          <span>{first}</span> <span>{last}</span>
        </h1>
        <div className="op-foot">
          <p className="op-sub">Software engineer in AI and <span>full-stack</span>, based in Bengaluru.</p>
        </div>
      </div>
    </section>
  );
}
