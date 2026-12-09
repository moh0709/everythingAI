// Small DOM and maths helpers shared by the engine and by sites.
export const $ = (s, r = document) => (typeof s === 'string' ? r.querySelector(s) : s);
export const $$ = (s, r = document) => (typeof s === 'string' ? [...r.querySelectorAll(s)] : Array.isArray(s) ? s : [s]);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const pad = (n, l = 2) => String(n).padStart(l, '0');
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Debounced resize listener. Returns an unsubscribe function. */
export function onResize(fn, wait = 150) {
  let id;
  const h = () => { clearTimeout(id); id = setTimeout(fn, wait); };
  window.addEventListener('resize', h);
  return () => window.removeEventListener('resize', h);
}

/**
 * Split a heading into masked lines for "rise from below" reveals.
 * Lines are taken from <br> breaks (keeps inline markup such as <span class="o">).
 * Result: <span class="ln"><span class="lni">line</span></span> per line; returns the .lni spans.
 */
export function splitLines(target) {
  const out = [];
  $$(target).forEach((el) => {
    if (el.dataset.split) { out.push(...el.querySelectorAll('.lni')); return; }
    const parts = el.classList.contains('ln') ? [el.innerHTML] : el.innerHTML.split(/<br\s*\/?>/i);
    if (el.classList.contains('ln')) {
      el.innerHTML = `<span class="lni">${parts[0]}</span>`;
    } else {
      el.innerHTML = parts.map((l) => `<span class="ln"><span class="lni">${l}</span></span>`).join('');
    }
    el.dataset.split = '1';
    out.push(...el.querySelectorAll('.lni'));
  });
  return out;
}

/** Wait for every image in `srcs` to load and decode; calls onEach after each. */
export function loadImages(srcs, onEach = () => {}) {
  return srcs.map((src) => new Promise((res) => {
    const im = new Image();
    im.onload = im.onerror = () => (im.decode ? im.decode().catch(() => {}).then(res) : res());
    im.src = src;
  }).then(onEach));
}
