'use client';

import { useEffect, useRef, useState } from 'react';
import { profile } from '@/lib/data';
import { glideTo } from '@/lib/scroll';
import BarGlass from './BarGlass';
import { SCENES } from './scenes';

const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];

/**
 * The top bar and the section list,
 * quick links between sections, the soundtrack and the interface sounds.
 */
export default function Chrome() {
  const [note, setNote] = useState('');
  const nav = useRef(null);

  useEffect(() => {
    const html = document.documentElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let mod = null;
    let loading = null;
    let live = false;
    let busy = false;
    let scene = 0;
    let meterRaf = 0;
    let noteT = 0;
    const timers = new Set();
    const later = (fn, ms) => {
      const id = setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };

    const say = (text) => {
      setNote(text);
      clearTimeout(noteT);
      noteT = setTimeout(() => setNote(''), 2800);
    };
    const load = () => (loading ??= import('@/lib/sound').then((m) => (mod = m)));
    const play = (name) => {
      if (live) mod?.sfx(name);
    };

    // The equalisers follow the music, and every sound switch says whether it is on.
    const eqs = [...document.querySelectorAll('.eq')];
    const mark = (v) => document.querySelectorAll('[data-action="sound"]').forEach((b) => b.setAttribute('aria-pressed', String(v)));
    const meter = () => {
      const b = mod?.bands() ?? [0, 0, 0, 0];
      for (const bars of eqs) for (let i = 0; i < 4; i++) bars.children[i].style.setProperty('--l', b[i].toFixed(2));
      meterRaf = requestAnimationFrame(meter);
    };
    const meterOff = () => {
      cancelAnimationFrame(meterRaf);
      for (const bars of eqs) for (const i of bars.children) i.style.setProperty('--l', '0');
    };
    const onBeat = (d) => {
      html.dataset.beat = d.i % 2 ? 'a' : 'b';
      window.dispatchEvent(new CustomEvent('beat', { detail: d }));
    };

    // Off until the visitor turns it on.
    const setSound = async (want) => {
      if (busy || want === live) return;
      busy = true;
      try {
        if (want) {
          const m = await load();
          m.setLevel(SCENES[scene]?.level ?? 2);
          await m.start(onBeat);
          live = true;
          html.dataset.sound = 'on';
          m.sfx('start');
          cancelAnimationFrame(meterRaf);
          meterRaf = requestAnimationFrame(meter);
        } else {
          mod?.stop();
          live = false;
          delete html.dataset.sound;
          meterOff();
        }
        mark(live);
      } catch {
        say('Sound is not available in this browser.');
      } finally {
        busy = false;
      }
    };

    const onClick = (e) => {
      const s = e.target.closest('[data-action="sound"]');
      if (s) {
        setSound(!live);
        return;
      }
      if (e.target.closest('#scenes a')) document.getElementById('scenes')?.hidePopover?.();
      // Links to a section get there in about half a second, with the address and the focus to match.
      const link = e.target.closest('.lx a[href^="#"]:not([data-action], .skip-link)');
      if (link && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        e.preventDefault();
        if (location.hash !== link.hash) history.pushState(null, '', link.hash);
        glideTo(link.hash.slice(1));
      }
      const el = e.target.closest('a,button,[data-sfx]');
      if (el) play(el.dataset.sfx || 'click');
    };
    const onOver = (e) => {
      const el = e.target.closest('a,button');
      if (!el || el.contains(e.relatedTarget)) return;
      if (el.matches('[data-action="sound"]')) load();
      play('tick');
    };
    const onFocus = (e) => {
      if (e.target.closest?.('[data-action="sound"]')) load();
    };
    const onSfx = (e) => play(e.detail);
    document.addEventListener('click', onClick);
    document.addEventListener('pointerover', onOver);
    document.addEventListener('focusin', onFocus);
    window.addEventListener('sfx', onSfx);

    // A whoosh and a change of energy each time a new section reaches the middle of the screen.
    const links = nav.current ? [...nav.current.querySelectorAll('a')] : [];
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          const i = Number(en.target.dataset.scene);
          if (i === scene) continue;
          scene = i;
          const sc = SCENES[i];
          html.dataset.scene = String(i);
          for (const a of links) a.toggleAttribute('data-on', a.hash === `#${sc.id}`);
          mod?.setLevel(sc.level);
          play('whoosh');
        }
      },
      { rootMargin: '-49% 0px -49% 0px' }
    );
    document.querySelectorAll('[data-scene]').forEach((s) => io.observe(s));

    const onVis = () => mod?.pause(document.hidden);
    document.addEventListener('visibilitychange', onVis);

    // Up, up, down, down, left, right, left, right, B, A.
    let k = 0;
    const onKey = (e) => {
      if (typeof e.key !== 'string') return;
      const key = e.key.toLowerCase();
      k = key === KONAMI[k] ? k + 1 : key === KONAMI[0] ? 1 : 0;
      if (k < KONAMI.length) return;
      k = 0;
      html.classList.add('party');
      play('up');
      say('Party mode, for ten seconds.');
      later(() => html.classList.remove('party'), 10000);
    };
    window.addEventListener('keydown', onKey);

    console.log(
      '%cAnshveer Singh%c\nThe music on this page is synthesised in your browser, with no audio files.\nTry the Konami code.',
      'font: 700 15px system-ui',
      'font: 12px system-ui'
    );

    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('focusin', onFocus);
      window.removeEventListener('sfx', onSfx);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVis);
      io.disconnect();
      cancelAnimationFrame(meterRaf);
      clearTimeout(noteT);
      for (const id of timers) clearTimeout(id);
    };
  }, []);

  return (
    <>
      <header className="bar">
        <BarGlass />
        <a className="who" href="#top">
          Portfolio 3.0
        </a>
        <nav className="bar-nav" aria-label="Sections" ref={nav}>
          {SCENES.slice(1).map((s) => (
            <a key={s.id} href={`#${s.id}`}>
              {s.title}
            </a>
          ))}
        </nav>
        <div className="bar-r">
          <a className="tb cv" href={profile.resume} target="_blank" rel="noopener noreferrer">
            Résumé
          </a>
          <button type="button" className="tb menu" popoverTarget="scenes">
            Menu
          </button>
          <button type="button" className="snd" data-action="sound" aria-pressed="false">
            <span className="eq" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <span className="snd-t">
              Sound<span aria-hidden="true" className="s-off"> off</span><span aria-hidden="true" className="s-on"> on</span>
            </span>
          </button>
        </div>
      </header>

      <nav id="scenes" className="scenes" popover="auto" aria-label="All sections">
        <ol>
          {SCENES.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`}>
                <span className="st">{s.title}</span>
              </a>
            </li>
          ))}
        </ol>
        <p className="scenes-f">
          <a href={profile.resume} target="_blank" rel="noopener noreferrer">
            Résumé
          </a>
          <a href={profile.socials[0].url} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <a href={profile.socials[1].url} target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
          <a href="/flythrough">3D edition</a>
          <button
            type="button"
            popoverTarget="scenes"
            popoverTargetAction="hide"
            onClick={() => window.dispatchEvent(new CustomEvent('ai:ask'))}
          >
            Ask my AI
          </button>
        </p>
        <button type="button" className="scenes-x" popoverTarget="scenes" popoverTargetAction="hide">
          Close
        </button>
      </nav>

      <p className="note" role="status" aria-live="polite">
        {note}
      </p>
    </>
  );
}
