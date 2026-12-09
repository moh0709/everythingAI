// BYG SMART: the procedural villa ("arkitektmodel") that builds itself.
// Two gabled volumes, like the BYG SMART logo: A (tall, gable to the street)
// and B (low, ridge along the street). main.js tweens the numbers in `S`;
// render() turns them into a picture. No model files: primitives + canvas.
import * as THREE from 'three';
import { createStage } from '../omniware/three/stage.js';
import { orbit, project } from '../omniware/three/camera.js';
import { canvasTexture, strutMesh, outline, fade, clamp01, lerp, ease, span } from '../omniware/three/kit.js';

const BLUE = 0x1e5fff;
const FLOOR_Y = 0.3;                // top of the slab
const T = 0.3;                      // wall thickness
const A = { x0: -7.5, x1: 0, z0: -10, z1: 0, eave: 5.6, ridge: 9.2 };
const B = { x0: 0, x1: 9, z0: -9, z1: -2, eave: 3.1, ridge: 6.0 };
const ROOM = { x0: -6.9, x1: -2.7, z0: -3.95, z1: -0.35, y0: FLOOR_Y, y1: FLOOR_Y + 2.5 }; // 4,2 x 3,6 x 2,5 m
const CENTER = new THREE.Vector3(0.2, 3, -5);

/* Camera poses (S.cam walks through them; fractional = blend). shift moves the
   picture sideways in screen widths (+ = right) so copy can sit beside it. */
const POSES = [
  { az: -38, el: 52, r: 44, t: [0.5, 0, -5], shift: 0.2, fov: 30 },     // 0 hero: blueprint from above
  { az: -24, el: 30, r: 40, t: [0.5, 1.5, -5], shift: 0.2, fov: 30 },   // 1 address / BBR
  { az: -44, el: 34, r: 30, t: [0, 0.5, -5], shift: -0.18, fov: 30 },   // 2 foundation (copy on the right)
  { az: -30, el: 14, r: 41, t: [0.6, 3.2, -5], shift: 0.2, fov: 30 },   // 3 build (Gantt)
  { az: -14, el: 6, r: 5.4, t: [-4.8, 1.6, -2.6], shift: 0, fov: 40 },  // 4 at the window
  { az: -10, el: 4, r: 1.2, t: [-4.8, 1.55, -2.6], shift: 0, fov: 58 }, // 5 inside: AR scan
  { az: -27.5, el: 6.5, r: 38, t: [0.9, 3.4, -5.2], shift: 0, fov: 30 }, // 6 reveal: matches villa.webp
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
  }, { repeat: [3, 1] });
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

/** wall in the XY plane, outer face at z = zFace, thickness grows toward -z if inward = -1 */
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
  const w = a1 - a0, h = y1 - y0, f = 0.06;
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), mats.glass);
  g.add(glass);
  const bar = (bw, bh, x, y) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.08), mats.frame); b.position.set(x, y, 0.01); g.add(b); };
  bar(w, f, 0, h / 2 - f / 2); bar(w, f, 0, -h / 2 + f / 2); bar(f, h, -w / 2 + f / 2, 0); bar(f, h, w / 2 - f / 2, 0);
  if (w > 2.4) bar(f * 0.8, h, 0, 0); // mullion on wide glazing
  if (plane === 'xy') g.position.set((a0 + a1) / 2, (y0 + y1) / 2, at);
  else { g.rotation.y = Math.PI / 2; g.position.set(at, (y0 + y1) / 2, (a0 + a1) / 2); }
  group.add(g);
  return g;
}

