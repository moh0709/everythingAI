// NORDIK: one fixed "film" driven by a single scroll-scrubbed GSAP timeline.
import { createStage } from './stage3d.js';
import { createHook } from './hook3d.js';

const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pad = (n, l = 2) => String(n).padStart(l, '0');

const UNIT = 0.9;      // viewport heights of scrolling per timeline unit
const TOTAL = 37;      // timeline length in units
const T = {            // scene boundaries (timeline units)
  split: 2.6, portal: 7, build: 10, lapse: 11, hold: 15, zoom: 16.5, inside: 18.3,
  heavy: 23.5, fleet: 26.5, nums: 29, concrete: 31, steel: 33, cta: 35,
};
const LABELS = {
  top: 0, about: 2.75, services: 4.4, work: 11.05, floor: 15.4, zoom: 16.5, inside: 18.8,
  heavy: 24.9, fleet: 27.9, concrete: 32, steel: 34.6, contact: TOTAL,
};

history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

const body = document.body;
const hdr = $('#hdr');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ======================================================================
   STATIC CONTENT
   ====================================================================== */
function buildMarquee() {
  const beam = '<svg viewBox="0 0 20 24" aria-hidden="true"><path d="M0 0H20V5H12.5V19H20V24H0V19H7.5V5H0Z"/></svg>';
  const words = [['Steel structures', ''], ['Concrete', 'ol'], ['Civil works', ''], ['Heavy lifting', 'ol']];
  const one = words.map(([w, c]) => `<span class="${c}">${w}</span>${beam}`).join('');
  $('#marquee').innerHTML = one + one + one;
}
function buildBars() {
  const vals = [12, 18, 15, 22, 26, 24, 31, 35, 33, 40, 46, 44, 52, 58, 61, 70, 76, 84];
  $('#bars').innerHTML = vals.map((v, i) => `<i class="${i >= vals.length - 3 ? 'hi' : ''}" style="height:${v}%"></i>`).join('');
}
function wrapLines() {
  $$('.cta__title .ln').forEach((ln) => { ln.innerHTML = `<span class="lni" style="display:block">${ln.innerHTML}</span>`; });
  $$('.heavy__copy h2, .fleet__copy h2, .steel__copy h2').forEach((h) => {
    h.innerHTML = h.innerHTML.split('<br>').map((l) => `<span class="ln" style="display:block;overflow:hidden"><span class="lni" style="display:block">${l}</span></span>`).join('');
  });
}

/* ---------------------------------------------------------------- floors
   Floor bands measured on tl-4.webp (2304x1302), as fractions of the image. */
const IMG = { w: 2304, h: 1302 };
const FLOORS = (() => {
  const list = [];
  const top = 0.045, podium = 0.734, n = 11, step = (podium - top) / n;
  for (let i = 0; i < n; i++) {
    const level = 13 - i;
    list.push({ level, v0: top + i * step, v1: top + (i + 1) * step, u0: 0.335, u1: 0.665 });
  }
  list.push({ level: 2, v0: 0.734, v1: 0.818, u0: 0.31, u1: 0.69 });
  list.push({ level: 1, v0: 0.818, v1: 0.9, u0: 0.31, u1: 0.69 });
  return list;
})();
const FLOOR_INFO = (lv) => {
  if (lv <= 2) return { meta: `Level ${pad(lv)} · Retail & lobby`, apts: lv === 1 ? 'Lobby, café and bike hall · 640 m²' : 'Offices and residents’ lounge · 580 m²' };
  const apts = lv >= 12 ? 2 : lv >= 8 ? 4 : 5;
  const size = lv >= 12 ? '142–168 m²' : lv >= 8 ? '74–126 m²' : '58–104 m²';
  return { meta: `Level ${pad(lv)} · ${apts} apartments`, apts: `${apts === 2 ? '4–5' : '2–4'} rooms · ${size} · Sea-facing balconies` };
};
let selected = 7;

