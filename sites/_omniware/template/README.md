# __NAME__

Built with the **OMNIWARE Website Design Engine** (`sites/_omniware`).

- `index.html`: the scenes (one `<section class="layer">` each), loader and header
- `css/site.css`: the theme
- `js/main.js`: the storyboard as code: one master timeline in units
- `omniware/`: the engine runtime (refresh with `node sites/_omniware/tools/sync-engine.mjs sites/__SLUG__`)

Run: `python3 -m http.server -d sites/__SLUG__ 8080` and open http://localhost:8080
Check: `node sites/_omniware/tools/shoot.mjs sites/__SLUG__ --t all --sheet`
