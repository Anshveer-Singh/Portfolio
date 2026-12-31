// Moves to a place on the site: scrolls when it is on this page, otherwise loads the page that holds it.
export function go(href) {
  const url = new URL(href, location.href);
  if (url.pathname !== location.pathname) {
    location.href = url.href;
    return;
  }
  scrollToId(url.hash.slice(1) || 'top');
}

export function scrollToId(id) {
  const target = id === 'top' ? 0 : document.getElementById(id);
  if (target === null) return;
  if (window.__lenis) {
    window.__lenis.scrollTo(target, { duration: 1.6 });
    return;
  }
  glideTo(id);
}

const GLIDE = 520;

/**
 * Brings a section to the top in about half a second however far away it is: a distant one is jumped most of
 * the way to first. The visitor's own scrolling takes over at any time. The heading gets the focus.
 */
export function glideTo(id, { focus = true } = {}) {
  const el = id === 'top' ? document.documentElement : document.getElementById(id);
  if (!el) return;
  const root = document.documentElement;
  window.dispatchEvent(new CustomEvent('page:jump'));
  const pad = id === 'top' ? 0 : parseFloat(getComputedStyle(root).scrollPaddingTop) + parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  // Read again on every frame, because blocks above may settle to their real height on the way.
  const goal = () => (id === 'top' ? 0 : Math.max(0, Math.min(el.getBoundingClientRect().top + scrollY - pad, root.scrollHeight - innerHeight)));
  const jump = (y) => window.scrollTo({ top: y, behavior: 'instant' });
  const land = () => {
    jump(goal());
    if (focus) (id === 'top' ? document.getElementById('main') : el.querySelector('[tabindex="-1"]') ?? document.getElementById(`${id}-h`))?.focus({ preventScroll: true });
  };
  if (prefersReducedMotion()) {
    land();
    return;
  }
  const far = goal() - scrollY;
  const near = innerHeight * 0.9;
  if (Math.abs(far) > near) jump(goal() - Math.sign(far) * near);
  const from = scrollY - goal();
  const t0 = performance.now();
  let stop = false;
  const halt = () => (stop = true);
  const evs = ['wheel', 'touchstart', 'keydown'];
  for (const n of evs) window.addEventListener(n, halt, { passive: true, once: true });
  const step = (now) => {
    const k = Math.min(1, Math.max(0, (now - t0) / GLIDE));
    if (!stop && k < 1) {
      jump(goal() + from * (1 - k) ** 4);
      requestAnimationFrame(step);
      return;
    }
    for (const n of evs) window.removeEventListener(n, halt);
    if (!stop) land();
  };
  requestAnimationFrame(step);
}

export function lockScroll(locked) {
  if (window.__lenis) locked ? window.__lenis.stop() : window.__lenis.start();
  document.documentElement.style.overflow = locked ? 'hidden' : '';
}

export function emit(name, detail) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function revealResume() {
  const el = document.getElementById('resume');
  if (!el) {
    location.href = '/#resume';
    return;
  }
  const flash = () => {
    el.classList.remove('is-flash');
    void el.offsetWidth;
    el.classList.add('is-flash');
    el.focus({ preventScroll: true });
    setTimeout(() => el.classList.remove('is-flash'), 2600);
  };
  const offset = -(innerHeight / 2 - el.offsetHeight / 2);
  if (window.__lenis) {
    window.__lenis.scrollTo(el, { offset, duration: 1.8, force: true, onComplete: flash });
    return;
  }
  el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
  setTimeout(flash, prefersReducedMotion() ? 0 : 900);
}
