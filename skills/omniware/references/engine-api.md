# OMNIWARE engine API (1.0.0)

Import from the site's own copy: `import { createFilm, slideUp } from '../omniware/index.js';`
3D modules are imported by path: `'../omniware/three/stage.js'`, `camera.js`, `kit.js`.

GSAP, ScrollTrigger and Lenis are classic scripts on `window` (load them before
the module). three.js comes from an importmap:

```html
<script src="omniware/vendor/gsap.min.js"></script>
<script src="omniware/vendor/ScrollTrigger.min.js"></script>
<script src="omniware/vendor/lenis.min.js"></script>
<script type="importmap">{ "imports": {
  "three": "./omniware/vendor/three.module.min.js",
  "three/addons/": "./omniware/vendor/addons/" } }</script>
<script type="module" src="js/main.js"></script>
```

## createFilm(opts) → film

| Option | Default | Meaning |
|---|---|---|
| `length` | required | timeline length in units |
| `unit` | 0.9 | viewport heights of scroll per unit |
| `scroller` | `'#scroller'` | spacer element; its height is set to `length*unit*vh + vh` |
| `labels` | `{}` | `{ name: unit }`; `[data-go="name"]` links scroll there; `film.go('name')` |
| `themes` | null | `[[fromUnit, 'light'], ...]` → `header[data-theme]` |
| `header` | `'#hdr'` | header element for themes and nav |
| `nav` | null | `[[from, to, 'name'], ...]` → `[data-go="name"].is-on` (first match wins) |
| `navSelector` | `'[data-go]'` | |
| `lenis` | `{}` | extra Lenis options (default lerp 0.085, wheelMultiplier 0.9) |

