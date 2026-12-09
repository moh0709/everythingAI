# Scene recipes

Proven patterns from `sites/bygsmart/js/main.js` and `sites/nordik-construction/`.
Every one is scrubbable: scroll back and it reverses.

## Loader → hero intro → film

The intro plays once on a free-running timeline, then the film is built, so the
film records the hero in its final state.

```js
await loader.load({ fonts: ['800 40px Inter'], minTime: q.has('fast') ? 0 : 1500 });
const heroLines = splitLines('.hero__title');
gsap.set(heroLines, { yPercent: 105 });
gsap.set('.hero__lede, .hero__cta', { opacity: 0, y: 18 });
const intro = gsap.timeline({ paused: true, onComplete: () => { introOn = false; buildFilm(); } });
intro.to(S, { intro: 1, duration: 1.2, ease: 'power2.out' }, 0)          // 3D draws itself
     .to(heroLines, { yPercent: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out' }, 0.5)
     .to('.hero__lede, .hero__cta', { opacity: 1, y: 0, duration: 0.6, stagger: 0.07 }, 0.8);
loader.exit({ onDone: () => intro.timeScale(q.has('fast') || q.has('t') ? 40 : 1).play() });
```

A custom loader mark can draw with real progress:
`createLoader({ ..., onProgress: (v) => paths.forEach((p, i) => p.style.strokeDashoffset = len[i] * (1 - v)) })`.

## Hero exit into the first scene

```js
hideLines(film, '.hero__title', { at: 0.25, dur: 0.45 });
fadeOut(film, '.hero__lede, .hero__cta', { at: 0.15, dur: 0.4 });
film.tl.set('#hero', { visibility: 'hidden' }, 1.0);
film.tl.to(S, { cam: 1, duration: 1.4, ease: 'power1.inOut' }, 0.3); // camera moves while copy leaves
```

## Step panel over a persistent 3D scene

A side panel (chip, title, text, card) per step while the 3D object keeps
transforming behind it. Panels are absolutely positioned siblings inside one
`#steps` layer.

```js
const el = '#stepBbr';
gsap.set(el, { visibility: 'hidden' });
film.layer(el, 1.3, 4.3);
fadeUp(film, `${el} .chip`, { at: 1.35 });
revealLines(film, `${el} .step__title`, { at: 1.45 });
fadeUp(film, `${el} .step__text`, { at: 1.65 });
fadeUp(film, `${el} .card`, { at: 1.8, y: 40 });
typewriter(film, '#bbrAddr', { at: 2.05, dur: 0.7 });           // input being typed
fadeUp(film, `${el} .rows div`, { at: 2.75, dur: 0.3, y: 10, stagger: 0.07 }); // data arrives
fadeOut(film, el, { at: 3.95, dur: 0.35, y: -30 });
```

## Counters (calculator, KPIs, quote totals)

```js
const nums = createNumbers(film, { cRes: { to: 14.8, format: '1dp' }, qTot: 157050 }, { locale: 'da-DK' });
['q1', 'q2', 'q3', 'q4'].forEach((k, i) => nums.to(k, { at: 21.3 + i * 0.18, dur: 0.45 })); // line by line
nums.to(['qSub', 'qVat', 'qTot'], { at: 22.1, dur: 0.6 });
nums.track('pDone', { from: 0, to: 4, at: 25.6, dur: 1.2, ease: 'steps(4)' }); // 0/4 → 4/4 in steps
```
Make the example numbers add up (sum, VAT, total). People check.

## Data-driven Gantt (or any progress chart)

Build the DOM from data once; drive it with one scrubbed value.

```js
const G = { week: 18 };
function renderGantt() {
  TASKS.forEach(([, a, b], i) => {
    const k = clamp((G.week - a) / (b - a));
    fills[i].style.transform = `scaleX(${k.toFixed(3)})`;
    rows[i].classList.toggle('is-done', k >= 1);
  });
  today.style.left = `calc(var(--lab) + (100% - var(--lab)) * ${((G.week - 18) / 14).toFixed(4)})`;
  weekNum.textContent = Math.floor(G.week);
}
film.tl.to(G, { week: 31, duration: 4, ease: 'none', onUpdate: renderGantt }, 8.8);
```
Run it in parallel with the 3D build so the chart and the object tell the same time.

## Chat / AI answer

```js
typewriter(film, '#chatQ', { at: 17.8, dur: 1.1 });   // the question is typed
const words = splitWords($('#chatA'));                // wrap each word, keep <b>
gsap.set(words, { opacity: 0 });
film.tl.to(words, { opacity: 1, duration: 0.12, stagger: 0.035 }, 19.0); // answer streams in
film.onUpdate(renderWave);                            // voice waveform from t (sin of t)
```
`splitWords` lives in BYG SMART `main.js`: copy it (it walks text nodes and keeps inline markup).

## Document with a stamp (quote, contract, certificate)

```js
fadeUp(film, '#doc', { at: 20.9, y: 70, dur: 0.6 });
gsap.set('#stamp', { opacity: 0, scale: 1.9, rotation: -9 });
film.tl.to('#stamp', { opacity: 1, scale: 1, duration: 0.25, ease: 'back.out(2)' }, 23.05);
```

