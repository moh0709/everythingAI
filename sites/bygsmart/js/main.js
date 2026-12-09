// BYG SMART: the homepage as one scroll film, built on OMNIWARE.
//
// Storyboard (units; one unit = 0.8 viewport heights of scrolling)
//   0.0–1.4   Hero over the blueprint. Scroll: copy leaves, the plan becomes a wireframe.
//   1.4–4.0   01 Opret projekt: the address is typed, BBR data drops in, a pin finds the plot.
//   4.0–7.6   02 Beregn: the site is dug and the slab is poured; the calculator counts 14,8 m³.
//   7.6–13.4  03 Planlæg: walls "print" bottom-up, scaffold, windows, roof, x-ray of El & VVS,
//             while the Gantt runs week 18 → 31.
//  13.4–16.6  04 Mål op: the camera flies through the window into an AR scan of the room (phone).
//  16.6–20.4  AI assistant (voice question, answer, daily briefing).
//  20.4–23.8  Quote: lines from the calculator, totals, sent, accepted (stamp).
//  23.8–27.2  Punch list on the floor plan, pins turn green, handover report.
//  27.2–33.0  Reveal: back to the villa at blue hour, lights on, 3D dissolves into the photo,
//             then the interior and the real app on a tablet.
//  33.0–37.0  Trades (horizontal track).   37.0–39.4 Numbers + official sources.
//  39.4–41.4  AI agents (MCP).            41.4–44.2 Prices.   44.2–46 CTA. Then FAQ + footer.
import {
  createFilm, createLoader, createNumbers, revealLines, hideLines, fadeUp, fadeOut,
  slideUp, slideIn, track, draw, prepDraw, typewriter, classWindow, splitLines, $, $$, clamp,
} from '../omniware/index.js';
import { createHouse } from './house3d.js';

const { gsap } = window;
const LENGTH = 46;
const q = new URLSearchParams(location.search);
const mobile = () => window.innerWidth < 760;

/* ------------------------------------------------------------ 3D */
const house = createHouse($('#house3d'), { labelsEl: $('#labels3d'), phoneEl: $('#phone') });
const { S } = house;
const sky = $('#duskSky');
let film = null;
let introOn = true;
let lastT = -1;
function frame() {
  const t = film ? film.t : 0;
  const in3d = !film || t < 17.6 || (t > 26.9 && t < 30.4);
  if (!in3d) return;
  const pulse = film && t > 14.5 && t < 17.6; // AR corner dots breathe
  if (t === lastT && !introOn && !pulse) return;
  lastT = t;
  sky.style.opacity = S.dusk.toFixed(3);
  house.render(film ? film.now() : performance.now() / 1000);
}
gsap.ticker.add(frame);

/* ------------------------------------------------------------ Gantt (built from data) */
const W0 = 18, W1 = 32; // weeks shown: 18..31
const TASKS = [
  ['Fundament', 18, 20, 'MJ', '#1e5fff'],
  ['Råhus', 20, 24, 'KL', '#7a5af8'],
  ['Tag', 24, 26, 'AS', '#f79009'],
  ['El & VVS', 26, 29, 'PH', '#12b76a'],
  ['Aflevering', 29, 31, 'MJ', '#1e5fff'],
];
$('#ganttWeeks').innerHTML = '<span></span>' + Array.from({ length: W1 - W0 }, (_, i) => `<span>${W0 + i}</span>`).join('');
$('#ganttRows').innerHTML = TASKS.map(([name, a, b, who, col]) => `
  <div class="gantt__row">
    <div class="gantt__name"><span class="av" style="background:${col}">${who}</span>${name}</div>
    <div class="gantt__bar" style="grid-column:${a - W0 + 2} / ${b - W0 + 2}"><i style="background:${col}"></i><b>${b - a} uger ✓</b></div>
  </div>`).join('');
