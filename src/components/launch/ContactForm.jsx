'use client';

import { useEffect, useRef, useState } from 'react';
import { profile } from '@/lib/data';
import { emailProblem } from '@/lib/email';
import { celebrate } from './celebrate';

const clockFormat = new Intl.DateTimeFormat('en-IN', { timeZone: profile.timezone, hour: 'numeric', minute: '2-digit' });
const sfx = (name) => window.dispatchEvent(new CustomEvent('sfx', { detail: name }));

/** The contact form, the copy-email button, the links and the local time. */
export default function ContactForm({ children }) {
  const [state, setState] = useState({ kind: 'idle', text: '' });
  const [bad, setBad] = useState('');
  const [time, setTime] = useState('');
  const [copied, setCopied] = useState(0);
  const form = useRef(null);
  const sendBtn = useRef(null);

  useEffect(() => {
    const tick = () => setTime(clockFormat.format(new Date()));
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, []);

  const copy = async (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    try {
      await navigator.clipboard.writeText(profile.email);
    } catch {
      /* the address is on screen either way */
    }
    setCopied((c) => c + 1);
    celebrate(r.left + r.width / 2, r.top);
  };

  const send = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const wrong = emailProblem(data.email);
    setBad(wrong);
    if (wrong) {
      setState({ kind: 'idle', text: '' });
      form.current.elements.email.focus();
      sfx('down');
      return;
    }
    setState({ kind: 'busy', text: 'Sending…' });
    try {
      const res = await fetch('/api/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, via: 'form' }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok && out.field === 'email') {
        setBad(out.error);
        setState({ kind: 'idle', text: '' });
        form.current?.elements.email.focus();
        sfx('down');
        return;
      }
      if (!res.ok) throw new Error(out.error || 'Could not send right now.');
      form.current?.reset();
      setState({ kind: 'ok', text: 'Sent. I’ll reply to the address you gave.' });
      sfx('up');
      window.dispatchEvent(new CustomEvent('planets:orbit'));
      const r = sendBtn.current?.getBoundingClientRect();
      if (r) celebrate(r.left + r.width / 2, r.top + r.height / 2, { big: true });
    } catch (err) {
      setState({ kind: 'error', text: `${err.message} You can also email ${profile.email}.` });
      sfx('down');
    }
  };

  const links = [
    { label: 'GitHub', url: profile.socials[0].url },
    { label: 'LinkedIn', url: profile.socials[1].url },
    { label: 'Résumé', url: profile.resume, id: 'resume' },
  ];

  return (
    <div className="ct-grid">
      <div className="ct-side">
        {children}
        <p className="ct-mail">
          <a href={`mailto:${profile.email}`}>{profile.email}</a>
          <button type="button" className="btn-o ct-copy" onClick={copy} data-magnetic data-sfx="snap">
            Copy email
          </button>
          <span key={copied} className={`ct-stamp${copied ? ' on' : ''}`} aria-live="polite">
            {copied ? 'Copied' : ''}
          </span>
        </p>
        <ul className="ct-links">
          {links.map((l) => (
            <li key={l.label}>
              <a id={l.id} href={l.url} target="_blank" rel="noopener noreferrer" data-magnetic>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <p className="ct-clock">{time ? `It’s ${time} in Bengaluru.` : '\u00a0'}</p>
      </div>
      <form className={`ct-form${state.kind === 'ok' ? ' sent' : ''}`} ref={form} onSubmit={send}>
        <input name="company" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ display: 'none' }} />
        <div className="field">
          <label htmlFor="f-email">Your email</label>
          <input id="f-email" name="email" type="email" required autoComplete="email" spellCheck="false" aria-invalid={bad ? true : undefined} aria-describedby="f-email-bad" onBlur={(e) => setBad(e.target.value.trim() ? emailProblem(e.target.value) : '')} onChange={() => bad && setBad('')} />
          <p className="ct-bad" id="f-email-bad" role="alert">
            {bad}
          </p>
        </div>
        <div className="field">
          <label htmlFor="f-subject">Subject</label>
          <input id="f-subject" name="subject" type="text" maxLength={150} autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="f-message">Message</label>
          <textarea id="f-message" name="message" required maxLength={5000} rows={4} />
        </div>
        <div className="ct-send">
          <button ref={sendBtn} className="btn-w" type="submit" disabled={state.kind === 'busy'} data-magnetic>
            <svg className="plane" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 11.5 21 3l-6.5 18-3.2-7.3z M11.3 13.7 21 3" />
            </svg>
            Send
          </button>
          <p className={`ct-status ${state.kind}`} role="status">
            {state.text}
          </p>
        </div>
      </form>
    </div>
  );
}
