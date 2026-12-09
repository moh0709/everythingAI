# QA checklist

A film is done when every frame holds up, not when the code runs. Look at the
screenshots yourself at full size; the contact sheet is only an index.

## Commands

```bash
S=sites/my-brand
node sites/_omniware/tools/shoot.mjs $S --t every:1 --sheet --freeze --query fast --out /tmp/shots/d
node sites/_omniware/tools/shoot.mjs $S --t every:1 --sheet --freeze --query fast --mobile --out /tmp/shots/m
node sites/_omniware/tools/shoot.mjs $S --t 0,27.2,29.6 --w 2560 --h 1080 --query fast   # ultra-wide
node sites/_omniware/tools/shoot.mjs $S --t every:1 --w 1280 --h 600 --query fast --sheet  # short laptop
node sites/_omniware/tools/shoot.mjs $S --t every:1 --w 1366 --h 657 --query fast --sheet  # 1366x768 minus browser chrome
node sites/_omniware/tools/shoot.mjs $S --t 12.5,12.75,13,13.25 --query fast            # a transition, finely
```

For interaction, write a short Playwright script (load `playwright` with
`createRequire(import.meta.url)('playwright')`; an ESM import fails here) that
clicks nav links, wheels with `page.mouse.wheel`, and reads `window.__film.t`.
Launch Chromium with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`
so WebGL works headless.

## Every frame

- [ ] Nothing overlaps unintentionally (copy over 3D, cards over headlines, labels over cards).
- [ ] Headlines wrap as designed (count the lines at 1440, 1280, 390).
- [ ] No half-visible element parked at an edge (a translate that did not finish).
- [ ] The incoming scene is ready before the outgoing one disappears (no empty frame).
- [ ] Header readable on every theme (light, dark, over photos, over the after-content).
- [ ] Numbers are final when the scene is fully on screen, and they add up.
- [ ] 3D: no z-fighting, no floating objects, shadows present, nothing under the ground.
- [ ] Labels on 3D points sit on their points and hide when their point is behind the camera.

## Short desktop screens (600 to 860 px tall)

Real laptop viewports are shorter than their screens: 1280x720 leaves about
600 px, 1366x768 about 657 px, a MacBook Air about 790 px. Design for 900 px,
then add `@media (min-width: 761px) and (max-height: 860px)` (tighter titles
with `min(var(--h2), 7vh)`, smaller paddings) and `(max-height: 720px)` (hide
secondary rows and stats) blocks.

- [ ] Every card, document and device mockup ends above the bottom edge at 1280x600.
- [ ] Device mockups are sized by height too: `width: min(300px, 26vw, calc((100vh - 150px) * <aspect>))`.
- [ ] Absolute decorations (stamps, badges) still clear the content they sit next to once the panel is compacted.

## Mobile (390 x 844)

- [ ] Every scene re-laid out, not shrunk: stacked copy and card, readable 15 px+ body.
- [ ] 3D pulled back for portrait; nothing important cropped by the screen edge.
- [ ] Decorative labels and secondary cards hidden where they crowd.
- [ ] Tap targets 44 px; nav reachable (burger or bottom bar).

## Interaction

- [ ] Every nav link scrolls to its label and becomes `is-on` there.
- [ ] A nav click right after load works (the engine defers `go()` for 450 ms).
- [ ] Wheel and trackpad scroll through scene changes without jumps.
- [ ] Scrolling back reverses every scene exactly (shoot the same unit forwards and backwards).
- [ ] `?t=<label>` opens at that point.
- [ ] Buttons and links inside the film work while visible and are not clickable while hidden.
- [ ] FAQ opens and closes; footer links work; the header switches to its page state over the after-content.
- [ ] Reduced motion: loader short, no smoothing, nothing essential depends on motion.

## Content

- [ ] Every fact from the old site is present or deliberately dropped (list which).
- [ ] Prices, plans, contact details, legal footer correct.
- [ ] Example numbers consistent (sums, VAT, units, areas: BBR 141 m² → calculator 141 m²).
- [ ] Language consistent; no placeholder text; spelling in the site's language.
- [ ] `<title>`, meta description, Open Graph image, `lang`, favicon.
- [ ] FAQ and key copy are real text in the HTML (indexable), not only drawn in canvas.

## Ship

- [ ] Console: zero errors (SwiftShader GPU-stall `ReadPixels` warnings are fine).
- [ ] `sync-engine.mjs` run; the site works from its own folder (no `../_omniware` paths).
- [ ] Every asset referenced; no unused files published; total weight noted.
- [ ] Committed and pushed; artifact published without `.shots/`.

## Pitfalls that already cost hours

| Symptom | Cause | Fix |
|---|---|---|
| Parts of the WebGL canvas vanish under a panel | some compositors skip drawing a canvas under a fully opaque layer | give that panel a 99.6% alpha background, e.g. `rgba(24,25,28,.996)` |
| A child mesh shows when it should not (slab underground, AR dots) | an older `fade()` set `.visible` on every child | `fade()` now toggles only the root; set child visibility after calling it |
| An image is stretched | the HTML `height` attribute applies without `height: auto` | the engine reset has `img { height: auto }`; keep it if you override |
| Double bezel around a device screenshot | CSS frame around an image that already has one | no CSS frame; transparent corners; `drop-shadow` |
| The first nav click does nothing | ScrollTrigger's first refresh cancels the Lenis animation | fixed in `film.go()` (waits 450 ms after start) |
| Header invisible over the FAQ | dark theme still active after the film | `.hdr.is-page` toggled from the after-content's position |
| Hero title wraps to three lines | `h1` too large for the copy column | `clamp()` the size and widen the column; test 1280 and 1440 |
| A layer is hidden too early | a transition with `out:` on a layer that another scene still needs | use `film.layer(el, from)` and hide the old one yourself at the right unit |
| A slide-in ends at a strange offset | GSAP percentage translates (`xPercent`) combined with CSS `translate` | keep CSS `translate` for centring and GSAP `xPercent/yPercent` for motion, or use one system |
| A hidden frame steals clicks | `opacity: 0` keeps pointer events | `pointer-events: none` on hidden frames; use visibility windows |
| State is wrong after scrolling back | an `onComplete` callback changed classes or text | use `classWindow` or `film.onUpdate` (both reverse) |
| A tween starts from the wrong value | the timeline was built before the intro finished | build the film in the intro's `onComplete` |
| A 3D render does not line up with the photo on some screens | the CSS `object-position` and the pose's `coverX` differ | use one number for both; verify at 16:9, 21:9 and portrait |
| Camera fit puts the eye underground or picks a huge fov | unconstrained least squares | constrain `camHeight` and `fov` in `fit-camera.py` |
| Cards run off the bottom on laptops | layouts checked only at 1440x900 | short-screen media queries; shoot at 1280x600 and 1366x657 |
| A marker label covers a header value at the end of a chart | label placed above the line, header value right-aligned | hang the label below the chart |
| The camera flies into a room and shows a white wall | near plane inside a wall | render the room as a separate scene in a device (scissor viewport) |
