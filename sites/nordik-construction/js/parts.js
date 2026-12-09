// Procedural 3D parts: crane, hook block, shipping container, truck.
// Everything is built from primitives + canvas textures (no model files).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { BRAND } from './brand.js';

export const ORANGE = 0xf2601e;
const ORANGE_CSS = '#f2601e';

/* ------------------------------------------------------------------ helpers */
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function toTexture(c, renderer) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.needsUpdate = true;
  return t;
}
const v3 = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);

// Builds an InstancedMesh of thin boxes ("struts") from a list of [a, b] segments.
export function strutMesh(segments, thickness, material) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, material, segments.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  segments.forEach(([a, b, t], i) => {
    const dir = v3.copy(b).sub(a);
    const len = dir.length();
    q.setFromUnitVectors(up, dir.normalize());
    const th = t || thickness;
    s.set(th, len, th);
    m.compose(a.clone().add(b).multiplyScalar(0.5), q, s);
    mesh.setMatrixAt(i, m);
  });
  mesh.castShadow = true;
  return mesh;
}

// Square lattice from p0 to p1 with given width; returns segments.
function latticeSegments(p0, p1, w, steps, chordT, braceT) {
  const segs = [];
  const axis = p1.clone().sub(p0);
  const len = axis.length();
  axis.normalize();
  // two perpendicular vectors
  const ref = Math.abs(axis.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(axis, ref).normalize().multiplyScalar(w / 2);
  const v = new THREE.Vector3().crossVectors(axis, u).normalize().multiplyScalar(w / 2);
  const corners = [u.clone().add(v), u.clone().sub(v), u.clone().negate().sub(v), u.clone().negate().add(v)];
  const at = (k, c) => p0.clone().addScaledVector(axis, (len * k) / steps).add(corners[c]);
  for (let c = 0; c < 4; c++) segs.push([at(0, c), at(steps, c), chordT]);
  for (let k = 0; k < steps; k++) {
    for (let c = 0; c < 4; c++) {
      const n = (c + 1) % 4;
      segs.push([at(k, c), at(k, n), braceT]);
      segs.push([k % 2 ? at(k, c) : at(k, n), k % 2 ? at(k + 1, n) : at(k + 1, c), braceT]);
    }
  }
  for (let c = 0; c < 4; c++) segs.push([at(steps, c), at(steps, (c + 1) % 4), braceT]);
  return segs;
}

/* ------------------------------------------------------------------ crane */
// Luffing-jib tower crane: base at origin, mast up y, jib rising to +x.
export function buildCrane({ mastHeight = 46, jibLength = 64, jibAngle = 0.5, color = ORANGE } = {}) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.7 });
  const W = 2.0;
  const segs = latticeSegments(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, mastHeight, 0), W, Math.round(mastHeight / 2.4), 0.16, 0.07);
  // slewing unit / turntable
  const top = mastHeight;
  // jib (luffing): from pivot at the mast top-right, rising
  const pivot = new THREE.Vector3(0.9, top + 1.6, 0);
  const jibEnd = pivot.clone().add(new THREE.Vector3(Math.cos(jibAngle), Math.sin(jibAngle), 0).multiplyScalar(jibLength));
  segs.push(...latticeSegments(pivot, jibEnd, 1.4, Math.round(jibLength / 2.2), 0.12, 0.05));
  // counter-jib to -x
  const cj0 = new THREE.Vector3(-0.9, top + 1.6, 0), cj1 = new THREE.Vector3(-14, top + 1.6, 0);
  segs.push(...latticeSegments(cj0, cj1, 1.6, 6, 0.12, 0.06));
  // A-frame / tower head + ties
  const apex = new THREE.Vector3(0, top + 9, 0);
  segs.push([new THREE.Vector3(-1, top + 1, 1), apex, 0.18], [new THREE.Vector3(1, top + 1, 1), apex, 0.18],
            [new THREE.Vector3(-1, top + 1, -1), apex, 0.18], [new THREE.Vector3(1, top + 1, -1), apex, 0.18]);
  segs.push([apex, jibEnd.clone().lerp(pivot, 0.35), 0.05], [apex, cj1, 0.05]);
  g.add(strutMesh(segs, 0.1, mat));

  // turntable + cab + counterweight
  const turn = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.0, 20), mat);
  turn.position.set(0, top + 0.6, 0); g.add(turn);
  const cab = new THREE.Mesh(new RoundedBoxGeometry(2.2, 2.2, 2.0, 2, 0.25), new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.5 }));
  cab.position.set(1.9, top - 0.4, 1.4); cab.castShadow = true; g.add(cab);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 0.05), new THREE.MeshStandardMaterial({ color: 0x0c1218, roughness: 0.1, metalness: 0.6 }));
  glass.position.set(2.0, top - 0.2, 2.43); g.add(glass);
  const cw = new THREE.Mesh(new THREE.BoxGeometry(3.6, 5.2, 2.4), dark);
  cw.position.set(-12, top - 1.2, 0); cw.castShadow = true; g.add(cw);
  const mach = new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, 1.8), new THREE.MeshStandardMaterial({ color: 0xd9dde1, roughness: 0.6 }));
  mach.position.set(-7, top + 2.6, 0); g.add(mach);
  g.userData.jibEnd = jibEnd;
  return g;
}