const ganttRows = $$('.gantt__row');
const ganttFills = $$('.gantt__bar i');
const today = $('#ganttToday');
const weekNum = $('#weekNum');
const G = { week: W0 };
let lastWeek = -1;
function renderGantt() {
  if (G.week === lastWeek) return;
  lastWeek = G.week;
  TASKS.forEach(([, a, b], i) => {
    const k = clamp((G.week - a) / (b - a));
    ganttFills[i].style.transform = `scaleX(${k.toFixed(3)})`;
    ganttRows[i].classList.toggle('is-done', k >= 1);
  });
  today.style.left = `calc(var(--lab) + (100% - var(--lab)) * ${((G.week - W0) / (W1 - W0)).toFixed(4)})`;
  weekNum.textContent = Math.min(31, Math.floor(G.week));
}
renderGantt();

/* ------------------------------------------------------------ voice waveform + answer words */
const wave = $('#wave');
wave.innerHTML = '<i></i>'.repeat(28);
const waveBars = [...wave.children];
function renderWave(t) {
  const live = t > 17.75 && t < 18.95;
  waveBars.forEach((b, i) => {
    const h = live ? 18 + 82 * Math.abs(Math.sin(t * 15 + i * 0.7) * Math.sin(t * 6.3 + i * 1.9)) : 14;
    b.style.height = `${h.toFixed(0)}%`;
  });
  wave.style.opacity = live ? 1 : 0.35;
}
/** wrap each word of `el` in a span (keeps inline markup such as <b>) */
function splitWords(el) {
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((w) => {
          if (!w) return;
          if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
          const s = document.createElement('span'); s.className = 'w'; s.textContent = w; frag.appendChild(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
  };
  walk(el);
  return $$('.w', el);
}

/* ------------------------------------------------------------ loader */
const logoPaths = prepDraw('.ld-logo__lines path');
const logoLens = logoPaths.map((p) => parseFloat(p.style.strokeDasharray));
const loader = createLoader({
  el: '#loader', blocks: '#loaderBlocks', num: '#loaderNum', bar: '#loaderBar', status: '#loaderStatus',
  statuses: [[0, 'Henter tegninger'], [0.35, 'Slår BBR op'], [0.7, 'Regner mængder'], [1, 'Klar til byggestart']],
  onProgress: (v) => logoPaths.forEach((p, i) => { p.style.strokeDashoffset = (logoLens[i] * (1 - clamp(v * 1.15 - i * 0.04))).toFixed(1); }),
});

(async () => {
  await loader.load({ fonts: ['800 40px Inter', '500 12px "JetBrains Mono"'], minTime: q.has('fast') ? 0 : 1500 });
  // the blueprint is drawn while the loader opens
  const heroLines = splitLines('.hero__title');
  gsap.set(heroLines, { yPercent: 105 });
  gsap.set('.hero .kicker, .hero__lede, .hero__cta, .hero__diy, .trust, .hero__ruler, .hero__scroll', { opacity: 0, y: 18 });
  const fast = q.has('fast') || q.has('t');
  const intro = gsap.timeline({ paused: true, onComplete: () => { introOn = false; buildFilm(); } });
  intro.to(S, { intro: 1, duration: 1.2, ease: 'power2.out' }, 0)
    .to(S, { plan: 1, duration: 1.8, ease: 'power1.inOut' }, 0.2)
    .to(S, { dims: 1, duration: 0.6 }, 1.5)
    .to(S, { wire: 1, duration: 1.1, ease: 'power1.inOut' }, 1.3)
    .to(heroLines, { yPercent: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out' }, 0.5)
    .to('.hero .kicker, .hero__lede, .hero__cta, .hero__diy, .trust, .hero__ruler, .hero__scroll', { opacity: 1, y: 0, duration: 0.6, stagger: 0.07, ease: 'power2.out' }, 0.8);
  loader.exit({ onDone: () => intro.timeScale(fast ? 40 : 1).play() });
})();

/* ------------------------------------------------------------ the film */
function buildFilm() {
  film = createFilm({
    length: LENGTH,
    unit: 0.8,
    labels: { top: 0, projekt: 2.9, ai: 18.2, fag: 34.6, priser: 43.2, cta: LENGTH },
    themes: [[0, 'light'], [14.2, 'dark'], [20.85, 'light'], [27.6, 'dark'], [33.45, 'light'], [39.85, 'dark'], [41.85, 'light'], [44.6, 'dark']],
    nav: [[1.2, 16.6, 'projekt'], [16.6, 27.2, 'ai'], [33.0, 39.4, 'fag'], [41.4, 44.2, 'priser']],
  });
  const { tl } = film;
  const nums = createNumbers(film, {
    cArea: 141, cThick: 100, cWaste: 5, cRes: 14.8, sFree: 45, sApp: 95, sFag: 16,
    q1: 18500, q2: 41440, q3: 36800, q4: 28900, qSub: 125640, qVat: 31410, qTot: 157050,
    pDone: 4, t45: 45, t95: 95, t238: 238, t16: 16,
  }, { locale: 'da-DK' });

  /* ---- 0 hero → plan */
  const heroRest = '.hero .kicker, .hero__lede, .hero__cta, .hero__diy, .trust';
  hideLines(film, '.hero__title', { at: 0.25, dur: 0.45 });
  fadeOut(film, heroRest, { at: 0.15, dur: 0.4 });
  fadeOut(film, '.hero__ruler, .hero__scroll', { at: 0.05, dur: 0.3, y: 0 });
  tl.set('#hero', { visibility: 'hidden' }, 1.0);
  film.layer('#steps', 1.2);
  tl.to(S, { cam: 1, duration: 1.4, ease: 'power1.inOut' }, 0.3)
    .to(S, { pin: 1, duration: 0.4 }, 2.4);

  /* ---- 01 BBR */
  const bbr = '#stepBbr';
  gsap.set(bbr, { visibility: 'hidden' });
  film.layer(bbr, 1.3, 4.3);
  fadeUp(film, `${bbr} .chip`, { at: 1.35 });
  revealLines(film, `${bbr} .step__title`, { at: 1.45 });
  fadeUp(film, `${bbr} .step__text`, { at: 1.65 });
  fadeUp(film, `${bbr} .card--bbr`, { at: 1.8, y: 40 });
  typewriter(film, '#bbrAddr', { at: 2.05, dur: 0.7 });
  fadeUp(film, `${bbr} .bbr__head, ${bbr} .bbr__rows div, ${bbr} .card__foot`, { at: 2.75, dur: 0.3, y: 10, stagger: 0.07 });
  fadeOut(film, bbr, { at: 3.95, dur: 0.35, y: -30 });

  /* ---- 02 dig, slab, calculator */
  tl.to(S, { pin: 0, dims: 0, duration: 0.35 }, 3.95)
    .to(S, { cam: 2, duration: 1.3, ease: 'power1.inOut' }, 4.0)
    .to(S, { dig: 1, duration: 0.8, ease: 'power2.out' }, 4.25)
    .to(S, { slab: 1, duration: 0.8, ease: 'power2.out' }, 5.0)
    .to(S, { area: 1, duration: 0.35 }, 5.7);
  const calc = '#stepCalc';
  gsap.set(calc, { visibility: 'hidden' });
  film.layer(calc, 4.7, 7.9);
  fadeUp(film, `${calc} .chip`, { at: 4.75 });
  revealLines(film, `${calc} .step__title`, { at: 4.85 });
  fadeUp(film, `${calc} .step__text`, { at: 5.05 });
  fadeUp(film, `${calc} .card--calc`, { at: 5.2, y: 40 });
  nums.to(['cArea', 'cThick', 'cWaste'], { at: 5.5, dur: 0.6 });
  nums.to('cRes', { at: 6.0, dur: 0.6 });
  fadeUp(film, `${calc} .stats3 li`, { at: 6.2, stagger: 0.1 });
  nums.to(['sFree', 'sApp', 'sFag'], { at: 6.3, dur: 0.8 });
  fadeOut(film, calc, { at: 7.55, dur: 0.35, y: -30 });
  tl.to(S, { area: 0, duration: 0.3 }, 7.5);

  /* ---- 03 build + Gantt */
  tl.to(S, { cam: 3, duration: 1.3, ease: 'power1.inOut' }, 7.6)
    .to(S, { scaf: 1, duration: 0.5 }, 8.2)
    .to(S, { walls: 1, duration: 2.6, ease: 'none' }, 8.0)
    .to(S, { windows: 1, duration: 0.5 }, 10.3)
    .to(S, { roof: 1, duration: 0.8, ease: 'power2.out' }, 10.6)
    .to(S, { scaf: 0, duration: 0.4 }, 11.5)
    .to(S, { xray: 1, duration: 0.6 }, 11.8)
    .to(S, { xray: 0, duration: 0.5 }, 12.9);
  const plan = '#stepPlan';
  gsap.set([plan, '#gantt'], { visibility: 'hidden' });
  film.layer(plan, 8.2, 13.7);
  film.layer('#gantt', 8.4, 13.7);
  fadeUp(film, `${plan} .chip`, { at: 8.25 });
  revealLines(film, `${plan} .step__title`, { at: 8.35 });
  fadeUp(film, `${plan} .step__text`, { at: 8.55 });
  fadeUp(film, '#gantt', { at: 8.5, y: 40 });
  tl.to(G, { week: 31, duration: 4.0, ease: 'none', onUpdate: renderGantt }, 8.8);
  fadeOut(film, [plan, '#gantt'], { at: 13.35, dur: 0.35, y: -30 });

  /* ---- 04 window → AR scan */
  tl.to(S, { cam: 4, duration: 1.0, ease: 'power2.inOut' }, 13.4)
    .to(S, { cam: 5, duration: 2.2, ease: 'none' }, 14.4)
    .to(S, { ar: 1, duration: 0.4 }, 14.45)
    .to(S, { scan: 1, duration: 1.3, ease: 'none' }, 14.85);
  const arStep = '#stepAr';
  gsap.set([arStep, '#phone'], { visibility: 'hidden' });
  film.layer(arStep, 14.0, 17.55);
  film.layer('#phone', 13.9, 17.55);
  gsap.set('#phone', { opacity: 0, scale: 0.92 });
  tl.to('#phone', { opacity: 1, scale: 1, duration: 0.5, ease: 'power2.out' }, 13.95);
  fadeUp(film, `${arStep} .chip`, { at: 14.1 });
  revealLines(film, `${arStep} .step__title`, { at: 14.2 });
  fadeUp(film, `${arStep} .step__text`, { at: 14.4 });
  gsap.set('#arRes', { opacity: 0 });
  tl.to('#arRes', { opacity: 1, duration: 0.25 }, 16.2);

  /* ---- AI assistant */
  slideUp(film, { into: '#ai', at: 16.6, dur: 0.9, push: 0 });
  tl.set(['#house', '#steps'], { visibility: 'hidden' }, 17.55);
  revealLines(film, '.ai__title', { at: 17.0 });
  fadeUp(film, '.ai .kicker, .ai__text, .ai__by', { at: 17.2 });
  fadeUp(film, '#chat', { at: 17.2, y: 50 });
  typewriter(film, '#chatQ', { at: 17.8, dur: 1.1 });
  const words = splitWords($('#chatA'));
  gsap.set('#chatA', { opacity: 0 });
  gsap.set(words, { opacity: 0 });
  tl.to('#chatA', { opacity: 1, duration: 0.15 }, 18.95);
  tl.to(words, { opacity: 1, duration: 0.12, stagger: 0.035 }, 19.0);
  fadeUp(film, '#brief', { at: 19.5, y: 30 });
  film.onUpdate(renderWave);
  renderWave(0);

  /* ---- Quote */
  slideUp(film, { into: '#quote', out: '#ai', at: 20.4, dur: 0.9, push: 0.25 });
  revealLines(film, '.quote__title', { at: 20.8 });
  fadeUp(film, '.quote .kicker, .quote__text', { at: 21.0 });
  fadeUp(film, '#doc', { at: 20.9, y: 70, dur: 0.6 });
  ['q1', 'q2', 'q3', 'q4'].forEach((k, i) => nums.to(k, { at: 21.3 + i * 0.18, dur: 0.45 }));
  nums.to(['qSub', 'qVat', 'qTot'], { at: 22.1, dur: 0.6 });
  fadeUp(film, '#send', { at: 22.3 });
  typewriter(film, '#sendSt', { at: 22.5, dur: 0.5 });
  gsap.set('#stamp', { opacity: 0, scale: 1.9, rotation: -9 });
  tl.to('#stamp', { opacity: 1, scale: 1, duration: 0.25, ease: 'back.out(2)' }, 23.05);

  /* ---- Punch list */
  slideIn(film, { into: '#punch', out: '#quote', at: 23.8, dur: 0.85, push: 0.25 });
  revealLines(film, '.punch__title', { at: 24.25 });
  fadeUp(film, '.punch .kicker, .punch__text', { at: 24.4 });
  fadeUp(film, '#plan', { at: 24.2, y: 40 });
  draw(film, '.plan__walls path', { at: 24.4, dur: 0.6, stagger: 0.05 });
  draw(film, '.plan__win path', { at: 24.85, dur: 0.3, stagger: 0.05 });
  fadeUp(film, '.plan__door path, .plan__txt text', { at: 25.0, dur: 0.3, y: 0, stagger: 0.03 });
  gsap.set('.pin', { scale: 0 });
  tl.to('.pin', { scale: 1, duration: 0.3, stagger: 0.08, ease: 'back.out(2.5)' }, 25.1);
  fadeUp(film, '#punchList', { at: 25.0, y: 40 });
  [1, 2, 3, 4].forEach((n, i) => {
    const at = 25.65 + i * 0.3;
    classWindow(film, `.pin[data-n="${n}"]`, 'is-done', at);
    classWindow(film, `#punchList li[data-n="${n}"]`, 'is-done', at);
  });
  const ems = $$('#punchList li em');
  film.onUpdate((t) => ems.forEach((em, i) => {
    const v = t >= 25.65 + i * 0.3 ? 'Løst' : 'Åben';
    if (em.textContent !== v) em.textContent = v;
  }));
  nums.track('pDone', { from: 0, to: 4, at: 25.6, dur: 1.2, ease: 'steps(4)' });
  fadeUp(film, '#report', { at: 26.7, y: 16 });

  /* ---- Reveal: the villa at blue hour → photo → interior → app */
  // while hidden, reset the house: built, no AR, dusk, wide approach
  tl.set(S, { shell: 1, grid: 0, ar: 0, scan: 0, xray: 0, scaf: 0, wire: 0, plan: 0, dusk: 1, cam: 6, glow: 0 }, 26.9);
  film.layer('#house', 26.95, 30.4);
  film.layer('#reveal', 27.2); // on top, but transparent until the photo fades in
  gsap.set('#villaImg, #interiorImg, #revealShade, #revealA, #revealB, #tablet', { opacity: 0 });
  gsap.set('#reveal', { backgroundColor: 'rgba(13,29,69,0)' });
  // punch page lifts away like a sheet of paper over the dusk scene
  tl.fromTo('#punch', { yPercent: 0 }, { yPercent: -100, duration: 0.9, ease: 'power2.in', immediateRender: false }, 27.0);
  tl.set('#punch', { visibility: 'hidden' }, 27.95);
  tl.to(S, { cam: 7, duration: 2.2, ease: 'power2.inOut' }, 27.2)
    .to(S, { glow: 1, duration: 0.9 }, 27.8);
  tl.to('#villaImg', { opacity: 1, duration: 0.7, ease: 'power1.inOut' }, 29.4);
  tl.to('#revealShade', { opacity: 1, duration: 0.6 }, 29.6);
  tl.to('#reveal', { backgroundColor: 'rgba(13,29,69,1)', duration: 0.01 }, 30.1);
  tl.to('#revealA', { opacity: 1, duration: 0.01 }, 29.85);
  revealLines(film, '#revealA .reveal__title', { at: 29.9 });
  fadeUp(film, '#revealA .kicker, #revealA .reveal__text', { at: 30.1 });
  fadeOut(film, '#revealA', { at: 31.0, dur: 0.35, y: -20 });
  gsap.set('#interiorImg', { scale: 1.12 });
  tl.to('#interiorImg', { opacity: 1, duration: 0.7, ease: 'power1.inOut' }, 31.0)
    .to('#interiorImg', { scale: 1, duration: 2.0, ease: 'power1.out' }, 31.0);
  tl.to('#revealB', { opacity: 1, duration: 0.01 }, 31.6);
  revealLines(film, '#revealB .reveal__title', { at: 31.65 });
  fadeUp(film, '#revealB .kicker, #revealB .reveal__text', { at: 31.85 });
  gsap.set('#tablet', { opacity: 0, x: 80 });
  tl.to('#tablet', { opacity: 1, x: 0, duration: 0.7, ease: 'power3.out' }, 31.7);

  /* ---- Trades */
  slideUp(film, { into: '#fag', out: '#reveal', at: 33.0, dur: 0.9, push: 0.3 });
  revealLines(film, '.fag__title', { at: 33.45 });
  fadeUp(film, '.fag .kicker, .fag__text', { at: 33.6 });
  track(film, '#fagTrack', { at: 34.0, dur: 3.0 });

  /* ---- Numbers + sources */
  slideUp(film, { into: '#tal', out: '#fag', at: 37.0, dur: 0.9, push: 0.25 });
  fadeUp(film, '.tal .kicker', { at: 37.4 });
  nums.to(['t45', 't95', 't238', 't16'], { at: 37.45, dur: 0.9 });
  tl.fromTo('#srcMarquee', { xPercent: 4 }, { xPercent: -26, duration: 2.6, ease: 'none' }, 37.0);
  fadeUp(film, '.tal__sec li', { at: 37.9, stagger: 0.06 });

  /* ---- AI agents */
  slideIn(film, { into: '#agents', out: '#tal', at: 39.4, dur: 0.85, push: 0.25 });
  revealLines(film, '.agents__title', { at: 39.85 });
  fadeUp(film, '.agents .kicker, .agents__text', { at: 40.0 });
  fadeUp(film, '.apps li', { at: 40.1, stagger: 0.04, y: 12 });
  fadeUp(film, '#mcp', { at: 39.95, y: 40 });
  typewriter(film, '#mcpUrl', { at: 40.25, dur: 0.6 });
  classWindow(film, '#mcpCopy', 'is-done', 40.95);
  const copyBtn = $('#mcpCopy');
  const copyLabel = (t) => (t >= 40.95 ? 'Kopieret ✓' : 'Kopiér');
  film.onUpdate((t) => { const v = copyLabel(t); if (copyBtn.textContent !== v) copyBtn.textContent = v; });
  // the real button copies the address too (the film only acts it out)
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText('https://app.bygsmart.com/api/mcp');
      copyBtn.textContent = 'Kopieret ✓';
      copyBtn.classList.add('is-done');
    } catch { /* clipboard blocked: the address stays visible to copy by hand */ }
  });

  /* ---- Prices */
  slideUp(film, { into: '#priser', out: '#agents', at: 41.4, dur: 0.9, push: 0.25 });
  revealLines(film, '.priser__title', { at: 41.85 });
  fadeUp(film, '.priser .kicker, .priser__text', { at: 41.95 });
  fadeUp(film, '.plan-c', { at: 42.05, y: 50, stagger: 0.1 });
  fadeUp(film, '.priser__note', { at: 42.5 });

  /* ---- CTA */
  slideIn(film, { into: '#cta', out: '#priser', at: 44.2, dur: 0.85, push: 0.25 });
  gsap.set('.cta__mark', { opacity: 0, scale: 0.6, rotation: -12 });
  tl.to('.cta__mark', { opacity: 1, scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(1.8)' }, 44.75);
  revealLines(film, '.cta__title', { at: 44.85 });
  fadeUp(film, '.cta__text, .cta__btns, .cta__small', { at: 45.1 });

  film.onResize(() => { house.layout(); lastT = -1; frame(); });
  film.start();
  // after the film the page scrolls normally: give the header a solid light state there
  const hdr = $('#hdr'), after = $('#after');
  const onScroll = () => hdr.classList.toggle('is-page', after.getBoundingClientRect().top < 70);
  film.lenis.on('scroll', onScroll);
  onScroll();
  lastT = -1;
  frame();
}
