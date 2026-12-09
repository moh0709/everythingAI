// The scroll film: one fixed stage, full-screen scene layers, and ONE master
// GSAP timeline measured in "units" that ScrollTrigger scrubs with the scroll.
// Lenis smooths the wheel. Everything else (3D state, counters, themes) hangs
// off this timeline, so scrolling backwards always reverses perfectly.
//
//   const film = createFilm({ length: 37, labels: { top: 0, work: 11 } });
//   film.layer('#heavy', 23.5, 26.9);          // visibility window
//   film.tl.to('#panel', { yPercent: 0 }, 1);  // any tween, positioned in units
//   film.start();                              // build the ScrollTrigger LAST
//
// Build the timeline after intro animations have finished: GSAP records a
// tween's start values the first time it renders.
import { $, $$, onResize, reducedMotion } from './dom.js';

const { gsap, ScrollTrigger, Lenis } = window;

export function createFilm(opts = {}) {
  const {
    length,                    // timeline length in units (required)
    unit = 0.9,                // viewport heights of scrolling per unit
    scroller = '#scroller',    // tall spacer element that provides the scroll distance
    labels = {},               // { name: unit } for nav links (data-go="name") and film.go()
    themes = null,             // [[fromUnit, 'light'], [9.6, 'dark'], ...] -> header[data-theme]
    header = '#hdr',
    nav = null,                // [[from, to, 'name'], ...] -> [data-go="name"].is-on (first match wins)
    navSelector = '[data-go]',
    lenis: lenisOpts = {},
  } = opts;
  if (!length) throw new Error('createFilm: `length` (in units) is required');

  gsap.registerPlugin(ScrollTrigger);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  const lenis = new Lenis({
    lerp: reducedMotion() ? 1 : 0.085, smoothWheel: true, wheelMultiplier: 0.9, ...lenisOpts,
  });
  lenis.stop();
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  const tl = gsap.timeline({ defaults: { ease: 'none', duration: 1 }, paused: true });
  Object.entries(labels).forEach(([k, v]) => tl.addLabel(k, v));

  const updaters = [];
  const resizers = [];
  const hdr = header ? $(header) : null;
  const navLinks = nav ? $$(navSelector).filter((a) => a.closest(header || 'body')) : [];
  let st = null, t = 0, lastTheme = '', lastNav = null;
  let frozen = null; // a fixed clock for deterministic screenshots
  let startedAt = 0;

  function themeAt(time) {
    let name = themes[0][1];
    for (const [from, n] of themes) if (time >= from) name = n;
    return name;
  }
  function navAt(time) {
    for (const [a, b, name] of nav) if (time >= a && time < b) return name;
    return '';
  }
  function update() {
    t = tl.time();
    if (themes && hdr) {
      const th = themeAt(t);
      if (th !== lastTheme) { hdr.dataset.theme = th; lastTheme = th; }
    }
    if (nav) {
      const n = navAt(t);
      if (n !== lastNav) { navLinks.forEach((a) => a.classList.toggle('is-on', a.dataset.go === n)); lastNav = n; }
    }
    for (const fn of updaters) fn(t);
  }

  const toUnit = (target) => (typeof target === 'number' ? target : labels[target] ?? 0);

  const film = {
    tl, lenis, labels, length,
    /** current timeline position in units */
    get t() { return t; },
    get st() { return st; },
    get ready() { return !!st; },
    /** clock in seconds for idle motion (swinging, bobbing); frozen in screenshot mode */
    now: () => (frozen ?? performance.now() / 1000),
    freeze(sec = 1) { frozen = sec; },
    onUpdate(fn) { updaters.push(fn); return film; },
    onResize(fn) { resizers.push(fn); return film; },
    between: (a, b) => t >= a && t < b,
    /** show `target` from unit `from` and hide it again at `to` (omit `to` to keep it) */
    layer(target, from, to) {
      tl.set(target, { visibility: 'visible' }, from);
      if (to != null) tl.set(target, { visibility: 'hidden' }, to);
      return film;
    },
    /** scroll position (px) of a label or unit */
    scrollFor(target) {
      if (!st) return 0;
      return st.start + (toUnit(target) / tl.duration()) * (st.end - st.start);
    },
    /** smooth-scroll to a label or unit; duration scales with distance */
    go(target, { duration } = {}) {
      if (!st) return;
      // ScrollTrigger's first refresh (right after start) would cancel the animation
      const age = performance.now() - startedAt;
      if (age < 450) { setTimeout(() => film.go(target, { duration }), 450 - age); return; }
      const y = film.scrollFor(target);
      const dist = Math.abs(y - window.scrollY) / window.innerHeight;
      lenis.scrollTo(y, {
        duration: duration ?? Math.min(4, Math.max(1.2, 0.9 + dist * 0.09)),
        easing: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
      });
    },
    /** jump instantly (used by tests and ?t= in the URL) */
    jump(target) {
      if (!st) return;
      lenis.scrollTo(film.scrollFor(target), { immediate: true, force: true });
      ScrollTrigger.update();
      update();
    },
    /** create the ScrollTrigger, bind nav links and start scrolling. Call once, last. */
    start() {
      tl.to({}, { duration: 0.001 }, length); // pad the timeline to its full length
      const el = $(scroller);
      const setHeight = () => { el.style.height = `${length * unit * window.innerHeight + window.innerHeight}px`; };
      setHeight();
      st = ScrollTrigger.create({
        trigger: el, start: 'top top', end: 'bottom bottom',
        animation: tl, scrub: true, invalidateOnRefresh: true, onRefreshInit: setHeight,
      });
      tl.eventCallback('onUpdate', update);
      update();
      $$(navSelector).forEach((a) => a.addEventListener('click', (e) => {
        const go = a.dataset.go;
        if (!(go in labels)) return;
        e.preventDefault();
        film.go(go);
      }));
      onResize(() => { resizers.forEach((fn) => fn()); ScrollTrigger.refresh(); });
      lenis.start();
      startedAt = performance.now();
      const q = new URLSearchParams(location.search);
      if (q.has('t')) film.jump(Number.isNaN(+q.get('t')) ? q.get('t') : +q.get('t'));
      return film;
    },
  };
  window.__film = film; // debug + screenshot handle
  return film;
}