/* ------------------------------------------------------------------ hook block */
export function buildHook() {
  const g = new THREE.Group();
  const orange = new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.45, metalness: 0.2 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.35, metalness: 0.7 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 0.5 });
  // block: side plates + sheaves (origin = top of block where the falls enter)
  const plateGeo = new RoundedBoxGeometry(1.25, 1.55, 0.14, 3, 0.18);
  [-0.26, 0.26].forEach((z) => {
    const p = new THREE.Mesh(plateGeo, orange);
    p.position.set(0, -0.95, z); p.castShadow = true; g.add(p);
  });
  [-0.18, 0.0, 0.18].forEach((z, i) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.09, 28), i === 1 ? white : steel);
    s.rotation.x = Math.PI / 2; s.position.set(0, -0.62, z); g.add(s);
  });
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.27, 0.12, 0.68), white);
  band.position.set(0, -1.18, 0); g.add(band);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 12), steel);
  pin.rotation.x = Math.PI / 2; pin.position.set(0, -0.62, 0); g.add(pin);
  // shank + hook
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.55, 14), steel);
  shank.position.set(0, -1.95, 0); g.add(shank);
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 6), steel);
  nut.position.set(0, -1.72, 0); g.add(nut);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.11, 12, 32, Math.PI * 1.45), steel);
  hook.rotation.z = Math.PI * 0.62;
  hook.position.set(0.0, -2.55, 0); hook.castShadow = true; g.add(hook);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), steel);
  tip.position.set(-0.33, -2.38, 0); g.add(tip);
  g.userData.hookPoint = new THREE.Vector3(0, -2.86, 0); // where slings gather
  return g;
}