## Plan with pins that resolve (punch list, map, checklist)

```js
draw(film, '.plan__walls path', { at: 24.4, dur: 0.6, stagger: 0.05 });  // SVG plan draws
gsap.set('.pin', { scale: 0 });
film.tl.to('.pin', { scale: 1, duration: 0.3, stagger: 0.08, ease: 'back.out(2.5)' }, 25.1);
[1, 2, 3, 4].forEach((n, i) => {
  const at = 25.65 + i * 0.3;
  classWindow(film, `.pin[data-n="${n}"]`, 'is-done', at);     // CSS turns it green
  classWindow(film, `#list li[data-n="${n}"]`, 'is-done', at);
});
film.onUpdate((t) => ems.forEach((em, i) => {                  // text that depends on t
  const v = t >= 25.65 + i * 0.3 ? 'Løst' : 'Åben';
  if (em.textContent !== v) em.textContent = v;
}));
```
State changes that are not tweens (classes, text) go through `classWindow` or
`onUpdate`, never through `onComplete` callbacks: callbacks do not reverse.

## Page changes

```js
slideUp(film, { into: '#quote', out: '#ai', at: 20.4, dur: 0.9, push: 0.25 }); // vertical, parallax
slideIn(film, { into: '#punch', out: '#quote', at: 23.8, dur: 0.85, push: 0.25 }); // sideways
slideUp(film, { into: '#ai', at: 16.6, dur: 0.9, push: 0 });  // cover a 3D scene, then hide it:
film.tl.set(['#house', '#steps'], { visibility: 'hidden' }, 17.55);
```
Alternate vertical and sideways changes; use a lift-away (`yPercent: -100` on the
old page with `fromTo` and `immediateRender: false`) to uncover a scene that was
waiting underneath.

## Uncover, dissolve 3D into a photo, then an interior

```js
film.tl.set(S, { shell: 1, ar: 0, dusk: 1, cam: 6 }, 26.9);  // reset 3D while it is covered
film.layer('#house', 26.95, 30.4);
film.layer('#reveal', 27.2);                                 // transparent until the photo fades in
film.tl.fromTo('#punch', { yPercent: 0 }, { yPercent: -100, duration: 0.9, ease: 'power2.in', immediateRender: false }, 27.0);
film.tl.to(S, { cam: 7, duration: 2.2, ease: 'power2.inOut' }, 27.2); // fly to the photo-matched pose
film.tl.to('#villaImg', { opacity: 1, duration: 0.7 }, 29.4);          // the render becomes the photo
gsap.set('#interiorImg', { scale: 1.12 });
film.tl.to('#interiorImg', { opacity: 1, duration: 0.7 }, 31.0).to('#interiorImg', { scale: 1, duration: 2 }, 31.0);
```
Needs the photo-matched camera from `three-recipes.md`.

## Horizontal track

```js
slideUp(film, { into: '#fag', out: '#reveal', at: 33.0, dur: 0.9, push: 0.3 });
track(film, '#fagTrack', { at: 34.0, dur: 3.0 });   // .track is a flex row of cards
```

## Numbers with a source marquee

```js
nums.to(['t45', 't95', 't238', 't16'], { at: 37.45, dur: 0.9 });
film.tl.fromTo('#srcMarquee', { xPercent: 4 }, { xPercent: -26, duration: 2.6, ease: 'none' }, 37.0);
```
A scrubbed marquee moves with the scroll, which reads better than an endless CSS loop.

## Copy-to-clipboard moment (developer/API scene)

```js
typewriter(film, '#mcpUrl', { at: 40.25, dur: 0.6 });
classWindow(film, '#mcpCopy', 'is-done', 40.95);
```
Keep the real button working too (a click handler that copies).

## Pricing and CTA

```js
slideUp(film, { into: '#priser', out: '#agents', at: 41.4 });
fadeUp(film, '.plan-c', { at: 42.05, y: 50, stagger: 0.1 });
slideIn(film, { into: '#cta', out: '#priser', at: 44.2 });
revealLines(film, '.cta__title', { at: 44.85 });
```

## After the film: FAQ and footer in normal flow

```html
<div class="film">…layers…</div>
<div id="scroller" class="scroller"></div>
<div class="after" id="after">…FAQ (details/summary), footer…</div>
```
```css
.after { position: relative; z-index: 30; background: #fff; }
.hdr.is-page[data-theme] { color: var(--ink); background: rgb(255 255 255 / .9); backdrop-filter: blur(12px); }
```
```js
const onScroll = () => hdr.classList.toggle('is-page', after.getBoundingClientRect().top < 70);
film.lenis.on('scroll', onScroll);
```
Without the `is-page` state, a dark-theme header turns invisible over the white FAQ.

## Idle motion

Use `film.now()` (not `performance.now()`) for swinging, breathing and pulses so
`shoot.mjs --freeze` gives deterministic frames. Only render idle motion while
its scene is visible.
