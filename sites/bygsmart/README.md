# BYG SMART: homepage as a scroll film

Built with the **OMNIWARE Website Design Engine** (`sites/_omniware`, method in
`skills/omniware`). Danish copy, content from bygsmart.com.

- `index.html`: loader, header, 14 scene layers, then the FAQ and footer in normal flow
- `css/site.css`: theme and every scene's layout (mobile below 760 px)
- `js/main.js`: the storyboard (46 units) as one master timeline
- `js/house3d.js`: the procedural villa (plan, dig, slab, walls, roof, x-ray, AR scan, dusk) and its camera poses
- `assets/img/`: images in use (generated villa, interior, trades and voice shots; the app screenshot)
- `assets/spare/`: images from the old site and a daylight villa that the film does not use (not published)
- `omniware/`: the engine copy this site runs on

Run: `python3 -m http.server -d sites/bygsmart 8080`, then open http://localhost:8080
(`?t=priser` or `?t=27.5` opens at a label or unit, `?fast` skips the loader wait).

Check: `node sites/_omniware/tools/shoot.mjs sites/bygsmart --t every:1 --sheet --query fast`
(add `--mobile` for 390 x 844).

Deploy: the folder is static. Serve it as the site root (it uses relative paths)
with `assets/spare` left out. Subpages (calculators, pricing, legal) stay as they
are; this replaces only `/`. Keep the canonical URL, title and meta description,
and add `og/home.png` if it does not exist yet.

Camera fit for the finale: `sites/_omniware/tools/fit-camera.example.json` holds
the measured villa corners; the pose `POSES[7]` in `house3d.js` and
`#villaImg { object-position: 22% 50% }` in the CSS must keep the same crop (0.22).

Hosted preview: `python3 sites/bygsmart/preview/build.py <out> https://cdn.jsdelivr.net/npm google`
builds the labelled design preview that is published as a claude.ai artifact
(badge, noindex, no live-site identity; libraries from jsDelivr, fonts from
Google Fonts). The site itself (this folder) is what goes to bygsmart.com.
