'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { WORK } from '@/lib/work';

// Heavy pieces load only when someone reaches for them.
const loadAI = () => import('@/components/site/AskAI');
const loadPalette = () => import('@/components/site/CommandPalette');
const loadPV = () => import('./ProjectView');

const ids = new Set(WORK.map((p) => p.id));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const onScreen = (el) => {
  if (!el?.isConnected) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
};
const urlFor = (id) => {
  const u = new URL(location.href);
  u.searchParams.delete('case');
  if (id) u.searchParams.set('p', id);
  else u.searchParams.delete('p');
  return `${u.pathname}${u.search}${u.hash}`;
};

/**
 * The project pages, the AI chat and the command palette. None of them is downloaded until it is wanted.
 * A project's picture grows into its page with a shared-element view transition.
 */
export default function LazyOverlays() {
  const [AI, setAI] = useState(null);
  const [Palette, setPalette] = useState(null);
  const [PV, setPV] = useState(null);
  const [open, setOpen] = useState(null);
  const openRef = useRef(null);
  const pending = useRef({ ai: null, palette: false });
  const source = useRef(null);
  const back = useRef(null);
  const pushed = useRef(false);

  const wantAI = useCallback(async (question) => {
    pending.current.ai = { q: question ?? null };
    const m = await loadAI();
    setAI(() => m.default);
  }, []);
  const wantPalette = useCallback(async () => {
    pending.current.palette = true;
    const m = await loadPalette();
    setPalette(() => m.default);
  }, []);

  // Once a piece has mounted, hand it the request that loaded it.
  useEffect(() => {
    if (!AI || !pending.current.ai) return;
    const { q } = pending.current.ai;
    pending.current.ai = null;
    window.dispatchEvent(new CustomEvent('ai:ask', { detail: q ?? undefined }));
  }, [AI]);
  useEffect(() => {
    if (!Palette || !pending.current.palette) return;
    pending.current.palette = false;
    window.dispatchEvent(new CustomEvent('palette:open'));
  }, [Palette]);

  const show = useCallback(async (id, trigger, { push = true } = {}) => {
    if (!ids.has(id)) return;
    const m = await loadPV();
    if (!PV) flushSync(() => setPV(() => m.default));
    if (openRef.current === id) return;
    const wasOpen = Boolean(openRef.current);
    back.current = wasOpen ? back.current : trigger ?? document.activeElement;
    const media = trigger?.closest('[data-vt]') ?? trigger?.closest('.card, .xv-card')?.querySelector('[data-vt]');
    source.current = media ?? null;
    if (push) {
      history.pushState({ p: id }, '', urlFor(id));
      pushed.current = true;
    }
    const apply = () => {
      openRef.current = id;
      flushSync(() => setOpen(id));
    };
    if (!wasOpen && document.startViewTransition && !reduced() && onScreen(media)) {
      media.style.viewTransitionName = 'pm';
      document.documentElement.classList.add('vt-run');
      const vt = document.startViewTransition(() => {
        media.style.viewTransitionName = '';
        apply();
      });
      vt.finished.finally(() => document.documentElement.classList.remove('vt-run'));
    } else apply();
  }, [PV]);

  const hide = useCallback(() => {
    const id = openRef.current;
    if (!id) return;
    // Morph back into the picture it came from, or any picture of this project that is on screen.
    let media = source.current;
    if (!media || media.dataset.vt !== id || !onScreen(media)) media = [...document.querySelectorAll(`[data-vt="${id}"]`)].find(onScreen) ?? null;
    const apply = () => {
      openRef.current = null;
      flushSync(() => setOpen(null));
    };
    const done = () => {
      const b = back.current;
      back.current = null;
      if (b?.isConnected) b.focus({ preventScroll: true });
    };
    if (document.startViewTransition && !reduced() && media) {
      document.documentElement.classList.add('vt-run');
      const vt = document.startViewTransition(() => {
        apply();
        media.style.viewTransitionName = 'pm';
      });
      vt.finished.finally(() => {
        media.style.viewTransitionName = '';
        document.documentElement.classList.remove('vt-run');
        done();
      });
    } else {
      apply();
      done();
    }
  }, []);

  // Closing goes back in history when opening added an entry, so the back button and the close button agree.
  const close = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      history.back();
    } else {
      history.replaceState(history.state, '', urlFor(null));
      hide();
    }
  }, [hide]);

  const next = useCallback((id) => {
    history.replaceState({ p: id }, '', urlFor(id));
    source.current = null;
    openRef.current = id;
    setOpen(id);
  }, []);

  useEffect(() => {
    const onClickOpen = (e) => {
      const t = e.target.closest('[data-open]');
      if (!t || !ids.has(t.dataset.open) || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      show(t.dataset.open, t);
    };
    const warm = (e) => {
      if (ids.has(e.target.closest?.('[data-open]')?.dataset.open)) loadPV();
    };
    const onCase = (e) => show(e.detail, null);
    const onPop = () => {
      const id = new URL(location.href).searchParams.get('p');
      pushed.current = false;
      if (id && ids.has(id)) show(id, null, { push: false });
      else hide();
    };
    const onKey = (e) => {
      if (typeof e.key !== 'string' || Palette || document.querySelector('.gate')) return;
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? '');
      if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        wantPalette();
      }
    };
    const onPalette = () => !Palette && wantPalette();
    const onAsk = (e) => !AI && wantAI(e.detail);
    document.addEventListener('click', onClickOpen);
    document.addEventListener('pointerover', warm, { passive: true });
    document.addEventListener('focusin', warm);
    window.addEventListener('case:open', onCase);
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    window.addEventListener('palette:open', onPalette);
    window.addEventListener('ai:ask', onAsk);
    return () => {
      document.removeEventListener('click', onClickOpen);
      document.removeEventListener('pointerover', warm);
      document.removeEventListener('focusin', warm);
      window.removeEventListener('case:open', onCase);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('palette:open', onPalette);
      window.removeEventListener('ai:ask', onAsk);
    };
  }, [AI, Palette, show, hide, wantAI, wantPalette]);

  // A link straight to a project opens it.
  useEffect(() => {
    const q = new URL(location.href).searchParams;
    const id = q.get('p') ?? q.get('case');
    if (id && ids.has(id)) {
      history.replaceState(history.state, '', urlFor(id));
      show(id, null, { push: false });
    }
    // Only on the first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // While a project is open, the page under it is inert and does not scroll.
  useEffect(() => {
    if (!open) return undefined;
    const lx = document.querySelector('.lx');
    const html = document.documentElement;
    if (lx) lx.inert = true;
    html.classList.add('pv-open');
    return () => {
      if (lx) lx.inert = false;
      html.classList.remove('pv-open');
    };
  }, [open]);

  return (
    <>
      {AI ? (
        <AI />
      ) : (
        <button type="button" className="ai__launcher" data-open="false" aria-expanded="false" aria-label="Ask my AI" onClick={() => wantAI()} onPointerEnter={loadAI} onFocus={loadAI}>
          <span className="ai__orb" aria-hidden="true" />
          <span className="ai__launcher-text">Ask my AI</span>
        </button>
      )}
      {Palette && <Palette />}
      {PV && open && createPortal(<PV id={open} onClose={close} onNext={next} />, document.body)}
    </>
  );
}
