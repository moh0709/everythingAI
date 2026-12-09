// BYG SMART: the procedural villa ("arkitektmodel") that builds itself.
// Two gabled volumes facing the street, like the BYG SMART logo and like the
// finished house in villa.webp: A (tall) and B (low, asymmetric gable with the
// wood-clad entrance). main.js tweens the numbers in `S`; render() turns them
// into a picture. No model files: primitives + canvas textures.
//
// The AR scan is a second scene drawn into the phone's screen rectangle
// (scissored viewport on the same renderer): the phone "sees through the wall".
import * as THREE from 'three';
import { createStage } from '../omniware/three/stage.js';
import { orbit, project } from '../omniware/three/camera.js';
import { canvasTexture, strutMesh, outline, fade, clamp01, lerp, ease, span } from '../omniware/three/kit.js';

const BLUE = 0x1e5fff;
const FLOOR_Y = 0.3;                // top of the slab
const T = 0.3;                      // wall thickness
// ridges run along z (gables face the street at +z); apex = ridge x
const A = { x0: -7.5, x1: 0, z0: -10, z1: 0, eave: 6.0, ridge: 10.0, apex: -3.75 };  // 75 m²
const B = { x0: 0, x1: 10.6, z0: -7.4, z1: -1.2, eave: 3.6, ridge: 6.9, apex: 8.4 };  // 66 m²  → 141 m²
const ROOM = { x0: -6.9, x1: -2.7, z0: -3.95, z1: -0.35, y0: FLOOR_Y, y1: FLOOR_Y + 2.5 }; // 4,2 x 3,6 x 2,5 m
const CENTER = new THREE.Vector3(0.6, 3, -5);

/* Camera poses (S.cam walks through them; fractional = blend). shift moves the
   picture sideways in screen widths (+ = right) so copy can sit beside it.
   cover: the pose matches a 16:9 photo shown with object-fit: cover. */
const POSES = [
  { az: -38, el: 52, r: 51, t: [0.9, 0, -5], shift: 0.23, fov: 30 },       // 0 hero: blueprint from above
  { az: -24, el: 30, r: 42, t: [0.6, 3.2, -5], shift: 0.2, fov: 30 },      // 1 address / BBR
  { az: -44, el: 34, r: 31, t: [0.4, 0.5, -5], shift: -0.18, fov: 30 },    // 2 foundation (copy on the right)
  { az: -30, el: 14, r: 44, t: [0.6, 3.4, -5], shift: 0.2, fov: 30 },      // 3 build (Gantt)
  { az: -34, el: 12, r: 30, t: [-1.2, 3.6, -3.5], shift: 0.18, fov: 32 },  // 4 AR: the house behind the phone
  { az: -24, el: 9, r: 26, t: [-1.4, 3.4, -3.5], shift: 0.18, fov: 32 },   // 5 AR: slow push while scanning
  { az: -62, el: 24, r: 62, t: [0.6, 2.6, -5.2], shift: -0.12, fov: 30 },  // 6 dusk: wide approach
  // 7 reveal: least-squares fit of 10 silhouette points to villa.webp (camera at 1.2 m, ~11 px rms at 1440x900)
  // coverX must equal the photo's CSS object-position x (#villaImg)
  { az: 0, el: -4.09, r: 42.73, t: [1.816, 4.247, 4.038], shift: 0, fov: 17.23, cover: 16 / 9, coverX: 0.22 },
];

const smooth = (t) => t * t * (3 - 2 * t);

/* ------------------------------------------------------------ textures */
function gridTexture(renderer) {
  return canvasTexture(renderer, 512, 512, (ctx, w) => {
    ctx.clearRect(0, 0, w, w);
    ctx.strokeStyle = 'rgba(30,95,255,.20)'; ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, w, w);
    ctx.strokeStyle = 'rgba(30,95,255,.09)'; ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) { const p = (i * w) / 8; ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, w); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke(); }
  }, { repeat: [40, 40] });
}
function seamTexture(renderer) {
  return canvasTexture(renderer, 256, 256, (ctx, w) => {
    ctx.fillStyle = '#3a3f47'; ctx.fillRect(0, 0, w, w);
    ctx.fillStyle = 'rgba(255,255,255,.09)';
    for (let x = 0; x < w; x += 32) ctx.fillRect(x, 0, 3, w);
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    for (let x = 3; x < w; x += 32) ctx.fillRect(x, 0, 2, w);
  }, { repeat: [1, 4] });
}
function brickTexture(renderer) {
  return canvasTexture(renderer, 256, 256, (ctx, w) => {
    ctx.fillStyle = '#efe9df'; ctx.fillRect(0, 0, w, w);
    ctx.fillStyle = 'rgba(120,100,80,.10)';
    const bh = 16;
    for (let r = 0; r < w / bh; r++) {
      ctx.fillRect(0, r * bh, w, 1.5);
      const off = (r % 2) * 32;
      for (let x = off; x < w; x += 64) ctx.fillRect(x, r * bh, 1.5, bh);
    }
  }, { repeat: [3, 3] });
}
function scanFloorTexture(renderer) {
  return canvasTexture(renderer, 512, 512, (ctx, w) => {
    ctx.fillStyle = '#f7f9fc'; ctx.fillRect(0, 0, w, w);
    ctx.fillStyle = 'rgba(30,95,255,.35)';
    for (let x = 16; x < w; x += 32) for (let y = 16; y < w; y += 32) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); }
  }, { repeat: [3, 3] });
}

