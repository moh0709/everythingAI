# NORDIK Construction Group: scroll-driven site

A one-page "scroll film" for a construction company. A tower crane lowers a
container into the wordmark. The container lands on a truck, and the page splits
into a road. The camera then flies into the container and out onto a building
site, where a 640-day time-lapse plays. After that you can pick a floor and step
inside, and the film runs on through heavy lifting, the fleet, numbers, services
and contact.

**NORDIK** is a placeholder brand. The layout and motion are a recreation of a
construction-site showcase seen on TikTok (@webloved). The copy, brand, 3D
models and images are all new.

## Run it

It is a static site, but it needs a web server because ES modules don't load
from `file://`:

```bash
cd sites/nordik-construction
python3 -m http.server 8080
# open http://localhost:8080
```

No build step. All libraries are vendored in `vendor/`.

## How it works

Everything sits in one fixed `.film` element. Each scene is a full-screen
absolute layer. A tall `#scroller` element provides the scroll distance, and a
single GSAP timeline (37 "units", about 0.9 viewport heights each) is scrubbed
by ScrollTrigger. Lenis smooths the scrolling. The 3D state lives in plain
objects (`stage.S`, `hook.S`) that the same timeline tweens.

| Units | Scene | Notes |
|---|---|---|
| 0 – 2.6 | Hero | The container hangs in the wordmark's empty "I" slot. The camera is solved from the slot's DOM rect. Scrolling lowers the container onto a truck while the dark panel rises. |
| 2.6 – 7 | Road | The truck turns side-on and sits on the panel edge (lens shift). The panel scrolls horizontally, and wheel rotation equals distance divided by radius. |
| 7 – 10 | Portal | The camera follows a Catmull-Rom path to the rear. The doors swing open 110° and the camera flies inside toward a crack of light. |
| 10 – 15 | Build | The far end opens onto the site, then a day counter from 001 to 640 crossfades five time-lapse photos. |
| 15 – 16.5 | Floor picker | 13 clickable floor strips are mapped onto the photo with `object-fit: cover` maths. |
| 16.5 – 23.5 | Inside | Zoom into the chosen floor, then the façade, then the interior, with weeks 01 to 14. |
| 23.5 – 37 | Heavy, Fleet, Numbers, Concrete, Steel, Contact | An orange wipe, page-style slides, SVG line drawing, and a swinging 3D hook with a tag. |

The nav links and floor buttons jump to timeline labels (`LABELS` in
`js/main.js`).

## Files

- `index.html`: markup for every scene
- `css/style.css`: all styling, including the responsive rules at the bottom
- `js/main.js`: preloader, intro, master timeline, counters, floor picker, nav
- `js/stage3d.js`: three.js stage (camera solving, crane, container, truck, portal)
- `js/parts.js`: procedural models and canvas textures (no model files)
- `js/hook3d.js`: the hook in the contact section
- `js/brand.js`: brand name and container codes painted on the 3D models
- `assets/img/`: AI-generated photos, made with Higgsfield for this project
- `assets/fonts/`: Unbounded, Anton, Inter Tight, JetBrains Mono (SIL OFL)
- `vendor/`: three.js r187 (MIT), GSAP 3 + ScrollTrigger (GSAP standard license), Lenis 1.3 (MIT)

## Changing the brand

1. Edit `js/brand.js`. This changes the name painted on the container and truck.
2. Search `index.html` for `NORD<i>I</i>K` and `NORDIK`, and replace them.
3. Keep a letter "I" in the name if you want the crane to drop the container
   into it. `iIndex` in `brand.js` and the `wm__slot` position in the hero
   markup decide which letter it is.
