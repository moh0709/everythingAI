---
name: omniware
description: OMNIWARE Website Design Engine. Build a cinematic "scroll film" website (one fixed stage, one master GSAP timeline scrubbed by the scroll, optional procedural three.js scenes, generated imagery) for any brand or concept, then verify it frame by frame and publish it. Use when asked for an award-level, Apple/agency-style scroll site, a homepage that "tells the product as a film", a 3D product story, or "build it like NORDIK / BYG SMART".
version: 1.0.0
owner: moh0709
applies_to:
  - moh0709/everythingAI
  - sites/_omniware (engine, template, tools)
  - any site built under sites/<slug>/
---

# OMNIWARE Website Design Engine

OMNIWARE turns a website into a **scroll film**. Instead of stacked sections that
scroll past, the page is a fixed stage on which scenes enter, transform and leave,
all driven by **one master GSAP timeline measured in units** that ScrollTrigger
scrubs with the scroll (Lenis smooths the wheel). Scrolling backwards reverses
everything perfectly, because nothing is triggered: every pixel is a pure
function of the timeline position `t`.

Reference builds in this repo:

| Site | What it shows |
|---|---|
| `sites/nordik-construction/` | The first film: 3D crane, container, truck, portal, AI imagery, 37 units |
| `sites/bygsmart/` | The full engine: 46 units, 14 scenes, a procedural 3D house built on scroll, Gantt, AR scan rendered inside a phone, AI chat, quote, punch list, a 3D render that dissolves into a photo, horizontal track, counters, pricing, CTA, then normal-flow FAQ and footer |

Engine: `sites/_omniware/omniware/` (vanilla ES modules, GSAP, ScrollTrigger,
Lenis and three.js r187 vendored, no build step).

## When to use

- The person wants a homepage or landing page with "wow": a product told as a
  sequence, 3D that reacts to scroll, a brand film.
- There is a product, place or process with a strong visual arc (build, assemble,
  reveal, before/after, journey).

Do not use it for content-heavy sites (docs, blogs, shops with many pages). Keep
those as normal pages; a film can be their homepage only, with the rest of the
site linked from the nav, FAQ and footer.

## The workflow (summary)

Full detail: `references/workflow.md`. Never skip phase 1 or phase 6.

1. **Research and harvest.** Read the brand's current site, product and claims
   (WebFetch, or the web-fetch agent). Collect real copy, numbers, prices, FAQ,
   features, legal footer. Note what the visuals are (photos, screenshots, logo).
   A replacement site must keep every fact the old one had, unless it is wrong:
   check arithmetic in examples and flag mismatches to the person.
2. **Storyboard in units.** Write the film as a table of scenes with unit ranges
   before any code: `references/storyboard-template.md`. One unit is `unit`
   viewport heights of scroll (0.8 to 0.9 is right). 30 to 50 units for a full
   homepage, 8 to 15 for a landing page.
3. **Assets.** Decide per scene: procedural 3D, generated image, real photo or
   screenshot, or pure DOM/SVG. Generate images in one batch with a style lock
   (`references/assets.md`). Convert to WebP, keep the hero under 300 kB.
4. **Scaffold.** `node sites/_omniware/tools/new-site.mjs <slug> "Name"` copies
   the template and the engine. Write `index.html` (one `<section class="layer">`
   per scene), `css/site.css` (theme), `js/main.js` (the storyboard as code).
5. **Build scene by scene** with `references/scene-recipes.md` and
   `references/engine-api.md`. 3D: `references/three-recipes.md`.
6. **Verify like a film editor.** `tools/shoot.mjs` screenshots any set of units
   on desktop and mobile and writes a contact sheet; look at every frame, fix,
   reshoot. Then test interaction (nav, wheel, links, after-content).
   `references/qa-checklist.md` lists the checks and the known pitfalls.
