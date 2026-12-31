import './launch.css';
import './story.css';
import './chapters.css';
import './chat.css';
import About from '@/components/launch/About';
import Chrome from '@/components/launch/Chrome';
import Contact from '@/components/launch/Contact';
import Cursor from '@/components/launch/Cursor';
import Defs from '@/components/launch/Defs';
import Education from '@/components/launch/Education';
import Experience from '@/components/launch/Experience';
import Flow from '@/components/launch/Flow';
import Intro from '@/components/launch/Intro';
import LazyOverlays from '@/components/launch/LazyOverlays';
import Opening from '@/components/launch/Opening';
import Skills from '@/components/launch/Skills';
import Work from '@/components/launch/Work';
import ViewToggle from '@/components/ViewToggle';
import { profile, projects, skills } from '@/lib/data';
import { SITE_URL } from '@/lib/site';

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: profile.name,
  jobTitle: profile.role,
  email: `mailto:${profile.email}`,
  address: { '@type': 'PostalAddress', addressLocality: 'Bengaluru', addressCountry: 'IN' },
  alumniOf: { '@type': 'CollegeOrUniversity', name: 'Vellore Institute of Technology', address: 'Vellore, Tamil Nadu, India' },
  url: SITE_URL,
  image: `${SITE_URL}/profile4.jpg`,
  sameAs: profile.socials.map((s) => s.url),
  knowsAbout: Object.values(skills).flat().slice(0, 30),
  hasOccupation: { '@type': 'Occupation', name: 'Software Engineer' },
  workExample: projects.filter((p) => p.url).map((p) => ({ '@type': 'CreativeWork', name: p.title, description: p.summary, url: p.url })),
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="lx">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Chrome />
        <Defs />
        <main id="main" tabIndex={-1}>
          <Flow />
          <Intro>
            <Opening />
            <About />
          </Intro>
          <Experience />
          <Work />
          <Education />
          <Skills />
          <Contact />
        </main>
        <LazyOverlays />
        <ViewToggle current="editorial" />
      </div>
      <Cursor />
    </>
  );
}
