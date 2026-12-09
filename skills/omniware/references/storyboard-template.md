# Storyboard template

Write this before code. Keep it at the top of `js/main.js` as a comment and
update it with every change.

## Header

```
Film:        <brand> homepage
Length:      <N> units, unit = 0.8 viewport heights  (N*0.8 screens of scroll)
Spine:       <the object/place that transforms through the film>
Languages:   site <da/en/...>
Themes:      light | dark (header colours follow)
Nav labels:  top 0, <label> <unit>, ..., cta <N>
```

## Scene table

| # | Units | Scene (layer id) | Medium | Beat: what changes on scroll | Copy | Theme | Nav |
|---|---|---|---|---|---|---|---|
| 0 | 0 to 1.4 | Hero `#hero` | 3D blueprint | headline exits, the plan becomes a wireframe | H1, lede, 2 CTAs | light | |
| 1 | 1.2 to 4.3 | Step 1 `#steps` + card `#bbr` | 3D + DOM | address typed, data rows drop, pin lands | step title, 4 rows | light | projekt |
| ... | | | | | | | |
| n | N-1.8 to N | CTA `#cta` | DOM | slides in, lines rise | H2, button | dark | |
| after | normal flow | FAQ + footer | DOM | regular page | | | |

Rules of thumb:

- Overlap layers by 0.1 to 0.3 units at transitions (the incoming layer is
  visible before the outgoing one hides).
- Exits finish before the next scene's headline starts rising.
- Numbers count while their scene is fully on screen, never during a slide.
- Theme switch at the unit the new scene covers half the screen.

## Worked example: BYG SMART (46 units)

```
 0.0–1.4   Hero over the blueprint. Scroll: copy leaves, the plan becomes a wireframe.
 1.4–4.0   01 Opret projekt: address typed, BBR data drops in, a pin finds the plot.
 4.0–7.6   02 Beregn: the site is dug and the slab is poured; the calculator counts 14,8 m³.
 7.6–13.4  03 Planlæg: walls "print" bottom-up, scaffold, windows, roof, x-ray of El & VVS,
           while the Gantt runs week 18 → 31.
13.4–16.6  04 Mål op: camera moves to the window, an AR scan of the room runs inside a phone.
16.6–20.4  AI assistant (voice question, answer, daily briefing).
20.4–23.8  Quote: lines from the calculator, totals, sent, accepted (stamp).
23.8–27.2  Punch list on the floor plan, pins turn green, handover report.
27.2–33.0  Reveal: the villa at blue hour, lights on, 3D dissolves into the photo,
           then the interior and the real app on a tablet.
33.0–37.0  Trades (horizontal track).   37.0–39.4 Numbers + official sources.
39.4–41.4  AI agents (MCP).            41.4–44.2 Prices.   44.2–46 CTA. Then FAQ + footer.
```

As code (abridged):

```js
const film = createFilm({
  length: 46, unit: 0.8,
  labels: { top: 0, projekt: 2.9, ai: 18.2, fag: 34.6, priser: 43.2, cta: 46 },
  themes: [[0,'light'],[14.2,'dark'],[20.85,'light'],[27.6,'dark'],[33.45,'light'],
           [39.85,'dark'],[41.85,'light'],[44.6,'dark']],
  nav: [[1.2,16.6,'projekt'],[16.6,27.2,'ai'],[33,39.4,'fag'],[41.4,44.2,'priser']],
});
// 0 hero -> plan
hideLines(film, '.hero__title', { at: 0.25, dur: 0.45 });
fadeOut(film, '.hero .kicker, .hero__lede, .hero__cta, .hero__diy, .trust', { at: 0.15, dur: 0.4 });
film.tl.set('#hero', { visibility: 'hidden' }, 1.0);
film.layer('#steps', 1.2);
film.tl.to(S, { cam: 1, duration: 1.4, ease: 'power1.inOut' }, 0.3)   // 3D camera pose 0 -> 1
       .to(S, { pin: 1, duration: 0.4 }, 2.4);
// 01 BBR
const bbr = '#stepBbr';
gsap.set(bbr, { visibility: 'hidden' });
film.layer(bbr, 1.3, 4.3);
fadeUp(film, `${bbr} .chip`, { at: 1.35 });
revealLines(film, `${bbr} .step__title`, { at: 1.45 });
fadeUp(film, `${bbr} .card--bbr`, { at: 1.8, y: 40 });
typewriter(film, '#bbrAddr', { at: 2.05, dur: 0.7 });
fadeUp(film, `${bbr} .bbr__rows div`, { at: 2.75, dur: 0.3, y: 10, stagger: 0.07 });
fadeOut(film, bbr, { at: 3.95, dur: 0.35, y: -30 });
// ...
slideIn(film, { into: '#cta', out: '#priser', at: 44.2, dur: 0.85, push: 0.25 });
film.start();
```