/* ------------------------------------------------------------ geometry helpers */
const shapeFrom = (pts, holes = []) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  holes.forEach((h) => s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
  return s;
};
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const extrude = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
const gable = (v, y0 = FLOOR_Y) => [[v.x0, y0], [v.x1, y0], [v.x1, v.eave], [v.apex, v.ridge], [v.x0, v.eave]];

/** wall in the XY plane occupying z in [zMin, zMin + T] */
function wallXY(pts, holes, zMin, mat) {
  const m = new THREE.Mesh(extrude(shapeFrom(pts, holes), T), mat);
  m.position.z = zMin;
  m.castShadow = m.receiveShadow = true;
  return m;
}
/** wall in the ZY plane given (z, y) points; occupies x in [xMin, xMin + T] */
function wallZY(pts, holes, xMin, mat) {
  const flip = (p) => p.map(([z, y]) => [-z, y]);
  const m = new THREE.Mesh(extrude(shapeFrom(flip(pts), holes.map(flip)), T), mat);
  m.rotation.y = Math.PI / 2;
  m.position.x = xMin;
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** glass pane + black frame filling a hole; plane 'xy' at z or 'zy' at x */
function pane(group, plane, a0, y0, a1, y1, at, mats) {
  const w = a1 - a0, h = y1 - y0, f = 0.07;
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), mats.glass));
  const bar = (bw, bh, x, y) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.08), mats.frame); b.position.set(x, y, 0.01); g.add(b); };
  bar(w, f, 0, h / 2 - f / 2); bar(w, f, 0, -h / 2 + f / 2); bar(f, h, -w / 2 + f / 2, 0); bar(f, h, w / 2 - f / 2, 0);
  const n = w > 4.2 ? 2 : w > 2.4 ? 1 : 0; // mullions on wide glazing
  for (let i = 1; i <= n; i++) bar(f * 0.8, h, -w / 2 + (w * i) / (n + 1), 0);
  if (plane === 'xy') g.position.set((a0 + a1) / 2, (y0 + y1) / 2, at);
  else { g.rotation.y = Math.PI / 2; g.position.set(at, (y0 + y1) / 2, (a0 + a1) / 2); }
  group.add(g);
  return g;
}