7. **Ship.** `tools/sync-engine.mjs sites/<slug>` (the site carries its own copy
   of the engine), commit, push, render a preview video (`tools/record.mjs`),
   and report: what was built, what was verified, what needs a real device,
   anything in the old content that was wrong. Concept sites with a placeholder
   brand can be published as an artifact (all files, not `.shots`); a site
   carrying a real organization's name and branding is delivered as files and
   video for the person to deploy on their own domain.

## Core rules

- **One timeline.** Every visual change hangs off `film.tl` at a unit position,
  or reads `film.t` in `film.onUpdate`. No IntersectionObserver, no scroll
  listeners, no independent ScrollTriggers.
- **Build the timeline after the intro.** GSAP records start values on first
  render; the loader exit and hero intro run first, then `buildFilm()`, then
  `film.start()` last.
- **Helpers set their own start state** (`gsap.set`) and add `.to()` tweens.
  Call them in storyboard order; never `gsap.from()` on the film.
- **State objects drive 3D.** Keep a plain object (`S = { walls: 0, roof: 0, cam: 0 }`),
  tween its keys on the timeline, and render from it. The renderer never knows
  about scroll.
- **Visibility windows.** Every layer is `visibility: hidden` until
  `film.layer(el, from, to)` shows it; hidden layers cost nothing to composite.
- **Render 3D only when needed**: in a `gsap.ticker` callback, only while `t`
  changed and the 3D layer is visible (see three-recipes, "Render loop").
- **Content after the film** (FAQ, footer, legal) goes in normal flow after the
  `#scroller`, with a higher z-index, so it scrolls in naturally and stays
  indexable and accessible.
- **Real copy, real numbers.** Never invent statistics or testimonials for a real
  brand. If the source has an error, fix it consistently and tell the person.
- **Mobile is a first-class cut**, not a shrink: re-layout scenes under 760 px,
  pull 3D cameras back for portrait (`r *= clamp(0.85 / aspect, 1, 2.1)`), and
  shoot every frame at 390 x 844.

## Files

```
sites/_omniware/
  omniware/            engine runtime (copied into each site by sync-engine)
    core/film.js       createFilm: the timeline, scroll, labels, themes, nav, go/jump
    core/transitions.js slideUp, slideIn, wipe, clipReveal, crossfade, revealLines,
                       hideLines, fadeUp, fadeOut, prepDraw, draw, zoom, track,
                       typewriter, classWindow
    core/numbers.js    createNumbers: data-count counters, locale formats
    core/loader.js     createLoader: real progress, block-grid exit
    core/hotspots.js   createHotspots: clickable regions on cover images
    core/dom.js        $, $$, clamp, lerp, splitLines, loadImages, onResize
    three/stage.js     createStage: renderer, lights, env map, shadow ground
    three/camera.js    orbit, project, fitToRect, path, applyLens, rotateAbout
    three/kit.js       canvasTexture, strutMesh, cable, lines, outline, grow, fade, span, ease
    omniware.css       base film CSS (.film, .layer, .ln/.lni, .track, loader)
  template/            starter site (index.html, css/site.css, js/main.js)
  tools/new-site.mjs   scaffold a site
  tools/sync-engine.mjs copy the engine into a site
  tools/shoot.mjs      screenshots at units, contact sheet, JS error report
  tools/record.mjs     render the film to an MP4 preview, frame by frame
  tools/fit-camera.py  fit a 3D camera to a photo (for render-to-photo dissolves)
```

## References

- `references/workflow.md`: the seven phases in detail, with commands
- `references/storyboard-template.md`: the storyboard table and a worked example
- `references/engine-api.md`: every engine function and its options
- `references/scene-recipes.md`: proven scene patterns with code
- `references/three-recipes.md`: procedural 3D, build-up effects, photo-matched
  cameras, a second scene inside a DOM element, render loop, labels
- `references/assets.md`: image generation (Higgsfield), style lock, costs, WebP
- `references/qa-checklist.md`: what to check before shipping, and the pitfalls
  that already cost hours