/* ------------------------------------------------------------------ textures */
function corrugation(ctx, w, h, step, alpha = 1) {
  for (let x = 0; x < w; x += step) {
    const gr = ctx.createLinearGradient(x, 0, x + step, 0);
    gr.addColorStop(0, `rgba(255,255,255,${0.07 * alpha})`);
    gr.addColorStop(0.3, 'rgba(255,255,255,0)');
    gr.addColorStop(0.55, `rgba(0,0,0,${0.32 * alpha})`);
    gr.addColorStop(0.8, `rgba(0,0,0,${0.08 * alpha})`);
    gr.addColorStop(1, `rgba(255,255,255,${0.07 * alpha})`);
    ctx.fillStyle = gr;
    ctx.fillRect(x, 0, step, h);
  }
}
function frameEdge(ctx, w, h, t) {
  ctx.fillStyle = '#0b0b0c';
  ctx.fillRect(0, 0, w, t); ctx.fillRect(0, h - t, w, t);
  ctx.fillRect(0, 0, t, h); ctx.fillRect(w - t, 0, t, h);
}
export function drawIBeam(ctx, cx, cy, H, W, color) {
  const tf = H * 0.17, tw = W * 0.26, r = W * 0.09;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - W / 2, cy - H / 2);
  ctx.lineTo(cx + W / 2, cy - H / 2);
  ctx.lineTo(cx + W / 2, cy - H / 2 + tf);
  ctx.lineTo(cx + tw / 2 + r, cy - H / 2 + tf);
  ctx.quadraticCurveTo(cx + tw / 2, cy - H / 2 + tf, cx + tw / 2, cy - H / 2 + tf + r);
  ctx.lineTo(cx + tw / 2, cy + H / 2 - tf - r);
  ctx.quadraticCurveTo(cx + tw / 2, cy + H / 2 - tf, cx + tw / 2 + r, cy + H / 2 - tf);
  ctx.lineTo(cx + W / 2, cy + H / 2 - tf);
  ctx.lineTo(cx + W / 2, cy + H / 2);
  ctx.lineTo(cx - W / 2, cy + H / 2);
  ctx.lineTo(cx - W / 2, cy + H / 2 - tf);
  ctx.lineTo(cx - tw / 2 - r, cy + H / 2 - tf);
  ctx.quadraticCurveTo(cx - tw / 2, cy + H / 2 - tf, cx - tw / 2, cy + H / 2 - tf - r);
  ctx.lineTo(cx - tw / 2, cy - H / 2 + tf + r);
  ctx.quadraticCurveTo(cx - tw / 2, cy - H / 2 + tf, cx - tw / 2 - r, cy - H / 2 + tf);
  ctx.lineTo(cx - W / 2, cy - H / 2 + tf);
  ctx.closePath();
  ctx.fill();
}
function wordmark(ctx, text, iIndex, x, y, size, color, iColor, align = 'left') {
  ctx.font = `800 ${size}px Unbounded, "Arial Black", sans-serif`;
  ctx.textBaseline = 'alphabetic';
  const parts = [text.slice(0, iIndex), text[iIndex], text.slice(iIndex + 1)];
  const widths = parts.map((p) => ctx.measureText(p).width);
  const total = widths.reduce((a, b) => a + b, 0);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  parts.forEach((p, i) => {
    ctx.fillStyle = i === 1 ? iColor : color;
    ctx.fillText(p, cx, y);
    cx += widths[i];
  });
  return total;
}
function codeText(ctx, x, y, size, align = 'right') {
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.font = `500 ${size}px "JetBrains Mono", monospace`;
  ctx.textAlign = align;
  ctx.fillText(`${BRAND.code} 04718 2`, x, y);
  ctx.font = `500 ${size * 0.8}px "JetBrains Mono", monospace`;
  ctx.fillText('22G1  · MAX 30480 KG', x, y + size * 1.15);
  ctx.textAlign = 'left';
}

export function containerSideTexture(renderer, flip = false) {
  const [c, ctx] = makeCanvas(2048, 876);
  const W = c.width, H = c.height;
  ctx.fillStyle = '#16171a'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (flip) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  // orange diagonal band (rising to the right)
  ctx.fillStyle = ORANGE_CSS;
  ctx.beginPath();
  ctx.moveTo(W * 0.53, H); ctx.lineTo(W * 0.69, H); ctx.lineTo(W * 0.93, 0); ctx.lineTo(W * 0.77, 0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // wordmark
  const wx = flip ? W * 0.95 : W * 0.06;
  wordmark(ctx, BRAND.name, BRAND.iIndex, wx, H * 0.56, 190, '#ffffff', ORANGE_CSS, flip ? 'right' : 'left');
  ctx.font = '600 34px Unbounded, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.fillText(BRAND.sub.toUpperCase().split('').join(' '), wx + (flip ? -6 : 6), H * 0.56 + 70);
  ctx.font = '500 26px "JetBrains Mono", monospace';
  ctx.fillStyle = ORANGE_CSS;
  ctx.fillText('STEEL · CONCRETE · CIVIL WORKS', wx + (flip ? -6 : 6), H * 0.56 + 130);
  ctx.textAlign = 'left';
  codeText(ctx, flip ? W * 0.05 : W * 0.95, 70, 34, flip ? 'left' : 'right');
  // hazard stripes at the top corners
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#111' : '#f3c614';
    ctx.fillRect(18 + i * 22, 18, 22, 20);
    ctx.fillRect(W - 150 + i * 22, 18, 22, 20);
  }
  corrugation(ctx, W, H, 34);
  frameEdge(ctx, W, H, 14);
  return toTexture(c, renderer);
}

