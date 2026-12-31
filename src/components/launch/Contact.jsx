import ContactForm from './ContactForm';
import Planets from './Planets';
import { profile } from '@/lib/data';

/** How to reach him, and a form, as the light comes up. */
export default function Contact() {
  return (
    <section className="sec ct" id="contact" data-scene="6" aria-labelledby="ct-h">
      <Planets />
      <ContactForm>
        <h2 id="ct-h" tabIndex={-1}>
          Write to me.
        </h2>
        <p className="ct-sub">About a role, a project, or a question about something here.</p>
      </ContactForm>
      <footer className="end">
        <p>
          © {new Date().getFullYear()} {profile.name}
        </p>
        <a className="lk" href="/flythrough">
          3D edition
        </a>
      </footer>
    </section>
  );
}
