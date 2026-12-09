# three.js recipes

Procedural 3D (no model files) that is driven entirely by the film. Code is from
`sites/bygsmart/js/house3d.js` (a 141 m² villa that is planned, dug, poured,
built, x-rayed, scanned in AR and lit at dusk) and `sites/nordik-construction/`.

## Architecture: a scene module with a state object

```js
export function createHouse(canvas, { labelsEl, phoneEl }) {
  const stage = createStage(canvas, { background: '#eef2f8', fov: 30, shadowBox: 22 });
  const S = { intro: 0, plan: 0, dig: 0, slab: 0, walls: 0, roof: 0, xray: 0, ar: 0, scan: 0, dusk: 0, cam: 0 };
  // ... build meshes once ...
  function render(time) { /* read S, set visibility/opacity/transforms, place camera, render */ }
  return { S, render, stage, layout() { stage.resize(); } };
}
```
`main.js` tweens `S` on the film (`film.tl.to(S, { walls: 1, duration: 2.6 }, 8.0)`)
and calls `render`. Every frame is a pure function of `S`, so reversing works and
screenshots at any unit are exact.

## Render loop: only when something changed

```js
let lastT = -1;
function frame() {
  const t = film ? film.t : 0;
  const in3d = !film || t < 17.6 || (t > 26.9 && t < 30.4);   // the 3D layer's windows
  if (!in3d) return;
  const pulse = film && t > 14.5 && t < 17.6;                  // idle animation needs frames
  if (t === lastT && !introOn && !pulse) return;
  lastT = t;
  house.render(film ? film.now() : performance.now() / 1000);
}
gsap.ticker.add(frame);
film.onResize(() => { house.layout(); lastT = -1; frame(); });
```

## Camera: poses on one scrubbed value

Store poses as orbit parameters and interpolate between neighbours on `S.cam`
(0, 1, 2 … n). Interpolate the radius in log space so dolly moves feel even.

```js
const POSES = [
  { az: -38, el: 52, r: 51, t: [0.9, 0, -5], shift: 0.23 },            // hero, object to the right
  { az: -24, el: 30, r: 42, t: [0.6, 3.2, -5], shift: 0.2 },
  // ...
  { az: 0, el: -4.09, r: 42.73, t: [1.816, 4.247, 4.038], shift: 0, fov: 17.23, cover: 16 / 9, coverX: 0.22 },
];
function poseAt(k) {
  const i = Math.min(POSES.length - 2, Math.max(0, Math.floor(k)));
  const f = smooth(clamp01(k - i)), a = POSES[i], b = POSES[i + 1];
  const aspect = W / H;
  const pull = (p) => (p.cover || aspect >= 1 ? 1 : Math.min(2.1, Math.max(1, 0.85 / aspect))); // portrait
  const r = Math.exp(lerp(Math.log(a.r * pull(a)), Math.log(b.r * pull(b)), f));
  camLook.set(lerp(a.t[0], b.t[0], f), lerp(a.t[1], b.t[1], f), lerp(a.t[2], b.t[2], f));
  orbit(camLook, r, lerp(a.az, b.az, f), lerp(a.el, b.el, f), camPos);
  shiftX = lerp(poseShift(a), poseShift(b), f);
  camera.fov = lerp(poseFov(a), poseFov(b), f);
}
// in render():
camera.position.copy(camPos); camera.lookAt(camLook);
camera.setViewOffset(W, H, -shiftX * W, 0, W, H);   // slide the object beside the copy
camera.updateProjectionMatrix();
```
`shift` moves the subject sideways without rotating the camera, so text can sit
on the other half. Set it to 0 under 760 px (mobile layouts stack instead).

## Photo-matched camera (3D render dissolves into a photo)

1. Generate or pick the photo first (the finale image).
2. Model the object with the photo's proportions (BYG SMART: both volumes
   rebuilt as gable-fronts, B widened to 10.6 m so the total stays 141 m²).
