// OMNIWARE counters. Mark up numbers in HTML and tween them on the film:
//
//   <b data-count="projects" data-format="pad3">000</b>
//   const nums = createNumbers(film, { projects: 308, m2: { to: 1.4, format: '1dp' } });
//   nums.to(['projects', 'm2'], { at: 29.6, dur: 0.9 });
//
// Values live in one proxy object; the DOM is written once per film update.
import { $$, pad } from './dom.js';

const { gsap } = window;

export const FORMATS = {
  int: (v) => String(Math.round(v)),
  pad2: (v) => pad(Math.round(v), 2),
  pad3: (v) => pad(Math.round(v), 3),
  '1dp': (v, loc) => v.toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  '2dp': (v, loc) => v.toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  thousands: (v, loc) => Math.round(v).toLocaleString(loc),
  kr: (v, loc) => `${Math.round(v).toLocaleString(loc)} kr`,
};

export function createNumbers(film, finals = {}, { root = document, locale = 'en-US', from = 0 } = {}) {
  const values = {};
  const meta = {};
  Object.entries(finals).forEach(([k, def]) => {
    const d = typeof def === 'number' ? { to: def } : def;
    meta[k] = d;
    values[k] = d.from ?? from;
  });
  const els = $$('[data-count]', root);
  els.forEach((el) => {
    const k = el.dataset.count;
    if (!(k in values)) { values[k] = from; meta[k] = { to: from }; }
  });
  const fmt = (k, el) => {
    const f = el?.dataset.format || meta[k]?.format || 'int';
    return (FORMATS[f] || FORMATS.int)(values[k], locale);
  };
  const last = new Map();
  function render() {
    els.forEach((el) => {
      const s = fmt(el.dataset.count, el);
      if (last.get(el) !== s) { el.textContent = s; last.set(el, s); }
    });
  }
  film.onUpdate(render);
  render();

  return {
    values,
    render,
    /** tween keys to their final (or given) values */
    to(keys, { at, dur = 0.9, ease = 'power1.out', values: v = {} }) {
      const target = {};
      [].concat(keys).forEach((k) => { target[k] = v[k] ?? meta[k]?.to ?? 0; });
      film.tl.to(values, { ...target, duration: dur, ease }, at);
    },
    /** a custom scrubbed value (e.g. day 1 -> 640) */
    track(key, { from: f = 0, to, at, dur, ease = 'none' }) {
      values[key] = f;
      meta[key] = { to };
      film.tl.to(values, { [key]: to, duration: dur, ease }, at);
    },
  };
}
