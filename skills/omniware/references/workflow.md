# OMNIWARE workflow

Seven phases. Each ends with something you can show.

## 1. Research and harvest

Goal: a content inventory, so the film says everything the brand needs to say.

- Fetch the current site (home, product/feature pages, pricing, FAQ, about,
  contact, legal). For a replacement, list every section of the old homepage
  and decide where each fact lands in the film or in the after-content.
- Extract: positioning line, 3 to 6 product steps or features, proof numbers
  (with their sources), prices and plans, FAQ, CTA wording, contact and legal
  details, logo and brand colours, any app screenshots.
- Check the facts. Example from BYG SMART: the old quote example listed
  14.500 + 62.000 + 28.300 = 104.800 kr ex. VAT but showed 130.875 kr incl. VAT
  (it should be 131.000). The film used consistent new numbers and the report
  flagged the error.
- Language: site copy in the brand's language (BYG SMART: Danish); talk to the
  person in theirs.

Output: a short inventory (scratchpad), including what is missing and what you
will generate.

## 2. Storyboard

Write the film as a table before writing code (`storyboard-template.md`).

- Pick the **visual spine**: one object or place that carries the story and
  transforms (a house built from a blueprint, a crane assembling a building, a
  product exploding into parts). It appears in the hero and returns in the
  finale.
- Alternate rhythm: 3D or image scene, then a UI scene, then a calmer text or
  number scene. Change theme (light/dark) at scene changes, not inside one.
- Give each scene a **beat**: what changes while the person scrolls (something
  is typed, built, counted, drawn, measured, approved). A scene with no change
  is a slide: shorten it to under a unit or cut it.
- Budget: 1.5 to 4 units per scene; hero exit within the first unit; the CTA
  never more than about 45 units deep. Put the nav labels at the scene starts.
- Write the copy into the storyboard (headline, 1 to 2 lines of body, UI text).

## 3. Assets

Per scene choose the cheapest medium that looks real:

| Medium | Use for | Cost |
|---|---|---|
| Procedural 3D (three.js) | the spine object, anything that must transform with the scroll | time |
| Generated image | establishing shots, people at work, interiors, materials, finales | about 1 to 3.25 credits each |
| Real photo / screenshot | the product UI, the team, a real place | free if the person has it |
| DOM + SVG | cards, charts, Gantt, chat, quotes, counters, plans | time |

Generate all images in one batch with a style lock (`assets.md`), at the size
you need, then convert to WebP. When a 3D render must dissolve into a photo,
generate the photo first, then fit the 3D camera to it (`three-recipes.md`).

## 4. Scaffold

```bash
node sites/_omniware/tools/new-site.mjs my-brand "My Brand"
python3 -m http.server -d sites/my-brand 8080   # http://localhost:8080
```

- `index.html`: a loader, a header with `data-go` nav links, `<div class="film">`
  holding one `<section class="layer" id="...">` per scene (z-order = DOM order
  unless set), the `#scroller` spacer, then `<div class="after">` for the FAQ and footer.
  Load GSAP, ScrollTrigger and Lenis as classic scripts and three via an importmap.
- `css/site.css`: tokens (colours, type scale with `clamp()`), header themes
  (`.hdr[data-theme="dark"]`), each scene's layout, and a `@media (max-width: 760px)` block.
- `js/main.js`: loader, then `buildFilm()` with the storyboard as code.

## 5. Build

Work in storyboard order and shoot as you go:

```bash
node sites/_omniware/tools/shoot.mjs sites/my-brand --t 0,0.5,1,1.5,2 --query fast --freeze
```

- Start with the hero and its exit, then each scene: layer window, entrance,
  beat, exit. Re-shoot the boundary units (scene A's exit = scene B's entrance).
- Keep the storyboard comment at the top of `main.js` in sync with the code.
- Use `?t=<unit or label>` in the URL to jump while you build.

## 6. Verify

See `qa-checklist.md`. Minimum:

1. Desktop sweep: `--t every:1 --sheet` (and `every:0.5` around complex scenes).
   Look at every frame at full size, not only the sheet.
2. Mobile sweep: `--mobile --t every:1 --sheet`.
3. Wide screen (1920 x 1080 or 2560 x 1080) for the hero and any photo-matched scene.
4. Interaction: click every nav link (check the timeline lands on the label and
   the link highlights), wheel-scroll through scene changes, open the FAQ,
   reach the footer, check the header over the after-content.
5. Console: zero errors. SwiftShader `ReadPixels` GPU-stall warnings are fine.
6. Reduced motion: the loader shortens, Lenis lerp is 1.

## 7. Ship

```bash
node sites/_omniware/tools/sync-engine.mjs sites/my-brand
git add sites/my-brand sites/_omniware && git commit && git push
```

Give the person something to watch: `tools/record.mjs` renders the film to an
MP4 (desktop, and `--mobile`), which you can send as a file.

Publish with `publish_files` (artifacts server): every file of the site
except `.shots/`. Publish only files you wrote or have read: load the vendored
libraries from jsDelivr's `/npm/` path instead (pinned versions; check the
bytes match with `npm pack <pkg>@<version>` and `cmp`; three r18x ships
`build/three.module.js` + `three.core.js`, not a single minified file) and
fonts from Google Fonts, and look at every image before it goes out. Test that
build locally first by pointing the same paths at the unpacked npm files.
`sites/bygsmart/preview/build.py` is a worked example. Read the artifacts `guide` pages
topic first in a session. Do not publish a page that carries a real
organization's name, logo, domain or legal details as an artifact, even when the
person says it is theirs: deliver it as files (repository branch, preview video,
screenshots) for them to deploy on their own domain. If the person asks for
a hosted preview of their own brand's site, publish a clearly labelled
design preview: a visible "design preview, not the live site" badge,
`noindex`, and without the live site's canonical URL, Open Graph tags and
company structured data. Concept sites with a neutral placeholder brand can be
published as they are. Then report to the person:

- the link, and what each scene does (short);
- what was verified, and on what (headless Chromium with SwiftShader is not a
  real GPU or phone: ask them to check on their devices);
- generation credits spent;
- content issues found in the old site;
- for a replacement: what happens to SEO (keep URLs, titles, meta description,
  the FAQ as real text, subpages untouched) and how to deploy.
