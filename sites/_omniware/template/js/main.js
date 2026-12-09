// __NAME__ — an OMNIWARE scroll film. Storyboard (units):
//   0–2  hero (3D object turns, headline exits)   2–6  horizontal track
//   6–8  numbers slide up, counters, line draws   8–10 CTA slides in
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { createFilm, createLoader, createNumbers, revealLines, slideUp, slideIn, track, draw, fadeOut, $ } from '../omniware/index.js';
import { createStage } from '../omniware/three/stage.js';

const { gsap } = window;
const LENGTH = 10;

// 3D: one object, its state driven by S (tweened on the film)
const stage = createStage($('#stage'), { background: '#eef1f5', fov: 32 });
const S = { spin: 0, lift: 0 };
const cube = new THREE.Mesh(new RoundedBoxGeometry(2, 2, 2, 6, 0.28), new THREE.MeshStandardMaterial({ color: '#2f5bff', roughness: 0.32, metalness: 0.1 }));
cube.castShadow = true;
cube.position.set(2.4, 1.4, 0);
stage.scene.add(cube);
stage.shadowGround({ opacity: 0.18 });
stage.camera.position.set(0, 2.2, 11);
stage.camera.lookAt(0.8, 1.2, 0);
function render3d() {
  cube.rotation.set(0.5 + S.spin * 0.6, 0.6 + S.spin * Math.PI * 1.5, 0);
  cube.position.y = 1.4 + S.lift * 6;
  stage.render();
}

const loader = createLoader({ el: '#loader', blocks: '#loaderBlocks', num: '#loaderNum', bar: '#loaderBar', status: '#loaderStatus',
  statuses: [[0, 'Loading'], [0.5, 'Composing'], [1, 'Ready']] });

(async () => {
  await loader.load({ minTime: new URLSearchParams(location.search).has('fast') ? 0 : 1200 });
  render3d();
  loader.exit({ fade: '.ld-num, .ld-status, .ld-bar, .ld-word', onDone: buildFilm });
})();

function buildFilm() {
  const film = createFilm({
    length: LENGTH,
    labels: { top: 0, work: 2.6, numbers: 7, contact: LENGTH },
    themes: [[0, 'light'], [1.9, 'dark'], [6.4, 'light'], [8.4, 'dark']],
    nav: [[2, 6, 'work'], [6, 8, 'numbers'], [8.4, 99, 'contact']],
  });
  const { tl } = film;

  // hero -> work
  tl.to(S, { spin: 1, duration: 2 }, 0).to(S, { lift: 1, duration: 1.2, ease: 'power2.in' }, 1);
  fadeOut(film, '.hero__title, .hero__lede', { at: 0.2, dur: 0.6 });
  slideUp(film, { out: '#hero', into: '#work', at: 1.2, dur: 0.9, push: 0.3 });
  track(film, '#track', { at: 2.2, dur: 3.6 });

  // numbers
  slideUp(film, { out: '#work', into: '#numbers', at: 6, dur: 0.9 });
  revealLines(film, '.numbers__title', { at: 6.5 });
  createNumbers(film, { scenes: 4, units: LENGTH, fps: 60 }).to(['scenes', 'units', 'fps'], { at: 6.7, dur: 0.9 });
  draw(film, '.numbers__line path', { at: 6.8, dur: 1 });

  // CTA
  slideIn(film, { out: '#numbers', into: '#contact', at: 8.3, dur: 0.85 });
  revealLines(film, '.cta__title', { at: 8.8 });

  film.onUpdate((t) => { if (t < 2.2) render3d(); });
  film.onResize(() => { stage.resize(); render3d(); });
  film.start();
}