| Member | |
|---|---|
| `film.tl` | the master `gsap.timeline` (paused, ease none, duration 1). Position tweens in units: `film.tl.to(x, {...}, 12.4)` |
| `film.t` | current position in units |
| `film.layer(el, from, to?)` | `visibility: visible` at `from`, hidden at `to` |
| `film.onUpdate(fn(t))` | runs on every timeline update (after themes and nav) |
| `film.onResize(fn)` | debounced, before `ScrollTrigger.refresh()` |
| `film.between(a, b)` | `a <= t < b` |
| `film.go(label or unit, {duration})` | smooth scroll; duration scales with distance (1.2 to 4 s). Calls in the first 450 ms after `start()` are deferred (ScrollTrigger's first refresh would cancel them) |
| `film.jump(label or unit)` | instant (tests, `?t=` in the URL) |
| `film.scrollFor(label or unit)` | the scroll position in px |
| `film.now()` | clock in seconds for idle motion; frozen by `film.freeze(sec)` for screenshots |
| `film.start()` | pads the timeline to `length`, creates the ScrollTrigger, binds nav clicks, starts Lenis, honours `?t=`. Call once, last |
| `film.lenis`, `film.st`, `film.ready` | Lenis instance, ScrollTrigger, started flag |
| `window.__film` | the film, for debugging and `shoot.mjs` |

## Transitions (`core/transitions.js`)

All take `film` first, set their start state immediately and add tweens at `at`.

| Function | Options (defaults) | Effect |
|---|---|---|
| `slideUp(film, {out, into, at, dur=0.9, push=1, ease='none'})` | | `into` rises from yPercent 100; `out` is pushed up by `push*100%` and hidden after |
| `slideIn(film, {into, out, at, dur=0.85, from='right', push=0.25, ease='power1.inOut'})` | | sideways page change with parallax on the old page |
| `wipe(film, el, {at, dur=0.6, slant=15, ease, then})` | returns unit when fully covered | slanted band wipes across; swap layers under it |
| `clipReveal(film, el, {at, dur=0.7, from='bottom'})` | | un-clip from a side |
| `crossfade(film, frames, {times, fade=0.6})` | | stack of frames, each fades in at `times[i]` |
| `revealLines(film, el, {at, dur=0.55, stagger=0.09, ease='power3.out'})` | returns line spans | headline lines rise out of masks; lines come from `<br>` |
| `hideLines(film, el, {at, dur=0.4, stagger=0.05})` | | lines leave upwards |
| `fadeUp(film, el, {at, dur=0.45, y=24, stagger=0.08})` | | fade and rise in |
| `fadeOut(film, el, {at, dur=0.35, y=-16})` | | fade out and drift |
| `prepDraw(el)` | returns paths | dasharray/offset set up for stroke drawing |
| `draw(film, el, {at, dur=0.8, stagger=0.06})` | | SVG strokes draw in |
| `zoom(film, el, {at, dur=1, from=1.25, to=1, origin})` | | scale photos/frames |
| `track(film, el, {at, dur, pad=0})` | | horizontal track moves its whole `scrollWidth` past the viewport |
| `typewriter(film, el, {at, dur=1})` | | text appears character by character (scrubbable) |
| `classWindow(film, el, cls, from, to=Infinity)` | | toggles a class while `from <= t < to` (states like `is-done`, `is-copied`) |

## createNumbers(film, finals, {locale='en-US', from=0, root}) (`core/numbers.js`)

```html
<b data-count="qTot" data-format="thousands">0</b>
```
```js
const nums = createNumbers(film, { qTot: 157050, cRes: { to: 14.8, format: '1dp' } }, { locale: 'da-DK' });
nums.to(['qTot'], { at: 22.1, dur: 0.6 });            // tween to finals
nums.track('week', { from: 18, to: 31, at: 8.8, dur: 4 }); // a scrubbed value
```
Formats: `int`, `pad2`, `pad3`, `1dp`, `2dp`, `thousands`, `kr`. DOM is written
once per update and only when the string changes.

## createLoader({el, blocks, num, bar, status, statuses, cols=[6,12], onProgress}) (`core/loader.js`)

- `await loader.load({fonts: ['800 40px Inter'], images: 'auto', minTime: 1400, extra: []})`:
  real progress from fonts and every `<img>`, never under `minTime` (200 ms
  with reduced motion). `?fast` in the URL: pass `minTime: 0` for tests.
- `loader.exit({fade: '.loader__ui', from: [0,1], at: 0.35, onDone})`: fades the
  UI, collapses the block grid (stagger from a corner) and removes the loader;
  returns a timeline you can add the hero intro to. Build the film in `onDone`.
- `onProgress(v)` lets you drive your own loader art (BYG SMART draws its logo).

## createHotspots({container, image:{w,h}, spots, onEnter, onLeave, onClick, box}) (`core/hotspots.js`)

Buttons over an `object-fit: cover` image at image fractions (`u0,v0,u1,v1`),
re-laid out on resize (`hs.layout()` in `film.onResize`). `hs.live(on)` enables
pointer events only while the scene is on screen; `hs.center(id)`, `hs.setHot(id)`.
`coverMap(imgW, imgH, u, v, W, H)` maps an image fraction to viewport pixels.

## DOM helpers (`core/dom.js`)

`$`, `$$` (accept selectors, elements or arrays), `clamp`, `lerp`, `pad`,
`reducedMotion()`, `onResize(fn, wait=150)`, `splitLines(el)` (idempotent),
`loadImages(srcs, onEach)`.

## 3D: createStage(canvas, opts) (`three/stage.js`)

Returns `{renderer, scene, camera, sun, hemi, size, shadowGround(opts), resize(), render()}`.

| Option | Default |
|---|---|
| `fov, near, far` | 30, 0.1, 900 |
| `background` | `'#e8ebee'` (fog colour: match the CSS behind the canvas) |
| `fog` | `[60, 300]` or null |
| `exposure` | 1 (ACES filmic tone mapping, sRGB output) |
| `shadows`, `shadowBox` | true, 14 (half-size of the sun's shadow frustum) |
| `sun` | `{color, intensity: 2.6, position: [14,28,20]}` |
| `hemi` | `{sky, ground, intensity: 1.2}` |
| `env`, `envIntensity` | procedural PMREM softbox environment, 0.55 (`env: false` to skip) |
| `maxPixelRatio` | 2 |

The canvas is transparent: the page background shows through. `shadowGround()`
adds a shadow-only floor.

## 3D: camera (`three/camera.js`)

- `orbit(center, r, azDeg, elDeg, out)`: azimuth 0 = +z, elevation up.
- `project(v3, camera, W, H)` → `{x, y, behind}` in CSS px (for DOM labels).
- `fitToRect({rect, worldHeight, facePoint, fov})`: place a camera so a face lands on a DOM rect.
- `distanceForHeight`, `distanceForWidth`, `lensShiftFor`, `applyLens(camera, shiftY, shiftX)`.
- `path(points, looks)` → `sample(t)` along centripetal Catmull-Rom curves.
- `rotateAbout(obj, pivot, axis, angle)`.

## 3D: kit (`three/kit.js`)

`clamp01`, `lerp`, `span(t, a, b)` (progress through a window), `ease.io/out/in/back`,
`mulberry(seed)` (seeded random), `makeCanvas`, `canvasTexture(renderer, w, h, draw, {repeat})`,
`glowTexture`, `strutMesh(segments, thickness, material)` (one InstancedMesh for
scaffolds and lattices), `cable(radius, material)` (`.userData.set(a, b)`),
`lines(pairs, {color, opacity})`, `outline(geometry, {color, opacity, threshold})`,
`grow(mesh, k)`, `fade(root, opacity)` (fades every material, toggles only `root.visible`).

## Tools

```bash
node sites/_omniware/tools/new-site.mjs <slug> "Name"     # scaffold
node sites/_omniware/tools/sync-engine.mjs sites/<slug>   # copy engine into site
node sites/_omniware/tools/shoot.mjs sites/<slug> --t every:1 --sheet --freeze --query fast
     # --t list|all|every:N (labels allowed)  --mobile  --w --h  --scale 2  --out dir  --wait ms
node sites/_omniware/tools/record.mjs sites/<slug> /tmp/film --speed 0.5 --fps 24 # MP4 preview (--mobile)
python3 sites/_omniware/tools/fit-camera.py pairs.json    # camera that matches a photo
```

`shoot.mjs` serves the site itself, launches Chromium with SwiftShader WebGL,
jumps the film to each unit, writes `t-<unit>.png` and `sheet.png`, and
collects console errors, page errors and failed requests into `errors.txt`
(the first 20 are printed). Read that line after every run: `errors: none`.