3. Measure 8 to 12 clear corners in the photo (ridge, eaves, base corners,
   window corners) on a copy of known size, and write the model coordinates of
   the same points into a JSON file (`sites/_omniware/tools/fit-camera.example.json`).
4. `python3 sites/_omniware/tools/fit-camera.py pairs.json` → a pose with
   `fov`, `cover` (photo aspect) and the RMS error. Constrain `camHeight` to a
   plausible eye height (1.2 to 2.6 m) or the fit may hide the camera underground.
   Under about 12 px RMS on 1440 px looks like a match.
5. Keep the render glued to the photo on every screen. The photo uses
   `object-fit: cover; object-position: <coverX*100>% 50%`:

```js
const poseFov = (p) => {           // screen wider than the photo: photo scales to width, crop top/bottom
  if (!p.cover) return p.fov;
  const aspect = W / H;
  if (aspect <= p.cover) return p.fov;
  return radToDeg(2 * Math.atan(Math.tan(degToRad(p.fov / 2)) * p.cover / aspect));
};
const poseShift = (p) => {         // screen narrower: photo scales to height and is cropped at coverX
  if (!p.cover) return W < 760 ? 0 : p.shift;
  if (W / H >= p.cover) return 0;
  return -((p.coverX ?? 0.5) - 0.5) * (H * p.cover - W) / W;
};
```
The CSS `object-position` and the pose's `coverX` must be the same number: one
crop, two renderers. Verify by overlaying the photo at 50% on the render at
desktop, wide and mobile sizes.
6. Cross-fade: fly to the pose, switch lights to the photo's mood (dusk:
   hemisphere 1.25 → 1.05, sun 2.4 → 0.9, env 0.6 → 0.4, windows emissive), then
   fade the `<img>` in over 0.7 units.

## Building up: walls rise bottom-up with a clipping plane

```js
renderer.localClippingEnabled = true;
const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);    // keeps y < constant
const brick = new THREE.MeshStandardMaterial({ map: brickTexture(renderer), clippingPlanes: [clip], side: THREE.DoubleSide });
// render():
const h = FLOOR_Y + S.walls * (ridge - FLOOR_Y + 0.2);
clip.constant = S.walls >= 0.999 ? 1e4 : h;
ring.position.y = h;            // a glowing "print head" ring at the cut reads as 3D printing
```
`side: DoubleSide` hides the open cut. Give every material on the walls
(frames, glass, cladding) the same plane.

## Walls with openings, gables and roofs

```js
const shapeFrom = (pts, holes = []) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  holes.forEach((h) => s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))))); return s; };
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const gable = (v, y0 = 0) => [[v.x0, y0], [v.x1, y0], [v.x1, v.eave], [v.apex, v.ridge], [v.x0, v.eave]];
const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(shapeFrom(gable(A), [rect(-6.8, 0.45, -0.9, 3.3)]),
  { depth: T, bevelEnabled: false }), brick);
// a wall in the ZY plane: flip z, extrude, rotation.y = PI/2, position.x = xMin

/** one roof plane from (x0,y0) to (x1,y1) in the gable, spanning z0..z1 */
function slope(x0, y0, x1, y1, z0, z1) {
  const ang = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0) + 0.16;
  const m = new THREE.Mesh(new THREE.BoxGeometry(len, th, z1 - z0 + 0.3), roofMat);
  m.rotation.z = ang;
  m.position.set((x0 + x1) / 2 - Math.sin(ang) * th / 2, (y0 + y1) / 2 + Math.cos(ang) * th / 2, (z0 + z1) / 2);
  return m;
}
```
Describe volumes as data (`{x0, x1, z0, z1, eave, ridge, apex}`) and derive
walls, roofs, dimensions and labels from it; then a proportion change is one edit.

## Other build effects

