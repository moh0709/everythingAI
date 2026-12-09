// OMNIWARE scene transitions. Every helper:
//   1. sets its own initial state immediately (gsap.set), and
//   2. adds `.to()` tweens to the film timeline at unit `at`.
// So the order is always: create film -> call helpers -> film.start().
import { $, $$, splitLines } from './dom.js';

const { gsap } = window;

/** Next full-screen page slides up over/with the current one (plain page-scroll feel). */
export function slideUp(film, { out, into, at, dur = 0.9, push = 1, ease = 'none' }) {
  gsap.set(into, { yPercent: 100 });
  film.layer(into, at);
  film.tl.to(into, { yPercent: 0, duration: dur, ease }, at);
  if (out) {
    if (push) film.tl.to(out, { yPercent: -100 * push, duration: dur, ease }, at);
    film.tl.set(out, { visibility: 'hidden' }, at + dur + 0.02);
  }
}

/** Next page slides in sideways; the old one drifts by `push` (parallax). */
export function slideIn(film, { into, out, at, dur = 0.85, from = 'right', push = 0.25, ease = 'power1.inOut' }) {
  const s = from === 'right' ? 1 : -1;
  gsap.set(into, { xPercent: 100 * s });
  film.layer(into, at);
  film.tl.to(into, { xPercent: 0, duration: dur, ease }, at);
  if (out) {
    film.tl.to(out, { xPercent: -100 * push * s, duration: dur, ease }, at);
    film.tl.set(out, { visibility: 'hidden' }, at + dur + 0.02);
  }
}

/** Polygon clip helper: a slanted band that wipes across. */
const poly = (a, b, slant) => `polygon(${a}% 0%, ${b}% 0%, ${b - slant}% 100%, ${a - slant}% 100%)`;

/**
 * Slanted colour/photo band wiping across `el` (left to right). Returns the
 * unit at which the band fully covers the screen, so you can swap layers under it.
 */
export function wipe(film, el, { at, dur = 0.6, slant = 15, ease = 'power2.inOut', then = null }) {
  gsap.set(el, { clipPath: poly(0, 0, slant) });
  film.layer(el, at);
  film.tl.to(el, { clipPath: poly(0, 100 + slant + 10, slant), duration: dur, ease }, at);
  if (then) film.tl.to(el, { clipPath: poly(then[0], then[1], slant), duration: then[2] ?? 0.7, ease }, at + dur + (then[3] ?? 0.2));
  return at + dur;
}

/** Reveal by un-clipping from one side: from = 'bottom' | 'top' | 'left' | 'right'. */
export function clipReveal(film, el, { at, dur = 0.7, from = 'bottom', ease = 'power2.inOut' }) {
  const start = { bottom: 'inset(100% 0% 0% 0%)', top: 'inset(0% 0% 100% 0%)', left: 'inset(0% 100% 0% 0%)', right: 'inset(0% 0% 0% 100%)' }[from];
  gsap.set(el, { clipPath: start });
  film.tl.to(el, { clipPath: 'inset(0% 0% 0% 0%)', duration: dur, ease }, at);
}

/**
 * Cross-fade a stack of frames (first one visible). `times` = unit at which each
 * following frame starts fading in; `fade` = fade length.
 */
export function crossfade(film, frames, { times, fade = 0.6 }) {
  const els = $$(frames);
  els.forEach((el, i) => gsap.set(el, { opacity: i === 0 ? 1 : 0 }));
  times.forEach((t, i) => { if (els[i + 1]) film.tl.to(els[i + 1], { opacity: 1, duration: fade }, t); });
}

/** Headline lines rise out of a mask. Splits on <br> once. */
export function revealLines(film, target, { at, dur = 0.55, stagger = 0.09, ease = 'power3.out' }) {
  const lines = splitLines(target);
  gsap.set(lines, { yPercent: 105 });
  film.tl.to(lines, { yPercent: 0, duration: dur, stagger, ease }, at);
  return lines;
}

/** Lines leave upwards (use for exits). */
export function hideLines(film, target, { at, dur = 0.4, stagger = 0.05, ease = 'power2.in' }) {
  film.tl.to(splitLines(target), { yPercent: -105, duration: dur, stagger, ease }, at);
}

/** Fade + rise in. */
export function fadeUp(film, target, { at, dur = 0.45, y = 24, stagger = 0.08, ease = 'power2.out' }) {
  gsap.set(target, { opacity: 0, y });
  film.tl.to(target, { opacity: 1, y: 0, duration: dur, stagger, ease }, at);
}

/** Fade out (and optionally drift). */
export function fadeOut(film, target, { at, dur = 0.35, y = -16, ease = 'power1.in' }) {
  film.tl.to(target, { opacity: 0, y, duration: dur, ease }, at);
}

/** Prepare SVG paths/lines for stroke drawing. */
export function prepDraw(target) {
  const paths = $$(target);
  paths.forEach((p) => {
    const len = Math.ceil(p.getTotalLength ? p.getTotalLength() : 1000) + 1;
    p.style.strokeDasharray = `${len}`;
    p.style.strokeDashoffset = `${len}`;
  });
  return paths;
}

/** Draw SVG strokes in. */
export function draw(film, target, { at, dur = 0.8, stagger = 0.06, ease = 'none' }) {
  const paths = prepDraw(target);
  film.tl.to(paths, { strokeDashoffset: 0, duration: dur, stagger, ease }, at);
  return paths;
}

/** Scale/zoom an element (photos, frames). */
export function zoom(film, target, { at, dur = 1, from = 1.25, to = 1, origin = '50% 50%', ease = 'power2.out' }) {
  gsap.set(target, { scale: from, transformOrigin: origin });
  film.tl.to(target, { scale: to, duration: dur, ease }, at);
}

/** Horizontal track: moves `track` left so its full scrollWidth passes the viewport. */
export function track(film, el, { at, dur, ease = 'none', pad = 0 }) {
  const t = $(el);
  gsap.set(t, { x: 0 });
  film.tl.to(t, { x: () => -(t.scrollWidth - window.innerWidth + pad), duration: dur, ease }, at);
}

/** Typewriter: reveals the text of `el` character by character. */
export function typewriter(film, el, { at, dur = 1 }) {
  const node = $(el);
  const full = node.textContent;
  const st = { n: 0 };
  node.textContent = '';
  film.tl.to(st, {
    n: full.length, duration: dur, ease: 'none',
    onUpdate: () => { node.textContent = full.slice(0, Math.round(st.n)); },
  }, at);
}

/** Toggle a class on `el` while the film is inside [from, to). */
export function classWindow(film, el, cls, from, to = Infinity) {
  const node = $(el);
  let on = null;
  film.onUpdate((t) => {
    const v = t >= from && t < to;
    if (v !== on) { node.classList.toggle(cls, v); on = v; }
  });
}