function buildFloors() {
  const wrap = $('#floors');
  wrap.innerHTML = FLOORS.map((f) => `<button class="floor" type="button" data-level="${f.level}" aria-label="Level ${pad(f.level)}"><span class="floor__tag mono">Level ${pad(f.level)}</span></button>`).join('');
  $$('.floor', wrap).forEach((b) => {
    const lv = +b.dataset.level;
    b.addEventListener('mouseenter', () => showLevel(lv));
    b.addEventListener('focus', () => showLevel(lv));
    b.addEventListener('mouseleave', () => showLevel(selected));
    b.addEventListener('click', () => { selectLevel(lv); go('zoom', 1.6); });
  });
  showLevel(selected, true);
}
function coverMap(u, v) {
  const W = window.innerWidth, H = window.innerHeight;
  const s = Math.max(W / IMG.w, H / IMG.h);
  const dw = IMG.w * s, dh = IMG.h * s;
  return { x: (W - dw) / 2 + u * dw, y: (H - dh) / 2 + v * dh };
}
function layoutFloors() {
  $$('.floor').forEach((b, i) => {
    const f = FLOORS[i];
    const a = coverMap(f.u0, f.v0), c = coverMap(f.u1, f.v1);
    Object.assign(b.style, { left: `${a.x}px`, top: `${a.y}px`, width: `${c.x - a.x}px`, height: `${c.y - a.y}px` });
  });
  setZoomOrigin();
}
function setZoomOrigin() {
  const f = FLOORS.find((x) => x.level === selected);
  const p = coverMap((f.u0 + f.u1) / 2, (f.v0 + f.v1) / 2);
  gsap.set('#tlwrap', { transformOrigin: `${p.x}px ${p.y}px` });
}
function showLevel(lv) {
  const info = FLOOR_INFO(lv);
  $('#levelMeta').textContent = info.meta;
  $('#levelApts').textContent = info.apts;
  $$('.floor').forEach((b) => b.classList.toggle('is-hot', +b.dataset.level === lv));
}
function selectLevel(lv) {
  selected = lv;
  $('#stepLevel').textContent = pad(lv);
  $('#inLevel').textContent = pad(lv);
  showLevel(lv);
  setZoomOrigin();
}

/* ======================================================================
   PRELOADER
   ====================================================================== */
const loader = $('#loader');
const blocks = $('#loaderBlocks');
let gridCols = 12, gridRows = 8;
function buildBlocks() {
  gridCols = window.innerWidth < 760 ? 6 : 12;
  gridRows = Math.max(4, Math.round(gridCols * window.innerHeight / window.innerWidth));
  blocks.style.gridTemplateColumns = `repeat(${gridCols}, 1fr)`;
  blocks.style.gridTemplateRows = `repeat(${gridRows}, 1fr)`;
  blocks.innerHTML = '<i></i>'.repeat(gridCols * gridRows);
}

async function preload(onProgress) {
  const fonts = ['800 40px Unbounded', '600 20px Unbounded', '400 20px Unbounded', '400 40px Anton', '500 12px "JetBrains Mono"', '500 16px "Inter Tight"'];
  const srcs = [...new Set($$('img').map((i) => i.getAttribute('src')))];
  const jobs = [
    ...fonts.map((f) => document.fonts.load(f).catch(() => {})),
    ...srcs.map((src) => new Promise((res) => {
      const im = new Image();
      im.onload = im.onerror = () => (im.decode ? im.decode().catch(() => {}).then(res) : res());
      im.src = src;
    })),
  ];
  let done = 0;
  jobs.forEach((p) => p.then(() => onProgress(++done / jobs.length)));
  await Promise.all(jobs);
}

/* ======================================================================
   BOOT
   ====================================================================== */
const lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.9 });
lenis.stop();
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

buildBlocks();
buildMarquee();
buildBars();
wrapLines();
buildFloors();

const prog = { v: 0, target: 0 };
const statuses = [[0, 'Rigging load'], [0.3, 'Checking slings'], [0.6, 'Taking up slack'], [0.9, 'Lifting'], [1, 'Clear']];
function drawProgress() {
  const v = prog.v;
  $('#loaderNum').textContent = Math.round(v * 100);
  $('#loaderBar').style.transform = `scaleX(${v})`;
  let s = statuses[0][1];
  statuses.forEach(([at, txt]) => { if (v >= at) s = txt; });
  $('#loaderStatus').textContent = s;
  // the hook dips with the load as it fills
  $('.loader__rope').style.height = `${18 + v * 10}vh`;
}
const minTime = new Promise((r) => setTimeout(r, reduced ? 200 : 1400));
const progTween = gsap.to(prog, { v: 0.12, duration: 0.6, ease: 'power1.out', onUpdate: drawProgress });