- **Blueprint drawing in:** one `LineSegments` geometry, `geo.setDrawRange(0, n * S.plan)`.
- **Dig and pour:** a pit box with vertex colours (light top, dark bottom),
  `scale.y = S.dig`; the slab rises from -0.55 m with `ease.out(S.slab)`.
- **Scaffold:** `strutMesh(segments, 0.06, mat)` (one InstancedMesh), faded with `fade()`.
- **X-ray:** walls to 18% opacity with `depthWrite` off, services (pipes, cables)
  shown in bright colours inside.
- **Dusk:** lerp hemisphere/sun colours and intensities, environment intensity,
  window emissive, and a CSS sky gradient under the transparent canvas
  (`sky.style.opacity = S.dusk`).
- **Textures without files:** `canvasTexture(renderer, 256, 256, draw, { repeat })`
  for brick, standing-seam roofing, dotted scan floors.

## fade() and visibility

`fade(root, k)` scales every material's opacity under `root`, switches
`transparent` and `depthWrite`, and sets only `root.visible`. Children keep the
`.visible` you set, so set child visibility after calling `fade`:

```js
fade(slab, S.shell);
slab.visible = S.slab > 0.001 && S.shell > 0.002;
```

## DOM labels on 3D points

```js
function label(html, pos, cls, op) { const el = document.createElement('div');
  el.className = `lbl ${cls}`; el.innerHTML = html; labelsEl.appendChild(el); labels.push({ el, pos, op }); }
label('10,6 m', V(5.3, 0, 2.2), 'lbl--dim', () => S.dims);
// after rendering:
labels.forEach((L) => {
  const o = clamp01(L.op());
  const { x, y, behind } = project(L.pos, camera, W, H);  // includes the view offset
  L.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  L.el.style.opacity = behind ? 0 : o.toFixed(3);
});
```
CSS: `.lbl { position: absolute; left: 0; top: 0; translate: -50% -50%; }` in a
`pointer-events: none` overlay above the canvas. Hide crowded labels on mobile.

## A second scene inside a DOM element (AR in a phone)

Render a separate scene into the screen rectangle of a DOM phone mockup, with the
same renderer, after the main render:

```js
function measurePhone() {                         // screen rect = border box minus the bezel
  const b = phoneEl.getBoundingClientRect();
  const k = b.width / (phoneEl.offsetWidth || b.width);         // CSS scale in progress
  const bw = (parseFloat(getComputedStyle(phoneEl).borderLeftWidth) || 0) * k;
  Object.assign(arRect, { x: b.left + bw, y: b.top + bw, w: b.width - 2 * bw, h: b.height - 2 * bw, on: true });
}
function renderAR() {
  const { x, y, w, h } = arRect;
  arCam.aspect = w / h;
  orbit(arLook, dist, lerp(46, 24, ease.io(S.scan)), 32, arPos);  // dollhouse view turning with the scan
  arCam.position.copy(arPos); arCam.lookAt(arLook);
  arCam.setViewOffset(w, h, 0, h * 0.06, w, h); arCam.updateProjectionMatrix();
  renderer.setScissorTest(true);
  renderer.setScissor(x, H - y - h, w, h);         // WebGL y goes up from the bottom
  renderer.setViewport(x, H - y - h, w, h);
  renderer.setClearColor(0x0e1a36, S.ar); renderer.clear();
  renderer.render(arScene, arCam);
  renderer.setClearColor(0x000000, 0); renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
}
```
Measure the phone every frame while it animates. Project its labels through
`arCam` into `arRect`. A camera flying "into the room" through a wall looks
wrong (a white wall fills the screen); a dollhouse scene in a device reads
instantly and keeps the exterior visible around it.

## Performance budget

- One renderer and one canvas for the whole film; hide the 3D layer when covered.
- Shadow map 2048 with a tight `shadowBox`; PCFShadowMap (PCFSoft was removed in r18x).
- `maxPixelRatio` 2; InstancedMesh for repeats; no post-processing unless it carries the story.
- Build everything at load; never create geometry during scroll.