/* ------------------------------------------------------------ the stage */
export function createHouse(canvas, { labelsEl }) {
  const stage = createStage(canvas, {
    fov: 30, background: '#f5f7fa', fog: [80, 260], shadowBox: 22,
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
  // plot boundary (dashed feel via short segments)
  const plot = { x0: -14, x1: 15, z0: -18, z1: 8 };
  for (const [a, b] of box2(plot)) {
    const n = Math.round(a.distanceTo(b) / 1.2);
    for (let i = 0; i < n; i += 2) fp.push([a.clone().lerp(b, i / n), a.clone().lerp(b, (i + 1) / n)]);
  }
  // dimension lines with ticks
  const dim = (a, b, off) => {
    const o = off.clone();
    const aa = a.clone().add(o), bb = b.clone().add(o);
    fp.push([aa, bb]);
    const tick = o.clone().normalize().multiplyScalar(0.45);
    fp.push([aa.clone().sub(tick), aa.clone().add(tick)], [bb.clone().sub(tick), bb.clone().add(tick)]);
  };
  dim(P(A.x0, A.z1), P(A.x1, A.z1), new THREE.Vector3(0, 0, 2.2));
  dim(P(A.x0, A.z0), P(A.x0, A.z1), new THREE.Vector3(-2.2, 0, 0));
  dim(P(B.x0, B.z1), P(B.x1, B.z1), new THREE.Vector3(0, 0, 4.2));
  dim(P(B.x1, B.z0), P(B.x1, B.z1), new THREE.Vector3(2.2, 0, 0));
  const fpPos = [];
  fp.forEach(([a, b]) => fpPos.push(a.x, a.y, a.z, b.x, b.y, b.z));
  const fpGeo = new THREE.BufferGeometry();
  fpGeo.setAttribute('position', new THREE.Float32BufferAttribute(fpPos, 3));
  const blueprint = new THREE.LineSegments(fpGeo, new THREE.LineBasicMaterial({ color: BLUE, transparent: true }));
  scene.add(blueprint);

  /* ---------- wireframe of the finished volumes ("the plan") */
  const prismA = extrude(shapeFrom([[A.x0, FLOOR_Y], [A.x1, FLOOR_Y], [A.x1, A.eave], [(A.x0 + A.x1) / 2, A.ridge], [A.x0, A.eave]]), A.z1 - A.z0);
  prismA.translate(0, 0, A.z0);
  const prismB = extrude(shapeFrom([[-B.z1, FLOOR_Y], [-B.z0, FLOOR_Y], [-B.z0, B.eave], [-(B.z0 + B.z1) / 2, B.ridge], [-B.z1, B.eave]]), B.x1 - B.x0);
  prismB.rotateY(Math.PI / 2); prismB.translate(B.x0, 0, 0);
  const wire = new THREE.Group();
  wire.add(outline(prismA, { color: BLUE, opacity: 0.9 }), outline(prismB, { color: BLUE, opacity: 0.9 }));
  scene.add(wire);

  /* ---------- excavation + slab */
  const pitMat = new THREE.MeshStandardMaterial({ color: 0x9c8f7d, roughness: 1, side: THREE.BackSide });
  const pit = new THREE.Group();
  [A, B].forEach((r) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(r.x1 - r.x0 + 1.4, 1.2, r.z1 - r.z0 + 1.4), pitMat);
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

  /* ---------- walls (clay), revealed bottom-up by a clipping plane */
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const clay = new THREE.MeshStandardMaterial({ color: 0xf3f1ec, roughness: 0.88, metalness: 0, clippingPlanes: [clip], side: THREE.DoubleSide });
  const walls = new THREE.Group();
  const yF = FLOOR_Y;
  const aMid = (A.x0 + A.x1) / 2;
  const gableA = [[A.x0, yF], [A.x1, yF], [A.x1, A.eave], [aMid, A.ridge], [A.x0, A.eave]];
  const winA1 = rect(-6.7, 0.5, -1.4, 2.95);  // ground floor glazing
  const winA2 = rect(-5.6, 3.65, -2.4, 5.45); // first floor
  walls.add(wallXY(gableA, [winA1, winA2], A.z1 - T, clay));
  walls.add(wallXY(gableA, [rect(-4.6, 3.8, -2.9, 5.2)], A.z0, clay));
  const winAL = rect(-7.6, 0.6, -5.4, 2.9).map(([z, y]) => [z, y]); // (z, y)
  walls.add(wallZY(rect(A.z0, yF, A.z1, A.eave), [winAL, rect(-3.2, 3.7, -1.6, 5.3)], A.x0, clay));
  walls.add(wallZY(rect(A.z0, yF, A.z1, A.eave), [], A.x1 - T, clay));
  const winB1 = rect(4.4, 0.5, 8.2, 2.75);
  const doorB = rect(0.5, yF, 2.3, 2.55);
  walls.add(wallXY(rect(B.x0, yF, B.x1, B.eave), [winB1, doorB], B.z1 - T, clay));
  walls.add(wallXY(rect(B.x0, yF, B.x1, B.eave), [rect(3, 0.9, 6, 2.6)], B.z0, clay));
  const bMid = (B.z0 + B.z1) / 2;
  const gableB = [[B.z0, yF], [B.z1, yF], [B.z1, B.eave], [bMid, B.ridge], [B.z0, B.eave]];
  walls.add(wallZY(gableB, [rect(-6.6, 3.45, -4.4, 5.25), rect(-4.2, 0.6, -2.6, 2.6)], B.x1 - T, clay));
  scene.add(walls);
  const wallMats = [clay];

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
  pane(windows, 'xy', -6.7, 0.5, -1.4, 2.95, zA, winMats);
  pane(windows, 'xy', -5.6, 3.65, -2.4, 5.45, zA, winMats);
  pane(windows, 'xy', 4.4, 0.5, 8.2, 2.75, zB, winMats);
  pane(windows, 'zy', -7.6, 0.6, -5.4, 2.9, A.x0 + 0.14, winMats);
  pane(windows, 'zy', -3.2, 3.7, -1.6, 5.3, A.x0 + 0.14, winMats);
  pane(windows, 'zy', -6.6, 3.45, -4.4, 5.25, B.x1 - 0.14, winMats);
  pane(windows, 'zy', -4.2, 0.6, -2.6, 2.6, B.x1 - 0.14, winMats);
  const oak = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.25, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xb98652, roughness: 0.7, transparent: true, emissive: new THREE.Color('#5a3214'), emissiveIntensity: 0 }));
  oak.position.set(1.4, yF + 1.12, B.z1 - 0.9);
  windows.add(oak);
  scene.add(windows);

  /* ---------- roofs (slide down into place) */
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: seamTexture(renderer), roughness: 0.55, metalness: 0.35, transparent: true });
  const roofs = new THREE.Group();
  const th = 0.22;
  const aRun = (A.x1 - A.x0) / 2, aRise = A.ridge - A.eave;
  const aAng = Math.atan2(aRise, aRun), aLen = Math.hypot(aRun, aRise) + 0.12;
  [-1, 1].forEach((s) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(aLen, th, A.z1 - A.z0 + 0.12), roofMat);
    const mx = aMid + s * aRun / 2, my = (A.eave + A.ridge) / 2;
    m.rotation.z = -s * aAng;
    m.position.set(mx - Math.sin(-s * aAng) * -th / 2, my + Math.cos(aAng) * th / 2, (A.z0 + A.z1) / 2);
    m.castShadow = true;
    roofs.add(m);
  });
  const bRun = (B.z1 - B.z0) / 2, bRise = B.ridge - B.eave;
  const bAng = Math.atan2(bRise, bRun), bLen = Math.hypot(bRun, bRise) + 0.12;
  [-1, 1].forEach((s) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(B.x1 - B.x0 + 0.06, th, bLen), roofMat);
    m.rotation.x = s * bAng;
    m.position.set((B.x0 + B.x1) / 2 + 0.03, (B.eave + B.ridge) / 2 + Math.cos(bAng) * th / 2, bMid + s * bRun / 2);
    m.castShadow = true;
    roofs.add(m);
  });
  // skylight on B's street-side slope
  const sky = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 1.3), glassMat);
  sky.rotation.x = bAng;
  sky.position.set(3.3, (B.eave + B.ridge) / 2 + 0.2, bMid + bRun / 2 + 0.05);
  roofs.add(sky);
  scene.add(roofs);
  const roofRest = roofs.position.clone();

  /* ---------- scaffold around A */
  const scafSegs = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const sx0 = A.x0 - 1.1, sx1 = A.x1 + 0.6, sz = A.z1 + 1.1;
  for (let x = sx0; x <= sx1 + 0.01; x += 2.15) scafSegs.push([V(x, 0, sz), V(x, 7.2, sz)], [V(x, 0, sz - 0.8), V(x, 7.2, sz - 0.8)]);
  for (let z = A.z0; z <= A.z1 + 1.11; z += 2.2) scafSegs.push([V(sx0, 0, z), V(sx0, 7.2, z)], [V(sx0 + 0.8, 0, z), V(sx0 + 0.8, 7.2, z)]);
  for (let y = 2; y <= 7.2; y += 2) {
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
  // underfloor heating loops in A
  const loop = [];
  for (let i = 0; i < 9; i++) { const x = -7 + i * 0.75; loop.push([x, 0.36, -9.4], [x, 0.36, -0.7], [x + 0.37, 0.36, -0.7], [x + 0.37, 0.36, -9.4]); }
  tube(loop.slice(0, -1), VVS, 0.035);
  tube([[-0.6, 0.4, -9.4], [-0.6, 5.2, -9.4], [3.5, 3.0, -8.6], [7.8, 3.0, -8.6], [7.8, 0.6, -8.6]], VVS, 0.06);
  // electrical: board + runs to points
  tube([[-7.1, 1.4, -9.5], [-7.1, 2.6, -9.5], [-7.1, 2.6, -1], [-1.2, 2.6, -1], [-1.2, 1.2, -0.6]], EL);
  tube([[-7.1, 2.6, -5], [-7.1, 5.0, -5], [-1, 5.0, -5], [-1, 5.0, -8.5]], EL);
  tube([[-0.4, 2.6, -2.6], [4.5, 2.7, -2.6], [8.4, 2.7, -2.6], [8.4, 1.0, -4]], EL);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.6), new THREE.MeshBasicMaterial({ color: EL, transparent: true, depthTest: false }));
  board.position.set(-7.1, 1.3, -9.4); board.renderOrder = 6; services.add(board);
  scene.add(services);

  /* ---------- AR scan room (inside A) */
  const ar = new THREE.Group();
  const R = ROOM, rw = R.x1 - R.x0, rd = R.z1 - R.z0, rh = R.y1 - R.y0;
  const rc = V((R.x0 + R.x1) / 2, R.y0, (R.z0 + R.z1) / 2);
  const arFloor = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), new THREE.MeshStandardMaterial({ map: scanFloorTexture(renderer), roughness: 0.9, transparent: true }));
  arFloor.rotation.x = -Math.PI / 2; arFloor.position.set(rc.x, R.y0 + 0.01, rc.z); ar.add(arFloor);
  const arWallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, transparent: true, side: THREE.DoubleSide });
  const wBack = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), arWallMat); wBack.position.set(rc.x, R.y0 + rh / 2, R.z0); ar.add(wBack);
  const wL = new THREE.Mesh(new THREE.PlaneGeometry(rd, rh), arWallMat); wL.rotation.y = Math.PI / 2; wL.position.set(R.x0, R.y0 + rh / 2, rc.z); ar.add(wL);
  const wR = wL.clone(); wR.position.x = R.x1; ar.add(wR);
  const roomBox = new THREE.BoxGeometry(rw, rh, rd); roomBox.translate(rc.x, R.y0 + rh / 2, rc.z);
  const roomEdges = outline(roomBox, { color: BLUE, opacity: 1 });
  roomEdges.material.depthTest = false; roomEdges.renderOrder = 8;
  ar.add(roomEdges);
  // a window and a door outline on the walls
  const openings = [];
  const wy0 = R.y0 + 0.9, wy1 = R.y0 + 2.2;
  openings.push([V(R.x0 + 0.01, wy0, -3.2), V(R.x0 + 0.01, wy0, -1.6)], [V(R.x0 + 0.01, wy0, -1.6), V(R.x0 + 0.01, wy1, -1.6)], [V(R.x0 + 0.01, wy1, -1.6), V(R.x0 + 0.01, wy1, -3.2)], [V(R.x0 + 0.01, wy1, -3.2), V(R.x0 + 0.01, wy0, -3.2)]);
  openings.push([V(-4.2, R.y0, R.z0 + 0.01), V(-4.2, R.y0 + 2.1, R.z0 + 0.01)], [V(-4.2, R.y0 + 2.1, R.z0 + 0.01), V(-3.3, R.y0 + 2.1, R.z0 + 0.01)], [V(-3.3, R.y0 + 2.1, R.z0 + 0.01), V(-3.3, R.y0, R.z0 + 0.01)]);
  const opPos = []; openings.forEach(([a, b]) => opPos.push(a.x, a.y, a.z, b.x, b.y, b.z));
  const opGeo = new THREE.BufferGeometry(); opGeo.setAttribute('position', new THREE.Float32BufferAttribute(opPos, 3));
  const opLines = new THREE.LineSegments(opGeo, new THREE.LineBasicMaterial({ color: 0xffb020, transparent: true, depthTest: false }));
  opLines.renderOrder = 8; ar.add(opLines);
  // corner points
  const dots = [];
  const dotGeo = new THREE.SphereGeometry(0.05, 12, 8);
  const dotMat = new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, depthTest: false });
  [[R.x0, R.z0], [R.x1, R.z0], [R.x0, R.z1], [R.x1, R.z1]].forEach(([x, z]) => [R.y0, R.y1].forEach((y) => {
    const d = new THREE.Mesh(dotGeo, dotMat); d.position.set(x, y, z); d.renderOrder = 9; ar.add(d); dots.push(d);
  }));
  // scan plane sweeping from the back wall toward us
  const scanPlane = new THREE.Mesh(new THREE.PlaneGeometry(rw + 0.4, rh + 0.4),
    new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }));
  scanPlane.position.set(rc.x, R.y0 + rh / 2, R.z0);
  ar.add(scanPlane);
  const arLight = new THREE.PointLight(0xffffff, 0, 12, 1.5);
  arLight.position.set(rc.x, R.y1 - 0.3, rc.z + 0.5);
  ar.add(arLight);
  scene.add(ar);

  /* ---------- HTML labels projected from 3D */
  const labels = [];
  function label(html, pos, cls, op) {
    const el = document.createElement('div');
    el.className = `lbl ${cls}`;
    el.innerHTML = html;
    labelsEl.appendChild(el);
    labels.push({ el, pos, op, last: -1 });
  }
  label('7,5 m', V(aMid, 0, A.z1 + 2.2), 'lbl--dim', () => S.dims);
  label('10,0 m', V(A.x0 - 2.2, 0, (A.z0 + A.z1) / 2), 'lbl--dim', () => S.dims);
  label('9,0 m', V((B.x0 + B.x1) / 2, 0, B.z1 + 4.2), 'lbl--dim', () => S.dims);
  label('7,0 m', V(B.x1 + 2.2, 0, bMid), 'lbl--dim', () => S.dims);
  label('<b>Byggevej 12</b><span>8240 Risskov</span>', V(0, 10.5, -5), 'lbl--pin', () => S.pin);
  label('141 m²<span>støbeareal</span>', V(-3.4, 0.6, -4.6), 'lbl--area', () => S.area);
  label('4,2 m', V(rc.x, R.y0, R.z0), 'lbl--ar', () => span(S.scan, 0.35, 0.55));
  label('3,6 m', V(R.x1, R.y0, rc.z), 'lbl--ar', () => span(S.scan, 0.5, 0.7));
  label('2,5 m', V(R.x0, R.y0 + rh / 2, R.z0), 'lbl--ar', () => span(S.scan, 0.62, 0.82));
  label('Vindue 1,6 × 1,3', V(R.x0, wy1 + 0.18, -2.4), 'lbl--ar lbl--amber', () => span(S.scan, 0.75, 0.92));

  /* ---------- camera */
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  let shiftX = 0;
  function poseAt(k) {
    const i = Math.min(POSES.length - 2, Math.max(0, Math.floor(k)));
    const f = smooth(clamp01(k - i));
    const a = POSES[i], b = POSES[i + 1];
    const az = lerp(a.az, b.az, f), el = lerp(a.el, b.el, f), r = Math.exp(lerp(Math.log(a.r), Math.log(b.r), f));
    camLook.set(lerp(a.t[0], b.t[0], f), lerp(a.t[1], b.t[1], f), lerp(a.t[2], b.t[2], f));
    orbit(camLook, r, az, el, camPos);
    shiftX = lerp(a.shift, b.shift, f) * (stage.size.w < 760 ? 0 : 1);
    camera.fov = lerp(a.fov, b.fov, f);
  }

  /* ---------- colours for dusk */
  const skyDay = new THREE.Color(0xffffff), skyDusk = new THREE.Color(0x5d77b4);
  const gDay = new THREE.Color(0xb8c2d0), gDusk = new THREE.Color(0x1d2438);
  const sunDay = new THREE.Color(0xffffff), sunDusk = new THREE.Color(0x9fb4ff);

  function render(time = 0) {
    const W = stage.size.w, H = stage.size.h;
    // camera
    poseAt(S.cam);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.setViewOffset(W, H, -shiftX * W, 0, W, H);
    camera.updateProjectionMatrix();

    // blueprint + grid
    const planK = clamp01(S.plan);
    fpGeo.setDrawRange(0, Math.floor((fpPos.length / 3) * planK / 2) * 2);
    blueprint.material.opacity = 1 - 0.75 * S.slab - 0.25 * S.dusk;
    blueprint.visible = planK > 0.001 && S.dusk < 0.98;
    grid.material.opacity = S.grid * (1 - S.dusk) * (0.35 + 0.65 * S.intro);
    grid.visible = grid.material.opacity > 0.01;
    ground.material.opacity = 0.14 * (1 - S.dusk * 0.6) * S.shell;

    // wireframe plan
    fade(wire, S.wire * (1 - S.walls) * S.shell);

    // excavation and slab
    pit.visible = S.dig > 0.001 && S.slab < 0.999;
    pit.scale.y = Math.max(0.001, S.dig);
    pit.position.y = 0;
    slab.visible = S.slab > 0.001;
    slab.position.y = (1 - ease.out(S.slab)) * -0.55;
    fade(slab, S.shell);

    // walls rising
    const h = FLOOR_Y + S.walls * (A.ridge - FLOOR_Y + 0.2);
    clip.constant = S.walls >= 0.999 ? 1e4 : h;
    walls.visible = S.walls > 0.001 && S.shell > 0.002;
    ring.position.y = h;
    ring.visible = S.walls > 0.001 && S.walls < 0.995;
    ring.material.opacity = Math.min(1, S.walls * 8) * (1 - span(S.walls, 0.9, 1));
    const wallOp = (1 - 0.82 * S.xray) * S.shell;
    wallMats.forEach((m) => { m.transparent = wallOp < 0.999; m.opacity = wallOp; m.depthWrite = wallOp > 0.6; });

    // windows, door
    windows.visible = S.windows > 0.001 && S.shell > 0.002;
    glassMat.opacity = S.windows * S.shell * (1 - 0.6 * S.xray);
    frameMat.opacity = S.windows * S.shell;
    glassMat.emissiveIntensity = S.glow * 2.2;
    glassMat.color.setRGB(lerp(0.08, 0.35, S.glow), lerp(0.13, 0.25, S.glow), lerp(0.22, 0.12, S.glow));
    oak.material.opacity = S.windows * S.shell;
    oak.material.emissiveIntensity = S.glow * 1.2;

    // roofs
    roofs.visible = S.roof > 0.001 && S.shell > 0.002;
    roofs.position.y = roofRest.y + (1 - ease.out(S.roof)) * 6;
    roofMat.opacity = clamp01(S.roof * 2.5) * S.shell * (1 - 0.7 * S.xray);
    roofMat.depthWrite = roofMat.opacity > 0.6;

    // scaffold, services
    fade(scaffold, S.scaf * S.shell);
    fade(services, S.xray * S.shell);

    // AR room
    fade(ar, S.ar);
    if (S.ar > 0.001) {
      const sweep = span(S.scan, 0, 0.6);
      scanPlane.position.z = lerp(R.z0, R.z1, sweep);
      scanPlane.material.opacity = 0.16 * (1 - span(S.scan, 0.55, 0.65)) * S.ar;
      roomEdges.material.opacity = span(S.scan, 0.08, 0.45) * S.ar;
      opLines.material.opacity = span(S.scan, 0.7, 0.85) * S.ar;
      const pulse = 1 + 0.25 * Math.sin(time * 4);
      dots.forEach((d, i) => { const k = span(S.scan, 0.1 + i * 0.04, 0.2 + i * 0.04); d.scale.setScalar(k * pulse); d.visible = k > 0.01; });
      arLight.intensity = 6 * S.ar;
    }

    // light: day -> blue hour
    hemi.color.copy(skyDay).lerp(skyDusk, S.dusk);
    hemi.groundColor.copy(gDay).lerp(gDusk, S.dusk);
    hemi.intensity = lerp(1.25, 0.75, S.dusk);
    sun.color.copy(sunDay).lerp(sunDusk, S.dusk);
    sun.intensity = lerp(2.4, 0.55, S.dusk);
    scene.environmentIntensity = lerp(0.6, 0.32, S.dusk);
    if (scene.fog) scene.fog.color.set(S.dusk > 0.5 ? '#3a5592' : '#f5f7fa');

    renderer.render(scene, camera);

    // labels
    labels.forEach((L) => {
      const o = clamp01(L.op());
      if (o <= 0.001) { if (L.last !== 0) { L.el.style.opacity = 0; L.last = 0; } return; }
      const p = project(L.pos, camera, W, H);
      L.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      L.el.style.opacity = p.behind ? 0 : o.toFixed(3);
      L.last = o;
    });
  }

  return {
    S, render, stage, POSES, CENTER,
    layout() { stage.resize(); },
    /** world point -> screen px (for HTML that follows the model) */
    project: (v) => project(v, camera, stage.size.w, stage.size.h),
  };
}
