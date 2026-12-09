# OMNIWARE Website Design Engine

Cinematic scroll-film websites: one fixed stage, full-screen scene layers, and
one master GSAP timeline in "units" that the scroll scrubs (Lenis smoothing,
ScrollTrigger). Optional procedural three.js scenes, generated imagery, and a
screenshot tool that checks every frame.

The full method (research, storyboard, assets, build, verify, ship) is the
skill in [`skills/omniware/`](../../skills/omniware/SKILL.md).

## Quick start

```bash
node sites/_omniware/tools/new-site.mjs my-brand "My Brand"
python3 -m http.server -d sites/my-brand 8080            # http://localhost:8080
node sites/_omniware/tools/shoot.mjs sites/my-brand --t every:1 --sheet --query fast
node sites/_omniware/tools/sync-engine.mjs sites/my-brand # before shipping
```

## Layout

| Path | |
|---|---|
| `omniware/` | the runtime: `core/` (film, transitions, numbers, loader, hotspots, dom), `three/` (stage, camera, kit), `omniware.css`, `vendor/` (GSAP 3, ScrollTrigger, Lenis, three.js r187) |
| `template/` | a 10-unit starter film (3D object, horizontal track, counters, CTA) |
| `tools/new-site.mjs` | scaffold a site from the template |
| `tools/sync-engine.mjs` | copy the runtime into a site (each site is self-contained) |
| `tools/shoot.mjs` | screenshots at any units, contact sheet, error report (Playwright + SwiftShader) |
| `tools/record.mjs` | render the film frame by frame to an MP4 preview (needs ffmpeg) |
| `tools/fit-camera.py` | fit a 3D camera to a photo, for render-to-photo dissolves (example: `fit-camera.example.json`) |

## Sites built with it

- `sites/bygsmart/`: BYG SMART homepage, 46 units, procedural villa, AR scan in a phone, photo-matched finale
- `sites/nordik-construction/`: NORDIK Construction, 37 units (the prototype the engine was extracted from)

## Versioning

`omniware/VERSION` (1.0.0). A site keeps the copy it was synced with; re-run
`sync-engine.mjs` to upgrade one, then reshoot it.
