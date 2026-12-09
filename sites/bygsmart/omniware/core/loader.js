// OMNIWARE preloader: real progress from fonts + images, a minimum on-screen
// time, and a block-grid wipe for the exit.
//
//   const loader = createLoader({ el: '#loader', blocks: '#loaderBlocks', num: '#loaderNum',
//     bar: '#loaderBar', status: '#loaderStatus', statuses: [[0,'Loading'],[1,'Ready']] });
//   await loader.load({ fonts: ['800 40px Inter'], minTime: 1400 });
//   const exit = loader.exit();   // a gsap timeline you can add more to
import { $, $$, loadImages, reducedMotion } from './dom.js';

const { gsap } = window;

export function createLoader({ el, blocks, num, bar, status, statuses = [], cols = [6, 12], onProgress } = {}) {
  const root = $(el);
  const grid = blocks ? $(blocks) : null;
  const numEl = num ? $(num) : null;
  const barEl = bar ? $(bar) : null;
  const statusEl = status ? $(status) : null;
  const prog = { v: 0 };
  let gridCols = 12, gridRows = 8;

  function buildBlocks() {
    if (!grid) return;
    gridCols = window.innerWidth < 760 ? cols[0] : cols[1];
    gridRows = Math.max(4, Math.round(gridCols * window.innerHeight / window.innerWidth));
    grid.style.gridTemplateColumns = `repeat(${gridCols}, 1fr)`;
    grid.style.gridTemplateRows = `repeat(${gridRows}, 1fr)`;
    grid.innerHTML = '<i></i>'.repeat(gridCols * gridRows);
  }
  function draw() {
    const v = prog.v;
    if (numEl) numEl.textContent = Math.round(v * 100);
    if (barEl) barEl.style.transform = `scaleX(${v})`;
    if (statusEl && statuses.length) {
      let s = statuses[0][1];
      statuses.forEach(([at, txt]) => { if (v >= at) s = txt; });
      if (statusEl.textContent !== s) statusEl.textContent = s;
    }
    onProgress?.(v);
  }
  buildBlocks();
  draw();

  return {
    root, prog,
    get grid() { return [gridRows, gridCols]; },
    /** load fonts + every <img> (or `images`) and animate progress; resolves at 100% */
    async load({ fonts = [], images = 'auto', minTime = 1400, extra = [] } = {}) {
      const srcs = images === 'auto' ? [...new Set($$('img').map((i) => i.currentSrc || i.getAttribute('src')).filter(Boolean))] : images;
      const intro = gsap.to(prog, { v: 0.12, duration: 0.6, ease: 'power1.out', onUpdate: draw });
      const jobs = [...fonts.map((f) => document.fonts.load(f).catch(() => {})), ...extra];
      let done = 0;
      const total = jobs.length + srcs.length || 1;
      const tick = () => {
        done += 1;
        intro.kill();
        gsap.to(prog, { v: Math.max(prog.v, (done / total) * 0.94), duration: 0.5, ease: 'power1.out', overwrite: true, onUpdate: draw });
      };
      jobs.forEach((p) => p.then(tick));
      const wait = new Promise((r) => setTimeout(r, reducedMotion() ? 200 : minTime));
      await Promise.all([...jobs, ...loadImages(srcs, tick), wait]);
      await new Promise((res) => gsap.to(prog, { v: 1, duration: 0.5, ease: 'power2.inOut', overwrite: true, onUpdate: draw, onComplete: res }));
    },
    /** exit animation: fade the UI, collapse the block grid, remove the loader */
    exit({ fade = '.loader__ui', from = [0, 1], at = 0.35, onDone } = {}) {
      const x = gsap.timeline({ defaults: { ease: 'power3.out' } });
      if (fade) x.to($$(fade, root), { opacity: 0, duration: 0.35, ease: 'power1.in' }, 0);
      if (grid) {
        x.to(grid.children, {
          scaleY: 0, transformOrigin: '50% 0%', duration: 0.55, ease: 'power3.inOut',
          stagger: { grid: [gridRows, gridCols], from, amount: 0.65 },
        }, at);
      }
      x.add(() => { root.remove(); document.body.classList.remove('is-loading'); onDone?.(); }, at + 1.25);
      return x;
    },
  };
}