/* ------------------------------------------------------------ the stage */
export function createHouse(canvas, { labelsEl, phoneEl = null }) {
  const stage = createStage(canvas, {
    fov: 30, background: '#f5f7fa', fog: [90, 300], shadowBox: 24,
    sun: { color: 0xffffff, intensity: 2.4, position: [-16, 30, 22] },
    hemi: { sky: 0xffffff, ground: 0xb8c2d0, intensity: 1.25 },
    envIntensity: 0.6,
  });
  const { renderer, scene, camera, sun, hemi } = stage;
  renderer.localClippingEnabled = true;

  const S = {
    plan: 0, wire: 0, dims: 0, pin: 0, dig: 0, slab: 0, area: 0,
    walls: 0, scaf: 0, roof: 0, xray: 0, windows: 0, glow: 0, dusk: 0,
    cam: 0, ar: 0, scan: 0, shell: 1, grid: 1, intro: 0,
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  /* ---------- ground: blueprint grid + shadow catcher */
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(320, 320),
    new THREE.MeshBasicMaterial({ map: gridTexture(renderer), transparent: true, depthWrite: false }));
  grid.rotation.x = -Math.PI / 2; grid.position.y = 0.005;
  scene.add(grid);
  const ground = stage.shadowGround({ opacity: 0.14, color: 0x14213d });

  /* ---------- blueprint: footprint + dimension lines, drawn progressively */
  const fp = [];
  const P = (x, z, y = 0.02) => new THREE.Vector3(x, y, z);
  const box2 = (r) => [[P(r.x0, r.z1), P(r.x1, r.z1)], [P(r.x1, r.z1), P(r.x1, r.z0)], [P(r.x1, r.z0), P(r.x0, r.z0)], [P(r.x0, r.z0), P(r.x0, r.z1)]];
  fp.push(...box2(A), ...box2(B));
  const plot = { x0: -14, x1: 18, z0: -17, z1: 8 };
  for (const [a, b] of box2(plot)) {
    const n = Math.round(a.distanceTo(b) / 1.2);
    for (let i = 0; i < n; i += 2) fp.push([a.clone().lerp(b, i / n), a.clone().lerp(b, (i + 1) / n)]);
  }
  const dim = (a, b, off) => {
    const aa = a.clone().add(off), bb = b.clone().add(off);
    fp.push([aa, bb]);
    const tick = off.clone().normalize().multiplyScalar(0.45);
    fp.push([aa.clone().sub(tick), aa.clone().add(tick)], [bb.clone().sub(tick), bb.clone().add(tick)]);
  };
  dim(P(A.x0, A.z1), P(A.x1, A.z1), V(0, 0, 2.2));
  dim(P(A.x0, A.z0), P(A.x0, A.z1), V(-2.2, 0, 0));
  dim(P(B.x0, B.z1), P(B.x1, B.z1), V(0, 0, 2.2 + (A.z1 - B.z1))); // chained with A's
  dim(P(B.x1, B.z0), P(B.x1, B.z1), V(2.2, 0, 0));
  const fpPos = [];
  fp.forEach(([a, b]) => fpPos.push(a.x, a.y, a.z, b.x, b.y, b.z));
  const fpGeo = new THREE.BufferGeometry();
  fpGeo.setAttribute('position', new THREE.Float32BufferAttribute(fpPos, 3));
  const blueprint = new THREE.LineSegments(fpGeo, new THREE.LineBasicMaterial({ color: BLUE, transparent: true }));
  scene.add(blueprint);

  /* ---------- wireframe of the finished volumes ("the plan") */
  const prism = (v) => { const g = extrude(shapeFrom(gable(v)), v.z1 - v.z0); g.translate(0, 0, v.z0); return g; };
  const wire = new THREE.Group();
  wire.add(outline(prism(A), { color: BLUE, opacity: 0.9 }), outline(prism(B), { color: BLUE, opacity: 0.9 }));
  scene.add(wire);

  /* ---------- excavation (dark at the bottom so it reads as a hole) + slab */
  const pitMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.BackSide });
  const pit = new THREE.Group();
  const top = new THREE.Color(0xc2ae92), bot = new THREE.Color(0x5e4f3e);
  [A, B].forEach((r) => {
    const g = new THREE.BoxGeometry(r.x1 - r.x0 + 1.4, 1.2, r.z1 - r.z0 + 1.4);
    const pos = g.attributes.position, cols = [];
    for (let i = 0; i < pos.count; i++) { const c = pos.getY(i) > 0 ? top : bot; cols.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const m = new THREE.Mesh(g, pitMat);
    m.position.set((r.x0 + r.x1) / 2, -0.6, (r.z0 + r.z1) / 2);
    m.receiveShadow = true;
    pit.add(m);
  });
  scene.add(pit);
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.95 });
  const slab = new THREE.Group();
  [A, B].forEach((r) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(r.x1 - r.x0 + 0.3, 0.5, r.z1 - r.z0 + 0.3), slabMat);
    m.position.set((r.x0 + r.x1) / 2, FLOOR_Y - 0.25, (r.z0 + r.z1) / 2);
    m.castShadow = m.receiveShadow = true;
    slab.add(m);
  });
  scene.add(slab);

  /* ---------- walls (light brick), revealed bottom-up by a clipping plane */
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const brick = new THREE.MeshStandardMaterial({ color: 0xffffff, map: brickTexture(renderer), roughness: 0.9, metalness: 0, clippingPlanes: [clip], side: THREE.DoubleSide });
  const wood = new THREE.MeshStandardMaterial({ color: 0xc48a52, roughness: 0.7, clippingPlanes: [clip], transparent: true, emissive: new THREE.Color('#5a3214'), emissiveIntensity: 0 });
  const walls = new THREE.Group();
  const yF = FLOOR_Y;
  // A
  const winA1 = [-6.8, 0.45, -0.9, 3.3], winA2 = [-5.6, 4.0, -2.25, 7.2];
  walls.add(wallXY(gable(A), [rect(...winA1), rect(...winA2)], A.z1 - T, brick));
  walls.add(wallXY(gable(A), [rect(-4.6, 4.2, -2.9, 5.8)], A.z0, brick));
  walls.add(wallZY(rect(A.z0, yF, A.z1, A.eave), [rect(-7.6, 0.6, -5.4, 2.9), rect(-3.2, 4.0, -1.6, 5.6)], A.x0, brick));
  walls.add(wallZY(rect(A.z0, yF, A.z1, A.eave), [], A.x1 - T, brick));
  // B: the entrance is a notch in the outline (a hole touching the edge breaks triangulation)
  const frontB = [[B.x0, yF], [2.1, yF], [2.1, 2.7], [3.3, 2.7], [3.3, yF], [B.x1, yF], [B.x1, B.eave], [B.apex, B.ridge], [B.x0, B.eave]];
  const winB1 = [6.7, 0.4, 9.9, 3.0], winB2 = [8.0, 3.3, 9.2, 5.2];
  walls.add(wallXY(frontB, [rect(...winB1), rect(...winB2)], B.z1 - T, brick));
  walls.add(wallXY(gable(B), [rect(3, 0.9, 6, 2.6)], B.z0, brick));
  walls.add(wallZY(rect(B.z0, yF, B.z1, B.eave), [rect(-6.0, 0.6, -3.8, 2.6)], B.x1 - T, brick));
  // wood-clad entrance around the door + canopy (as in the photo)
  [[1.4, 2.1, 2.9], [3.3, 5.0, 2.9], [2.1, 3.3, 0.5]].forEach(([a, b, hgt], i) => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(b - a, hgt, 0.06), wood);
    c.position.set((a + b) / 2, i === 2 ? 2.7 + hgt / 2 : yF + hgt / 2, B.z1 + 0.03); c.castShadow = true; walls.add(c);
  });
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.22, 1.1), wood);
  canopy.position.set(3.2, 3.3, B.z1 + 0.55); canopy.castShadow = true; walls.add(canopy);
  scene.add(walls);
  const wallMats = [brick];

  // the "printing" line: footprint outline at the clip height
  const ringPos = [];
  [A, B].forEach((r) => box2(r).forEach(([a, b]) => ringPos.push(a.x, 0, a.z, b.x, 0, b.z)));
  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPos, 3));
  const ring = new THREE.LineSegments(ringGeo, new THREE.LineBasicMaterial({ color: BLUE, transparent: true }));
  scene.add(ring);

  /* ---------- windows, door */
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x15233a, roughness: 0.06, metalness: 0.1, emissive: new THREE.Color('#ffc27a'), emissiveIntensity: 0, transparent: true, clippingPlanes: [clip] });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.5, transparent: true, clippingPlanes: [clip] });
  const winMats = { glass: glassMat, frame: frameMat };
  const windows = new THREE.Group();
  const zA = A.z1 - 0.14, zB = B.z1 - 0.14;
  pane(windows, 'xy', ...winA1, zA, winMats);
  pane(windows, 'xy', ...winA2, zA, winMats);
  pane(windows, 'xy', -4.6, 4.2, -2.9, 5.8, A.z0 + 0.14, winMats);
  pane(windows, 'xy', ...winB1, zB, winMats);
  pane(windows, 'xy', ...winB2, zB, winMats);
  pane(windows, 'xy', 3, 0.9, 6, 2.6, B.z0 + 0.14, winMats);
  pane(windows, 'zy', -7.6, 0.6, -5.4, 2.9, A.x0 + 0.14, winMats);
  pane(windows, 'zy', -3.2, 4.0, -1.6, 5.6, A.x0 + 0.14, winMats);
  pane(windows, 'zy', -6.0, 0.6, -3.8, 2.6, B.x1 - 0.14, winMats);
  const doorMat = new THREE.MeshStandardMaterial({ color: 0xb98652, roughness: 0.7, transparent: true, emissive: new THREE.Color('#5a3214'), emissiveIntensity: 0 });
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.4, 0.08), doorMat);
  door.position.set(2.7, yF + 1.2, B.z1 - 0.15);
  windows.add(door);
  scene.add(windows);

  /* ---------- roofs (slide down into place) */
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: seamTexture(renderer), roughness: 0.55, metalness: 0.35, transparent: true });
  const roofs = new THREE.Group();
  const th = 0.22;
  /** one roof plane from (x0,y0) to (x1,y1) in the gable, spanning z0..z1 */
  function slope(x0, y0, x1, y1, z0, z1) {
    const ang = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0) + 0.16;
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, th, z1 - z0 + 0.3), roofMat);
    m.rotation.z = ang;
    m.position.set((x0 + x1) / 2 - Math.sin(ang) * th / 2, (y0 + y1) / 2 + Math.cos(ang) * th / 2, (z0 + z1) / 2);
    m.castShadow = true;
    roofs.add(m);
    return { m, ang };
  }
  slope(A.x0, A.eave, A.apex, A.ridge, A.z0, A.z1);
  slope(A.apex, A.ridge, A.x1, A.eave, A.z0, A.z1);
  const bl = slope(B.x0, B.eave, B.apex, B.ridge, B.z0, B.z1);
  slope(B.apex, B.ridge, B.x1, B.eave, B.z0, B.z1);
  // skylight on B's long slope
  const sk = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 1.1), glassMat);
  const kx = 0.55, sx = B.x0 + kx * (B.apex - B.x0), sy = B.eave + kx * (B.ridge - B.eave);
  sk.rotation.z = bl.ang;
  sk.position.set(sx - Math.sin(bl.ang) * (th + 0.03), sy + Math.cos(bl.ang) * (th + 0.03), B.z1 - 2.2);
  roofs.add(sk);
  scene.add(roofs);
  const roofRest = roofs.position.clone();

  /* ---------- scaffold around A */
  const scafSegs = [];
  const sx0 = A.x0 - 1.1, sx1 = A.x1 + 0.6, sz = A.z1 + 1.1, sH = 7.6;
  for (let x = sx0; x <= sx1 + 0.01; x += 2.15) scafSegs.push([V(x, 0, sz), V(x, sH, sz)], [V(x, 0, sz - 0.8), V(x, sH, sz - 0.8)]);
  for (let z = A.z0; z <= A.z1 + 1.11; z += 2.2) scafSegs.push([V(sx0, 0, z), V(sx0, sH, z)], [V(sx0 + 0.8, 0, z), V(sx0 + 0.8, sH, z)]);
  for (let y = 2; y <= sH; y += 2) {
    scafSegs.push([V(sx0, y, sz), V(sx1, y, sz)], [V(sx0, y, sz - 0.8), V(sx1, y, sz - 0.8)]);
    scafSegs.push([V(sx0, y, A.z0), V(sx0, y, sz)], [V(sx0 + 0.8, y, A.z0), V(sx0 + 0.8, y, sz)]);
  }
  const scafMat = new THREE.MeshStandardMaterial({ color: 0xa9b1bb, roughness: 0.5, metalness: 0.6, transparent: true });
  const scaffold = new THREE.Group();
  scaffold.add(strutMesh(scafSegs, 0.07, scafMat));
  const plankMat = new THREE.MeshStandardMaterial({ color: 0xd8c3a0, roughness: 0.9, transparent: true });
  for (let y = 2; y <= 6.1; y += 2) {
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(sx1 - sx0, 0.05, 0.8), plankMat); p1.position.set((sx0 + sx1) / 2, y, sz - 0.4); scaffold.add(p1);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, sz - A.z0), plankMat); p2.position.set(sx0 + 0.4, y, (A.z0 + sz) / 2); scaffold.add(p2);
  }
  scene.add(scaffold);

  /* ---------- El & VVS (x-ray) */
  const services = new THREE.Group();
  const tube = (pts, color, r = 0.05) => {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'catmullrom', 0.02);
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, Math.max(8, pts.length * 12), r, 6, false),
      new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false }));
    m.renderOrder = 5;
    services.add(m);
  };
  const EL = 0xffb020, VVS = 0x1e5fff;
  const loop = [];
  for (let i = 0; i < 9; i++) { const x = -7 + i * 0.75; loop.push([x, 0.36, -9.4], [x, 0.36, -0.7], [x + 0.37, 0.36, -0.7], [x + 0.37, 0.36, -9.4]); }
  tube(loop.slice(0, -1), VVS, 0.035);
  tube([[-0.6, 0.4, -9.4], [-0.6, 5.2, -9.4], [3.5, 3.0, -6.9], [9.6, 3.0, -6.9], [9.6, 0.6, -6.9]], VVS, 0.06);
  tube([[-7.1, 1.4, -9.5], [-7.1, 2.6, -9.5], [-7.1, 2.6, -1], [-1.2, 2.6, -1], [-1.2, 1.2, -0.6]], EL);
  tube([[-7.1, 2.6, -5], [-7.1, 5.0, -5], [-1, 5.0, -5], [-1, 5.0, -8.5]], EL);
  tube([[-0.4, 2.6, -2.6], [4.5, 2.7, -2.6], [10.1, 2.7, -2.6], [10.1, 1.0, -4]], EL);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.6), new THREE.MeshBasicMaterial({ color: EL, transparent: true, depthTest: false }));
  board.position.set(-7.1, 1.3, -9.4); board.renderOrder = 6; services.add(board);
  scene.add(services);

  /* ---------- AR scan: its own little scene, drawn into the phone's screen */
  const arScene = new THREE.Scene();
  arScene.add(new THREE.HemisphereLight(0xffffff, 0x8796b8, 1.7));
  const arSun = new THREE.DirectionalLight(0xffffff, 1.3);
  const arCam = new THREE.PerspectiveCamera(40, 0.5, 0.1, 200);
  const ar = new THREE.Group();
  const R = ROOM, rw = R.x1 - R.x0, rd = R.z1 - R.z0, rh = R.y1 - R.y0;
  const rc = V((R.x0 + R.x1) / 2, R.y0, (R.z0 + R.z1) / 2);
  arSun.position.set(rc.x + 4, 8, rc.z + 5); arSun.target.position.copy(rc);
  arScene.add(arSun, arSun.target);
  const arGrid = new THREE.GridHelper(18, 36, BLUE, BLUE);
  arGrid.material.transparent = true; arGrid.material.opacity = 0.22;
  arGrid.position.set(rc.x, R.y0 - 0.002, rc.z);
  ar.add(arGrid);
  const arFloor = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), new THREE.MeshStandardMaterial({ map: scanFloorTexture(renderer), roughness: 0.9, transparent: true }));
  arFloor.rotation.x = -Math.PI / 2; arFloor.position.set(rc.x, R.y0 + 0.01, rc.z); ar.add(arFloor);
  // dollhouse: only the two walls facing away from the camera are solid
  const arWallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, transparent: true, side: THREE.DoubleSide });
  const wBack = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), arWallMat); wBack.position.set(rc.x, R.y0 + rh / 2, R.z0); ar.add(wBack);
  const wL = new THREE.Mesh(new THREE.PlaneGeometry(rd, rh), arWallMat); wL.rotation.y = Math.PI / 2; wL.position.set(R.x0, R.y0 + rh / 2, rc.z); ar.add(wL);
  const roomBox = new THREE.BoxGeometry(rw, rh, rd); roomBox.translate(rc.x, R.y0 + rh / 2, rc.z);
  const roomEdges = outline(roomBox, { color: BLUE, opacity: 1 });
  roomEdges.material.depthTest = false; roomEdges.renderOrder = 8;
  ar.add(roomEdges);
  // a window (on the x0 wall) and a door (on the back wall)
  const openings = [];
  const wy0 = R.y0 + 0.9, wy1 = R.y0 + 2.2, wx = R.x0 + 0.01, bz = R.z0 + 0.01;
  openings.push([V(wx, wy0, -3.2), V(wx, wy0, -1.6)], [V(wx, wy0, -1.6), V(wx, wy1, -1.6)], [V(wx, wy1, -1.6), V(wx, wy1, -3.2)], [V(wx, wy1, -3.2), V(wx, wy0, -3.2)]);
  openings.push([V(-4.2, R.y0, bz), V(-4.2, R.y0 + 2.1, bz)], [V(-4.2, R.y0 + 2.1, bz), V(-3.3, R.y0 + 2.1, bz)], [V(-3.3, R.y0 + 2.1, bz), V(-3.3, R.y0, bz)]);
  const opPos = []; openings.forEach(([a, b]) => opPos.push(a.x, a.y, a.z, b.x, b.y, b.z));
  const opGeo = new THREE.BufferGeometry(); opGeo.setAttribute('position', new THREE.Float32BufferAttribute(opPos, 3));
  const opLines = new THREE.LineSegments(opGeo, new THREE.LineBasicMaterial({ color: 0xffb020, transparent: true, depthTest: false }));
  opLines.renderOrder = 8; ar.add(opLines);
  const dots = [];
  const dotGeo = new THREE.SphereGeometry(0.07, 12, 8);
  const dotMat = new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, depthTest: false });
  [[R.x0, R.z0], [R.x1, R.z0], [R.x0, R.z1], [R.x1, R.z1]].forEach(([x, z]) => [R.y0, R.y1].forEach((y) => {
    const d = new THREE.Mesh(dotGeo, dotMat); d.position.set(x, y, z); d.renderOrder = 9; ar.add(d); dots.push(d);
  }));
  const scanPlane = new THREE.Mesh(new THREE.PlaneGeometry(rw + 0.4, rh + 0.4),
    new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }));
  scanPlane.position.set(rc.x, R.y0 + rh / 2, R.z0);
  ar.add(scanPlane);
  arScene.add(ar);
  const arLook = V(rc.x, R.y0 + rh * 0.45, rc.z), arPos = new THREE.Vector3();
  const arRect = { x: 0, y: 0, w: 0, h: 0, on: false };
  const AR_BG = new THREE.Color(0x0e1a36);

  /* ---------- HTML labels projected from 3D */
  const labels = [];
  function label(html, pos, cls, op, inAR = false) {
    const el = document.createElement('div');
    el.className = `lbl ${cls}`;
    el.innerHTML = html;
    labelsEl.appendChild(el);
    labels.push({ el, pos, op, inAR, last: -1 });
  }
  const zDim = A.z1 + 2.2;
  label('7,5 m', V((A.x0 + A.x1) / 2, 0, zDim), 'lbl--dim', () => S.dims);
  label('10,0 m', V(A.x0 - 2.2, 0, (A.z0 + A.z1) / 2), 'lbl--dim', () => S.dims);
  label('10,6 m', V((B.x0 + B.x1) / 2, 0, zDim), 'lbl--dim', () => S.dims);
  label('6,2 m', V(B.x1 + 2.2, 0, (B.z0 + B.z1) / 2), 'lbl--dim', () => S.dims);
  label('<b>Byggevej 12</b><span>8240 Risskov</span>', V(A.apex, A.ridge + 1.4, -5), 'lbl--pin', () => S.pin);
  label('141 m²<span>støbeareal</span>', V(-3.4, 0.6, -4.6), 'lbl--area', () => S.area);
  label('4,2 m', V(rc.x, R.y0, R.z1), 'lbl--ar', () => span(S.scan, 0.35, 0.55) * S.ar, true);
  label('3,6 m', V(R.x1, R.y0, rc.z), 'lbl--ar', () => span(S.scan, 0.5, 0.7) * S.ar, true);
  label('2,5 m', V(R.x1, R.y0 + rh / 2, R.z0), 'lbl--ar', () => span(S.scan, 0.62, 0.82) * S.ar, true);
  label('Vindue 1,6×1,3', V(R.x0, wy1 + 0.3, -2.4), 'lbl--ar lbl--amber', () => span(S.scan, 0.75, 0.92) * S.ar, true);

  /* ---------- camera */
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  let shiftX = 0;
  const poseFov = (p) => {
    if (!p.cover) return p.fov;
    const aspect = stage.size.w / stage.size.h;
    if (aspect <= p.cover) return p.fov; // photo is scaled to the height: vertical framing matches
    return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(p.fov / 2)) * p.cover / aspect));
  };
  /** sideways shift; a photo-matched pose follows the photo's object-position crop instead */
  const poseShift = (p) => {
    const W = stage.size.w, H = stage.size.h;
    if (!p.cover) return W < 760 ? 0 : p.shift;
    if (W / H >= p.cover) return 0; // photo scaled to the width: no horizontal crop
    return -((p.coverX ?? 0.5) - 0.5) * (H * p.cover - W) / W;
  };
  function poseAt(k) {
    const i = Math.min(POSES.length - 2, Math.max(0, Math.floor(k)));
    const f = smooth(clamp01(k - i));
    const a = POSES[i], b = POSES[i + 1];
    // portrait screens: pull back so the model fits the narrow width (photo-matched poses stay exact)
    const aspect = stage.size.w / stage.size.h;
    const pull = (p) => (p.cover || aspect >= 1 ? 1 : Math.min(2.1, Math.max(1, 0.85 / aspect)));
    const az = lerp(a.az, b.az, f), el = lerp(a.el, b.el, f);
    const r = Math.exp(lerp(Math.log(a.r * pull(a)), Math.log(b.r * pull(b)), f));
    camLook.set(lerp(a.t[0], b.t[0], f), lerp(a.t[1], b.t[1], f), lerp(a.t[2], b.t[2], f));
    orbit(camLook, r, az, el, camPos);
    shiftX = lerp(poseShift(a), poseShift(b), f);
    camera.fov = lerp(poseFov(a), poseFov(b), f);
  }

  /* ---------- colours for dusk */
  const skyDay = new THREE.Color(0xffffff), skyDusk = new THREE.Color(0x7f95c8);
  const gDay = new THREE.Color(0xb8c2d0), gDusk = new THREE.Color(0x2a3350);
  const sunDay = new THREE.Color(0xffffff), sunDusk = new THREE.Color(0xb3c2ff);

  function measurePhone() {
    arRect.on = false;
    if (!phoneEl || S.ar <= 0.001) return;
    const b = phoneEl.getBoundingClientRect();
    if (b.width < 2) return;
    const k = b.width / (phoneEl.offsetWidth || b.width);
    const bw = (parseFloat(getComputedStyle(phoneEl).borderLeftWidth) || 0) * k;
    Object.assign(arRect, { x: b.left + bw, y: b.top + bw, w: b.width - 2 * bw, h: b.height - 2 * bw, on: true });
  }

  function renderAR(time, W, H) {
    const { x, y, w, h } = arRect;
    // dollhouse orbit that turns while the scan runs
    const aspect = w / h;
    arCam.fov = 40;
    arCam.aspect = aspect;
    const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) * aspect);
    const dist = (w < 260 ? 4.4 : 3.5) / Math.sin(hfov / 2);
    orbit(arLook, dist, lerp(46, 24, ease.io(S.scan)), 32, arPos);
    arCam.position.copy(arPos);
    arCam.lookAt(arLook);
    arCam.setViewOffset(w, h, 0, h * 0.06, w, h);
    arCam.updateProjectionMatrix();

    fade(ar, S.ar);
    const sweep = span(S.scan, 0, 0.6);
    scanPlane.position.z = lerp(R.z0, R.z1, sweep);
    scanPlane.material.opacity = 0.18 * (1 - span(S.scan, 0.55, 0.65)) * S.ar;
    roomEdges.material.opacity = span(S.scan, 0.08, 0.45) * S.ar;
    opLines.material.opacity = span(S.scan, 0.7, 0.85) * S.ar;
    arWallMat.opacity = (0.35 + 0.65 * span(S.scan, 0.2, 0.6)) * S.ar;
    const pulse = 1 + 0.25 * Math.sin(time * 4);
    dots.forEach((d, i) => { const k = span(S.scan, 0.1 + i * 0.04, 0.2 + i * 0.04); d.scale.setScalar(Math.max(0.001, k * pulse)); d.visible = k > 0.01; });

    renderer.setScissorTest(true);
    renderer.setScissor(x, H - y - h, w, h);
    renderer.setViewport(x, H - y - h, w, h);
    renderer.setClearColor(AR_BG, S.ar);
    renderer.clear();
    renderer.render(arScene, arCam);
    renderer.setClearColor(0x000000, 0);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
  }

  function render(time = 0) {
    const W = stage.size.w, H = stage.size.h;
    poseAt(S.cam);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.setViewOffset(W, H, -shiftX * W, 0, W, H);
    camera.updateProjectionMatrix();

    // blueprint + grid
    const planK = clamp01(S.plan);
    fpGeo.setDrawRange(0, Math.floor((fpPos.length / 3) * planK / 2) * 2);
    blueprint.material.opacity = 1 - 0.75 * S.slab;
    blueprint.visible = planK > 0.001;
    grid.material.opacity = S.grid * (1 - S.dusk) * (0.35 + 0.65 * S.intro);
    grid.visible = grid.material.opacity > 0.01;
    ground.material.opacity = 0.14 * (1 - S.dusk * 0.4) * S.shell;

    fade(wire, S.wire * (1 - S.walls) * S.shell);

    pit.visible = S.dig > 0.001 && S.slab < 0.999;
    pit.scale.y = Math.max(0.001, S.dig);
    fade(slab, S.shell);
    slab.visible = S.slab > 0.001 && S.shell > 0.002;
    slab.position.y = (1 - ease.out(S.slab)) * -0.55;

    // walls rising
    const h = FLOOR_Y + S.walls * (A.ridge - FLOOR_Y + 0.2);
    clip.constant = S.walls >= 0.999 ? 1e4 : h;
    walls.visible = S.walls > 0.001 && S.shell > 0.002;
    ring.position.y = h;
    ring.visible = S.walls > 0.001 && S.walls < 0.995;
    ring.material.opacity = Math.min(1, S.walls * 8) * (1 - span(S.walls, 0.9, 1));
    const wallOp = (1 - 0.82 * S.xray) * S.shell;
    wallMats.forEach((m) => { m.transparent = wallOp < 0.999; m.opacity = wallOp; m.depthWrite = wallOp > 0.6; });
    wood.opacity = wallOp;
    wood.emissiveIntensity = S.glow * 0.5;

    // windows, door
    windows.visible = S.windows > 0.001 && S.shell > 0.002;
    glassMat.opacity = S.windows * S.shell * (1 - 0.6 * S.xray);
    frameMat.opacity = S.windows * S.shell;
    glassMat.emissiveIntensity = S.glow * 2.4;
    glassMat.color.setRGB(lerp(0.08, 0.35, S.glow), lerp(0.13, 0.25, S.glow), lerp(0.22, 0.12, S.glow));
    doorMat.opacity = S.windows * S.shell;
    doorMat.emissiveIntensity = S.glow * 0.8;

    // roofs
    roofs.visible = S.roof > 0.001 && S.shell > 0.002;
    roofs.position.y = roofRest.y + (1 - ease.out(S.roof)) * 6;
    roofMat.opacity = clamp01(S.roof * 2.5) * S.shell * (1 - 0.7 * S.xray);
    roofMat.depthWrite = roofMat.opacity > 0.6;

    fade(scaffold, S.scaf * S.shell);
    fade(services, S.xray * S.shell);

    // light: day -> blue hour
    hemi.color.copy(skyDay).lerp(skyDusk, S.dusk);
    hemi.groundColor.copy(gDay).lerp(gDusk, S.dusk);
    hemi.intensity = lerp(1.25, 1.05, S.dusk);
    sun.color.copy(sunDay).lerp(sunDusk, S.dusk);
    sun.intensity = lerp(2.4, 0.9, S.dusk);
    scene.environmentIntensity = lerp(0.6, 0.4, S.dusk);
    if (scene.fog) scene.fog.color.set(S.dusk > 0.5 ? '#4a64a0' : '#f5f7fa');

    renderer.render(scene, camera);
    measurePhone();
    if (arRect.on) renderAR(time, W, H);

    // labels
    labels.forEach((L) => {
      const o = clamp01(L.op());
      if (o <= 0.001 || (L.inAR && !arRect.on)) { if (L.last !== 0) { L.el.style.opacity = 0; L.last = 0; } return; }
      let x, y, behind;
      if (L.inAR) {
        const p = L.pos.clone().project(arCam);
        x = arRect.x + (p.x * 0.5 + 0.5) * arRect.w; y = arRect.y + (-p.y * 0.5 + 0.5) * arRect.h; behind = p.z > 1;
      } else ({ x, y, behind } = project(L.pos, camera, W, H));
      L.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      L.el.style.opacity = behind ? 0 : o.toFixed(3);
      L.last = o;
    });
  }

  return {
    S, render, stage, POSES, CENTER, A, B,
    layout() { stage.resize(); },
    /** world point -> screen px (for HTML that follows the model) */
    project: (v) => project(v, camera, stage.size.w, stage.size.h),
  };
}