export function containerEndTexture(renderer, { doors = false } = {}) {
  const [c, ctx] = makeCanvas(1024, 1088);
  const W = c.width, H = c.height;
  ctx.fillStyle = '#141518'; ctx.fillRect(0, 0, W, H);
  drawIBeam(ctx, W / 2, H * 0.55, H * 0.6, W * 0.56, ORANGE_CSS);
  corrugation(ctx, W, H, doors ? 64 : 40, doors ? 0.7 : 1);
  codeText(ctx, W - 50, 92, 36);
  if (doors) {
    // centre seam + door panels
    ctx.fillStyle = '#0a0a0b'; ctx.fillRect(W / 2 - 4, 0, 8, H);
    ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 6;
    ctx.strokeRect(30, 30, W / 2 - 50, H - 60); ctx.strokeRect(W / 2 + 20, 30, W / 2 - 50, H - 60);
  }
  frameEdge(ctx, W, H, 18);
  return toTexture(c, renderer);
}

export function cabDecalTexture(renderer, flip = false) {
  const [c, ctx] = makeCanvas(1024, 768);
  const W = c.width, H = c.height;
  ctx.save();
  if (flip) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  ctx.fillStyle = ORANGE_CSS;
  // big V
  ctx.beginPath();
  ctx.moveTo(W * 0.05, 0); ctx.lineTo(W * 0.24, 0); ctx.lineTo(W * 0.36, H * 0.72); ctx.lineTo(W * 0.48, 0); ctx.lineTo(W * 0.62, 0);
  ctx.lineTo(W * 0.43, H); ctx.lineTo(W * 0.28, H); ctx.closePath(); ctx.fill();
  ctx.restore();
  wordmark(ctx, BRAND.name, BRAND.iIndex, flip ? W * 0.36 : W * 0.66, H * 0.62, 70, '#ffffff', ORANGE_CSS, 'left');
  return toTexture(c, renderer);
}

function innerTexture(renderer) {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#cfd6dd'; ctx.fillRect(0, 0, 512, 256);
  corrugation(ctx, 512, 256, 18, 0.9);
  const t = toTexture(c, renderer);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function glowTexture(renderer) {
  const [c, ctx] = makeCanvas(128, 256);
  const g = ctx.createRadialGradient(64, 128, 0, 64, 128, 128);
  g.addColorStop(0, 'rgba(200,225,255,.9)'); g.addColorStop(0.25, 'rgba(160,200,255,.35)'); g.addColorStop(1, 'rgba(120,170,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 256);
  return toTexture(c, renderer);
}

/* ------------------------------------------------------------------ container */
// Origin: bottom centre. Long axis = x (front end +x, door end -x).
export const CONT = { L: 6.06, H: 2.59, W: 2.44 };
export function buildContainer(renderer) {
  const g = new THREE.Group();
  const { L, H, W } = CONT;
  const sideA = containerSideTexture(renderer, false);
  const sideB = containerSideTexture(renderer, true);
  const endT = containerEndTexture(renderer);
  const doorT = containerEndTexture(renderer, { doors: true });
  const plain = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.75, metalness: 0.2 });
  const mk = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.6, metalness: 0.15 });
  // BoxGeometry material order: +x, -x, +y, -y, +z, -z
  // the door end (-x) is left open: the hinged doors close it
  const hole = new THREE.MeshBasicMaterial({ visible: false });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(L, H, W), [mk(endT), hole, plain, plain, mk(sideA), mk(sideB)]);
  shell.position.y = H / 2;
  shell.castShadow = true; shell.receiveShadow = true;
  g.add(shell);
  // inner dark walls (seen when flying in)
  const inner = new THREE.Mesh(new THREE.BoxGeometry(L - 0.12, H - 0.12, W - 0.12),
    new THREE.MeshStandardMaterial({ map: innerTexture(renderer), color: 0x8796a6, roughness: 0.9, metalness: 0.1, side: THREE.BackSide }));
  inner.position.set(0, H / 2, 0); g.add(inner);
  // a crack of daylight at the far (front) end: the portal into the next scene
  const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 1.45),
    new THREE.MeshBasicMaterial({ color: 0xf4f8ff, toneMapped: false, fog: false }));
  slit.position.set(L / 2 - 0.065, H / 2, 0); slit.rotation.y = -Math.PI / 2;
  g.add(slit);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.9),
    new THREE.MeshBasicMaterial({ map: glowTexture(renderer), transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending }));
  glow.position.set(L / 2 - 0.07, H / 2, 0); glow.rotation.y = -Math.PI / 2;
  g.add(glow);
  // corner castings
  const castMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.6 });
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => [0.09, H - 0.09].forEach((y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.18), castMat);
    m.position.set(sx * (L / 2 - 0.1), y, sz * (W / 2 - 0.09)); g.add(m);
  }));
  // rear doors on hinges (pivot at the outer edges of the -x end)
  const doorMats = [0, 1].map((i) => {
    const t = doorT.clone(); t.needsUpdate = true;
    t.repeat.set(0.5, 1); t.offset.set(i === 0 ? 0.5 : 0, 0);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.15 });
  });
  const doors = [];
  [1, -1].forEach((side, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(-L / 2 - 0.035, 0, side * (W / 2));
    const geo = new THREE.BoxGeometry(0.06, H - 0.04, W / 2 - 0.01);
    // face -x carries the texture; other faces plain
    const mats = [plain, doorMats[i], plain, plain, plain, plain];
    const d = new THREE.Mesh(geo, mats);
    d.position.set(0, H / 2, -side * (W / 4));
    d.castShadow = true;
    pivot.add(d);
    // locking bars
    [0.3, 0.75].forEach((f) => {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, H - 0.2, 8), new THREE.MeshStandardMaterial({ color: 0xb8bcc0, metalness: 0.8, roughness: 0.3 }));
      bar.position.set(-0.05, H / 2, -side * (W / 2) * f);
      pivot.add(bar);
    });
    g.add(pivot);
    doors.push(pivot);
  });
  g.userData.doors = doors; // [+z door, -z door]
  return g;
}