let stage, hook, tl, st;
const film = { t: 0 };

(async function boot() {
  await preload((f) => {
    prog.target = f;
    progTween.kill();
    gsap.to(prog, { v: Math.max(prog.v, f * 0.94), duration: 0.5, ease: 'power1.out', overwrite: true, onUpdate: drawProgress });
  });
  stage = createStage($('#stage3d'), { slotEl: $('#slot') });
  stage.render(0);
  hook = createHook($('#hook3d'), $('#ctaTag'));
  await minTime;
  await new Promise((res) => gsap.to(prog, { v: 1, duration: 0.5, ease: 'power2.inOut', overwrite: true, onUpdate: drawProgress, onComplete: res }));
  intro();
})();

/* ---------------------------------------------------------------- intro */
function intro() {
  const S = stage.S;
  gsap.set('.loader__hang, .hdr__nav', { xPercent: -50, x: 0 });
  gsap.set('.wm__row', { clipPath: 'inset(-30% -10% -6% -10%)' });
  gsap.set('.wm__l', { yPercent: 115 });
  gsap.set('.wm__sub', { clipPath: 'inset(0% 100% 0% 0%)' });
  gsap.set('.hdr > *', { y: -16, opacity: 0 });
  gsap.set('.hero__lede, .hero__hint', { clipPath: 'inset(0% 0% 100% 0%)' });

  const x = gsap.timeline({ defaults: { ease: 'power3.out' } });
  x.to('.loader__count, .loader__status, .loader__corner, .loader__bar', { opacity: 0, duration: 0.35, ease: 'power1.in' }, 0)
    .to('.loader__hang', { y: () => -window.innerHeight * 0.75, duration: 0.85, ease: 'power3.in' }, 0.05)
    .to('#loaderBlocks i', {
      scaleY: 0, transformOrigin: '50% 0%', duration: 0.55, ease: 'power3.inOut',
      stagger: { grid: [gridRows, gridCols], from: [0, 1], amount: 0.65 },
    }, 0.45)
    .add(() => { loader.remove(); body.classList.remove('is-loading'); }, 1.7)
    .to(S, { intro: 1, duration: 1.7, ease: 'power2.out' }, 0.75)
    .fromTo(S, { swingBoost: 0.028 }, { swingBoost: 0, duration: 5, ease: 'power2.out' }, 1.4)
    .to('.wm__l', { yPercent: 0, duration: 1.0, stagger: 0.06 }, 1.05)
    .to('.wm__sub', { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power2.inOut' }, 1.35)
    .to('.hdr > *', { y: 0, opacity: 1, duration: 0.8, stagger: 0.05 }, 1.3)
    .to('.hero__lede, .hero__hint', { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8 }, 1.6)
    .add(() => {
      gsap.set('.wm__row, .wm__sub, .hero__lede, .hero__hint', { clearProps: 'clipPath' });
      buildFilm();
      lenis.start();
    }, 2.5);
}

/* ======================================================================
   THE FILM
   ====================================================================== */
const P = { // numbers rendered into the DOM
  day: 1, week: 1,
  years: 0, erected: 0, lti: 0, machines: 0, trucks: 0, cranes: 0, loaders: 0, lifts: 0,
  projects: 0, m2: 0, km: 0, kt: 0,
};
const FINAL = { years: 17, erected: 240, lti: 0, machines: 37, trucks: 38, cranes: 11, loaders: 6, lifts: 4812, projects: 308, m2: 1.4, km: 85, kt: 45 };
const countEls = $$('[data-count]');
const fmt = (k, v) => {
  if (k === 'm2') return v.toFixed(1);
  const n = Math.round(v);
  return n >= 1000 ? n.toLocaleString('en-US') : pad(n, k === 'projects' ? 3 : 2);
};

function sceneLayers() {
  return {
    hero: $('#hero'), canvas: $('#stage3d'), split: $('#split'), veil: $('#veil'), build: $('#build'),
    heavy: $('#heavy'), fleet: $('#fleet'), nums: $('#nums'), concrete: $('#concrete'), steel: $('#steel'), cta: $('#contact'),
  };
}

function buildFilm() {
  const S = stage.S;
  const H = hook.S;
  const Lr = sceneLayers();
  const track = $('#track');
  const tlFrames = $$('.tl');
  const inFrames = $$('.in');
  const dayAt = (d) => T.lapse + ((d - 1) / 639) * (T.hold - T.lapse);
  const weekAt = (w) => T.inside + 0.3 + ((w - 1) / 13) * (T.heavy - T.inside - 0.6);

  // initial states (set once, before any tween records its start)
  gsap.set('#splitPanel', { y: 0, yPercent: 101 });
  gsap.set('.tl-copy, .tl-count', { opacity: 0, y: 24 });
  gsap.set('.heavy', { backgroundColor: 'rgba(232,235,238,0)' });
  gsap.set('#heavyBand', { clipPath: 'polygon(0% 0%, 0% 0%, -15% 100%, -15% 100%)' });
  gsap.set('.heavy__bg, .heavy__spec, .heavy__stats, .heavy__pre', { opacity: 0 });
  gsap.set('.heavy__copy .lni', { yPercent: 105 });
  gsap.set('#loader3', { xPercent: 70, rotation: 4 });
  gsap.set('.callout', { opacity: 0, y: 10 });
  gsap.set('#fleet', { yPercent: 100 });
  gsap.set('.fleet__copy .lni', { yPercent: 105 });
  gsap.set('#fleetTruck', { xPercent: 45 });
  gsap.set('.fleet__stripe', { scaleY: 0, transformOrigin: '50% 100%' });
  gsap.set('#nums', { yPercent: 100 });
  gsap.set('#concrete', { yPercent: 100 });
  gsap.set('.stencil', { clipPath: 'inset(0% 0% 100% 0%)' });
  gsap.set('.concrete__img', { clipPath: 'inset(100% 0% 0% 0%)' });
  gsap.set('.concrete__img img', { scale: 1.25 });
  gsap.set('#steel', { xPercent: 100 });
  gsap.set('.steel__copy .lni', { yPercent: 105 });
  gsap.set('#steelTrolley', { x: -380 });
  gsap.set('#steelBeam', { y: -140 });
  gsap.set('#contact', { yPercent: 100 });
  gsap.set('.cta__title .lni', { yPercent: 105 });
  gsap.set('.zf', { scale: 1.5, transformOrigin: '50% 45%' });
  gsap.set('#inwrap', { scale: 1.3 });
  const drawPaths = $$('#steelCrane .draw path, #steelCrane .draw2, .beam__shape, .beam__dim path');
  drawPaths.forEach((p) => {
    const len = Math.ceil(p.getTotalLength ? p.getTotalLength() : 1000);
    p.style.strokeDasharray = `${len}`;
    p.style.strokeDashoffset = `${len}`;
  });
  gsap.set('.bars i', { scaleY: 0 });
  gsap.set('#numsLine', { '--line': 0 });

  tl = gsap.timeline({ defaults: { ease: 'none', duration: 1 }, paused: true });
  tl.addLabel('end', TOTAL);
  Object.entries(LABELS).forEach(([k, v]) => tl.addLabel(k, v));

  /* ---------------- HERO -> ROAD (0 - 2.6) */
  const letters = $$('.wm__l');
  letters.forEach((el, i) => {
    const dir = i < 4 ? -1 : 1;
    const far = i < 4 ? (4 - i) : 1;
    tl.to(el, { x: () => dir * far * window.innerWidth * 0.05, opacity: 0, duration: 0.8, ease: 'power1.in' }, 0.05);
  });
  tl.to('.wm__sub, .hero__lede, .hero__hint', { opacity: 0, duration: 0.5 }, 0)
    .to(S, { lower: 1, duration: 1.45, ease: 'power1.inOut' }, 0)
    .to(S, { cam: 1, duration: 1.9, ease: 'power1.inOut' }, 0.1)
    .to(S, { truckIn: 1, duration: 1.35, ease: 'none' }, 0)
    .to('#splitPanel', { yPercent: 0, duration: 1.0, ease: 'power2.out' }, 1.0)
    .to(S, { hookUp: 1, duration: 0.8, ease: 'power1.in' }, 1.5)
    .to(S, { turn: 1, duration: 0.75, ease: 'power1.inOut' }, 1.85)
    .to('.beam__shape, .beam__dim path', { strokeDashoffset: 0, duration: 0.9, stagger: 0.1 }, 1.6);

  /* ---------------- ROAD: horizontal track (2.6 - 7) */
  const trackDur = T.portal - 0.1 - T.split;
  tl.to(track, { x: () => -(track.scrollWidth - window.innerWidth), duration: trackDur }, T.split)
    .to('#marquee', { xPercent: -33.333, duration: trackDur }, T.split)
    .to(S, { drive: 150, duration: trackDur + 0.2 }, T.split)
    .to('.bars i', { scaleY: 1, duration: 0.6, stagger: 0.025, ease: 'power2.out' }, 4.7)
    .to(P, { years: FINAL.years, erected: FINAL.erected, lti: 0, duration: 0.9, ease: 'power1.out' }, 4.75);

  /* ---------------- PORTAL: around to the doors and inside (7 - 10) */
  tl.to('#splitPanel', { yPercent: 101, duration: 0.6, ease: 'power2.in' }, T.portal)
    .to(S, { portal: 1, duration: 2.6, ease: 'none' }, T.portal)
    .to(S, { road: 1, duration: 0.8 }, T.portal + 0.3)
    .to(S, { doors: 1, duration: 0.9, ease: 'none' }, T.portal + 1.1)
    .to(Lr.veil, { opacity: 1, duration: 0.45, ease: 'power1.in' }, T.portal + 2.55)
    .set(Lr.build, { visibility: 'visible' }, T.build)
    .set(Lr.canvas, { visibility: 'hidden' }, T.build)
    .set([Lr.hero, Lr.split], { visibility: 'hidden' }, T.build)
    .to(Lr.veil, { opacity: 0, duration: 0.05 }, T.build + 0.01);

  /* ---------------- BUILD: the far end opens onto the site (10 - 11) */
  tl.fromTo('.portal__slit', { scaleY: 0.35, opacity: 1 }, { scaleY: 1, duration: 0.35, ease: 'power2.out', immediateRender: false }, T.build)
    .to('.portal__wall', { opacity: 1, duration: 0.25 }, T.build + 0.2)
    .to('.portal__wall--l', { rotationY: 100, duration: 0.55, ease: 'power2.in' }, T.build + 0.45)
    .to('.portal__wall--r', { rotationY: -100, duration: 0.55, ease: 'power2.in' }, T.build + 0.45)
    .to('.portal__slit', { opacity: 0, scaleX: 30, duration: 0.3 }, T.build + 0.45)
    .to('#portal', { backgroundColor: 'rgba(7,8,10,0)', duration: 0.4 }, T.build + 0.5)
    .set('#portal', { visibility: 'hidden' }, T.lapse)
    .fromTo('#tlwrap', { scale: 1.35 }, { scale: 1, duration: 0.9, ease: 'power2.out', immediateRender: false }, T.build + 0.35)
    .to('.tl-copy, .tl-count', { opacity: 1, y: 0, duration: 0.45, stagger: 0.08, ease: 'power2.out' }, T.build + 0.85);

  /* ---------------- TIME-LAPSE (11 - 15) */
  tl.to(P, { day: 640, duration: T.hold - T.lapse }, T.lapse)
    .to(tlFrames[1], { opacity: 1, duration: dayAt(200) - dayAt(80) }, dayAt(80))
    .to(tlFrames[2], { opacity: 1, duration: dayAt(330) - dayAt(200) }, dayAt(200))
    .to(tlFrames[3], { opacity: 1, duration: dayAt(470) - dayAt(330) }, dayAt(330))
    .to(tlFrames[4], { opacity: 1, duration: dayAt(600) - dayAt(470) }, dayAt(470))
    .to('#tlwrap', { scale: 1.04, duration: T.hold - T.lapse }, T.lapse);

  /* ---------------- HOLD: pick a floor (15 - 16.5) */
  tl.to('#levelInfo, #stepInside', { opacity: 1, duration: 0.35, stagger: 0.1 }, T.hold);

  /* ---------------- ZOOM into the selected floor (16.5 - 18.3) */
  tl.to('.tl-copy, .tl-count', { opacity: 0, y: -16, duration: 0.35 }, T.zoom)
    .to('#tlwrap', { scale: 3.6, duration: 1.15, ease: 'power2.in' }, T.zoom)
    .to('.zf', { opacity: 1, duration: 0.35 }, T.zoom + 0.85)
    .to('.zf', { scale: 2.3, duration: 1.0, ease: 'power1.in' }, T.zoom + 0.85)
    .to(inFrames[0], { opacity: 1, duration: 0.35 }, T.zoom + 1.5)
    .to('#inwrap', { scale: 1, duration: 0.8, ease: 'power2.out' }, T.zoom + 1.5);

  /* ---------------- INSIDE: weeks 1 - 14 (18.3 - 23.5) */
  tl.to('#inCard', { autoAlpha: 1, duration: 0.35, ease: 'power2.out' }, T.inside)
    .fromTo('#inCard', { y: 24 }, { y: 0, duration: 0.35, ease: 'power2.out', immediateRender: false }, T.inside)
    .to(P, { week: 14, duration: weekAt(14) - weekAt(1) }, weekAt(1))
    .to(inFrames[1], { opacity: 1, duration: weekAt(5.5) - weekAt(4) }, weekAt(4))
    .to(inFrames[2], { opacity: 1, duration: weekAt(9.5) - weekAt(8) }, weekAt(8))
    .to(inFrames[3], { opacity: 1, duration: weekAt(13.5) - weekAt(12) }, weekAt(12))
    .to('#inwrap', { scale: 1.07, duration: T.heavy - T.inside - 0.8 }, T.inside + 0.8);

  /* ---------------- HEAVY LIFTING (23.5 - 26.5) */
  tl.set(Lr.heavy, { visibility: 'visible' }, T.heavy)
    .to('#heavyBand', { clipPath: 'polygon(0% 0%, 125% 0%, 110% 100%, -15% 100%)', duration: 0.6, ease: 'power2.inOut' }, T.heavy)
    .set(Lr.heavy, { backgroundColor: 'rgba(232,235,238,1)' }, T.heavy + 0.62)
    .set(Lr.build, { visibility: 'hidden' }, T.heavy + 0.62)
    .to('#loader3', { xPercent: 0, rotation: 0, duration: 0.9, ease: 'power3.out' }, T.heavy + 0.3)
    .to('#heavyBand', { clipPath: 'polygon(55% 0%, 69% 0%, 51% 100%, 37% 100%)', duration: 0.7, ease: 'power2.inOut' }, T.heavy + 1.2)
    .to('.heavy__bg', { opacity: 1, duration: 0.5 }, T.heavy + 1.4)
    .to('.heavy__pre', { opacity: 1, duration: 0.3 }, T.heavy + 1.45)
    .to('.heavy__copy .lni', { yPercent: 0, duration: 0.55, stagger: 0.1, ease: 'power3.out' }, T.heavy + 1.45)
    .to('.heavy__spec, .heavy__stats', { opacity: 1, duration: 0.4, stagger: 0.1 }, T.heavy + 1.7)
    .to('.callout', { opacity: 1, y: 0, duration: 0.35, stagger: 0.12 }, T.heavy + 1.8)
    .to(P, { machines: FINAL.machines, duration: 0.8, ease: 'power1.out' }, T.heavy + 1.8)
    .to('#loader3', { rotation: -2.5, yPercent: -3, duration: 0.9, ease: 'sine.inOut' }, T.heavy + 1.9);

  /* ---------------- OWN FLEET: plain page scroll (26.5 - 29) */
  tl.set(Lr.fleet, { visibility: 'visible' }, T.fleet)
    .to(Lr.heavy, { yPercent: -100, duration: 0.9 }, T.fleet)
    .to(Lr.fleet, { yPercent: 0, duration: 0.9 }, T.fleet)
    .set(Lr.heavy, { visibility: 'hidden' }, T.fleet + 0.92)
    .to('.fleet__copy .lni', { yPercent: 0, duration: 0.5, stagger: 0.1, ease: 'power3.out' }, T.fleet + 0.5)
    .to('.fleet__stripe', { scaleY: 1, duration: 0.5, ease: 'power2.out' }, T.fleet + 0.6)
    .to('#fleetTruck', { xPercent: 0, duration: 1.1, ease: 'power3.out' }, T.fleet + 0.55)
    .to(P, { trucks: FINAL.trucks, cranes: FINAL.cranes, loaders: FINAL.loaders, lifts: FINAL.lifts, duration: 0.9, ease: 'power1.out' }, T.fleet + 1.0);

  /* ---------------- NUMBERS (29 - 31) */
  tl.set(Lr.nums, { visibility: 'visible' }, T.nums)
    .to(Lr.fleet, { yPercent: -100, duration: 0.9 }, T.nums)
    .to(Lr.nums, { yPercent: 0, duration: 0.9 }, T.nums)
    .set(Lr.fleet, { visibility: 'hidden' }, T.nums + 0.92)
    .to(P, { projects: FINAL.projects, m2: FINAL.m2, km: FINAL.km, kt: FINAL.kt, duration: 0.9, ease: 'power2.out' }, T.nums + 0.6)
    .to('#numsLine', { '--line': 1, duration: 0.8 }, T.nums + 0.8)
    .to('.nums__308', { backgroundPosition: '60% 40%', duration: 2 }, T.nums);

  /* ---------------- CONCRETE (31 - 33) */
  tl.set(Lr.concrete, { visibility: 'visible' }, T.concrete)
    .to(Lr.nums, { yPercent: -100, duration: 0.9 }, T.concrete)
    .to(Lr.concrete, { yPercent: 0, duration: 0.9 }, T.concrete)
    .set(Lr.nums, { visibility: 'hidden' }, T.concrete + 0.92)
    .to('.stencil', { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: 'power2.out' }, T.concrete + 0.6)
    .to('.concrete__img', { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, ease: 'power2.inOut' }, T.concrete + 0.5)
    .to('.concrete__img img', { scale: 1, duration: 1.4 }, T.concrete + 0.5);

  /* ---------------- STEEL: slides in from the right (33 - 35) */
  tl.set(Lr.steel, { visibility: 'visible' }, T.steel)
    .to(Lr.steel, { xPercent: 0, duration: 0.85, ease: 'power1.inOut' }, T.steel)
    .to(Lr.concrete, { xPercent: -25, duration: 0.85, ease: 'power1.inOut' }, T.steel)
    .set(Lr.concrete, { visibility: 'hidden' }, T.steel + 0.87)
    .to($$('#steelCrane .draw path'), { strokeDashoffset: 0, duration: 0.7, stagger: 0.05 }, T.steel + 0.4)
    .to('#steelTrolley', { x: 0, duration: 0.8, ease: 'power2.out' }, T.steel + 0.8)
    .to($$('#steelCrane .draw2'), { strokeDashoffset: 0, duration: 0.5, stagger: 0.05 }, T.steel + 0.9)
    .to('#steelBeam', { y: 0, duration: 0.7, ease: 'power2.out' }, T.steel + 1.1)
    .to('.steel__copy .lni', { yPercent: 0, duration: 0.5, stagger: 0.1, ease: 'power3.out' }, T.steel + 0.6);

  /* ---------------- CTA: the hook comes down (35 - 37) */
  tl.set(Lr.cta, { visibility: 'visible' }, T.cta)
    .to(Lr.cta, { yPercent: 0, duration: 0.85 }, T.cta)
    .to(Lr.steel, { yPercent: -20, duration: 0.85 }, T.cta)
    .set(Lr.steel, { visibility: 'hidden' }, T.cta + 0.87)
    .to('.cta__title .lni', { yPercent: 0, duration: 0.5, stagger: 0.08, ease: 'power3.out' }, T.cta + 0.55)
    .to(H, { drop: 1, duration: 1.1, ease: 'back.out(1.3)' }, T.cta + 0.5)
    .to({}, { duration: 0.01 }, TOTAL);

  /* ---------------- scroll */
  const scroller = $('#scroller');
  const setHeight = () => { scroller.style.height = `${TOTAL * UNIT * window.innerHeight + window.innerHeight}px`; };
  setHeight();
  st = ScrollTrigger.create({
    trigger: scroller, start: 'top top', end: 'bottom bottom',
    animation: tl, scrub: true, invalidateOnRefresh: true,
    onRefreshInit: setHeight,
  });
  tl.eventCallback('onUpdate', onFilmUpdate);
  onFilmUpdate();

  // nav
  $$('[data-go]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    go(a.dataset.go);
  }));
  $('#stepInside').addEventListener('click', (e) => { e.preventDefault(); go('inside', 1.8); });
}