/* ------------------------------------------------------------------ truck */
// Origin at ground centre, facing +x. Returns { group, wheels, mount }.
export function buildTruck(renderer) {
  const g = new THREE.Group();
  const graphite = new THREE.MeshStandardMaterial({ color: 0x34373c, roughness: 0.42, metalness: 0.45 });
  const black = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.6, metalness: 0.3 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.18, metalness: 0.95 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b1118, roughness: 0.06, metalness: 0.9 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: 1.6 });
  const red = new THREE.MeshStandardMaterial({ color: 0x8a0f0f, emissive: 0xff2a1a, emissiveIntensity: 1.2 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
  };

  // chassis
  add(new THREE.BoxGeometry(5.0, 0.28, 0.9), black, 1.9, 0.92, 0);
  add(new THREE.BoxGeometry(6.4, 0.3, 2.1), black, -1.65, 1.2, 0); // trailer deck
  add(new THREE.BoxGeometry(0.9, 0.12, 1.2), black, 0.85, 1.12, 0); // fifth wheel
  // cab
  const cab = add(new RoundedBoxGeometry(2.4, 2.75, 2.5, 4, 0.18), graphite, 3.4, 2.45, 0);
  cab.name = 'cab';
  add(new RoundedBoxGeometry(1.5, 0.5, 2.3, 3, 0.15), graphite, 3.05, 4.0, 0, 0, 0, -0.08); // roof fairing
  add(new THREE.BoxGeometry(0.06, 1.05, 2.2), glass, 4.61, 3.12, 0); // windscreen
  add(new THREE.BoxGeometry(0.06, 0.9, 2.2), black, 4.62, 1.75, 0);  // grille base
  for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.05, 0.05, 1.9), chrome, 4.66, 1.42 + i * 0.17, 0);
  add(new THREE.BoxGeometry(0.4, 0.45, 2.56), black, 4.55, 0.9, 0); // bumper
  [-0.92, 0.92].forEach((z) => add(new THREE.BoxGeometry(0.06, 0.16, 0.42), lamp, 4.76, 1.2, z));
  for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.1, 0.09, 0.16), lamp, 4.25, 4.32, -0.6 + i * 0.3);
  [-1, 1].forEach((s) => {
    add(new THREE.BoxGeometry(0.9, 0.62, 0.02), glass, 3.95, 3.12, s * 1.251); // side window
    add(new THREE.BoxGeometry(0.06, 0.6, 0.08), black, 4.45, 3.1, s * 1.42); // mirror arm
    add(new THREE.BoxGeometry(0.12, 0.62, 0.22), black, 4.5, 3.05, s * 1.55); // mirror
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 16), chrome, 1.65, 0.92, s * 0.85, 0, 0, Math.PI / 2); // fuel tank
    add(new THREE.BoxGeometry(0.9, 0.08, 0.5), black, 3.55, 1.0, s * 1.15); // step
  });
  // cab decals
  [false, true].forEach((flip) => {
    const t = cabDecalTexture(renderer, flip);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.65), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, metalness: 0.2 }));
    m.position.set(3.35, 1.93, flip ? -1.256 : 1.256);
    if (flip) m.rotation.y = Math.PI;
    g.add(m);
  });
  // mudguards
  [3.6, 0.6, -3.1, -4.15].forEach((x, i) => [-1, 1].forEach((s) => add(new THREE.BoxGeometry(i > 1 ? 1.0 : 1.2, 0.08, 0.5), black, x, i > 1 ? 1.12 : 1.2, s * 1.05)));
  // rear lights + bumper
  [-1, 1].forEach((s) => add(new THREE.BoxGeometry(0.06, 0.14, 0.4), red, -4.86, 1.08, s * 0.9));
  add(new THREE.BoxGeometry(0.12, 0.16, 2.3), black, -4.84, 0.85, 0);
  add(new THREE.BoxGeometry(0.03, 0.28, 0.55), new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5 }), -4.86, 0.85, 0);

  // wheels
  const wheels = [];
  const R = 0.52;
  const tireGeo = new THREE.CylinderGeometry(R, R, 0.34, 32);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.45, metalness: 0.6 });
  const makeWheel = (x, z, dual) => {
    const w = new THREE.Group();
    w.position.set(x, R, z);
    const n = dual ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * 0.36 * Math.sign(z);
      const t = new THREE.Mesh(tireGeo, tireMat); t.rotation.x = Math.PI / 2; t.position.z = off; t.castShadow = true; w.add(t);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.35, 24), rimMat); rim.rotation.x = Math.PI / 2; rim.position.z = off; w.add(rim);
    }
    const face = Math.sign(z) * (0.18 + (dual ? 0.18 : 0));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 12), chrome); hub.rotation.x = Math.PI / 2; hub.position.z = face; w.add(hub);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.03), chrome);
      b.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, face); b.rotation.z = a + Math.PI / 2; w.add(b);
    }
    g.add(w); wheels.push(w);
  };
  [-1.15, 1.15].forEach((z) => { makeWheel(3.6, z, false); makeWheel(0.6, z, true); makeWheel(-3.1, z, true); makeWheel(-4.15, z, true); });

  // container mount (bottom centre of the container on the deck)
  const mount = new THREE.Object3D();
  mount.position.set(-1.62, 1.35, 0);
  g.add(mount);
  return { group: g, wheels, mount, radius: R };
}

/* ------------------------------------------------------------------ distant city */
export function buildBackdrop() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xd2d8dd, roughness: 1 });
  const rnd = mulberry(7);
  for (let i = 0; i < 70; i++) {
    const w = 8 + rnd() * 22, h = 10 + rnd() * 55, d = 8 + rnd() * 18;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(-160 + i * 11 + rnd() * 8, h / 2, -110 - rnd() * 160);
    g.add(m);
  }
  const craneMat = 0xc4cbd1;
  for (let i = 0; i < 7; i++) {
    const c = buildCrane({ mastHeight: 38 + rnd() * 26, jibLength: 40 + rnd() * 20, jibAngle: 0.04 + rnd() * 0.12, color: craneMat });
    c.position.set(-80 + i * 120 + rnd() * 40, 0, -90 - rnd() * 90);
    c.rotation.y = rnd() * 0.6 - 0.3;
    c.traverse((o) => { o.castShadow = false; });
    g.add(c);
  }
  return g;
}

export function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