function scrollFor(label) {
  const t = LABELS[label] ?? 0;
  return st.start + (t / tl.duration()) * (st.end - st.start);
}
function go(label, dur) {
  if (!st) return;
  const y = scrollFor(label);
  const dist = Math.abs(y - window.scrollY) / window.innerHeight;
  lenis.scrollTo(y, { duration: dur ?? clamp(0.9 + dist * 0.09, 1.2, 4), easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
}

/* ---------------------------------------------------------------- per update */
let lastTheme = '', lastNav = '';
const navLinks = $$('.hdr__nav a');
const phaseEls = $$('#phases li');
const stepEls = $$('#inSteps li');
function themeAt(t) {
  if (t < 9.6) return 'light';
  if (t < 10.5) return 'dark';
  if (t < T.heavy + 0.15) return 'photo';
  if (t < T.heavy + 1.25) return 'orange';
  if (t < T.nums + 0.45) return 'light';
  if (t < T.concrete + 0.45) return 'dark';
  if (t < T.steel + 0.45) return 'orange';
  if (t < T.cta + 0.45) return 'dark';
  return 'orange';
}
function navAt(t) {
  if (t >= T.cta + 0.4) return 'contact';
  if (t >= T.hold && t < T.zoom + 0.5) return 'floor';
  if (t >= T.build && t < T.heavy) return 'work';
  if (t >= LABELS.services - 0.6 && t < T.portal) return 'services';
  if (t >= T.heavy && t < T.cta) return 'services';
  if (t >= 1.5 && t < T.build) return 'about';
  return '';
}
function onFilmUpdate() {
  const t = tl.time();
  film.t = t;
  const theme = themeAt(t);
  if (theme !== lastTheme) { hdr.dataset.theme = theme; lastTheme = theme; }
  const nav = navAt(t);
  if (nav !== lastNav) { navLinks.forEach((a) => a.classList.toggle('is-on', a.dataset.go === nav)); lastNav = nav; }

  // counters
  const day = Math.round(P.day);
  $('#dayNum').textContent = pad(day, 3);
  phaseEls.forEach((li) => li.classList.toggle('on', day >= +li.dataset.at));
  const wk = Math.round(P.week);
  $('#weekNum').textContent = pad(wk);
  stepEls.forEach((li) => li.classList.toggle('on', wk >= +li.dataset.at));
  countEls.forEach((el) => {
    const k = el.dataset.count;
    if (k in P) el.textContent = fmt(k, P[k]);
  });

  // floor picker is only live while the tower holds still
  const live = t >= T.hold && t < T.zoom + 0.1;
  $('#floors').classList.toggle('is-live', live);
  $('#stepInside').classList.toggle('is-live', live);
}

/* ---------------------------------------------------------------- render loop */
let lastScroll = 0;
gsap.ticker.add((time) => {
  if (!stage) return;
  const t = film.t;
  if (t < T.build + 0.02) stage.render(time);
  if (hook && t > T.cta - 0.2) {
    const v = lenis.velocity || 0;
    hook.render(time, v);
  }
});

/* ---------------------------------------------------------------- resize */
let rz;
window.addEventListener('resize', () => {
  clearTimeout(rz);
  rz = setTimeout(() => {
    layoutFloors();
    if (stage) stage.layout();
    if (hook) hook.layout();
    if (st) ScrollTrigger.refresh();
  }, 150);
});
layoutFloors();

// debug / testing hook
window.__nordik = { lenis, get hook() { return hook; }, get tl() { return tl; }, get st() { return st; }, get stage() { return stage; }, go, scrollFor, LABELS, T };
