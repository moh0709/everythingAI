// OMNIWARE procedural kit: small building blocks for "no model files" 3D.
import * as THREE from 'three';

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** progress of `t` through the window [a, b], clamped to 0..1 */
export const span = (t, a, b) => clamp01((t - a) / (b - a));
export const ease = {
  io: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
  back: (t, s = 1.4) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
};

/** Seeded PRNG (deterministic layouts across reloads and screenshots). */
export function mulberry(a) {
  return function rand() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

/** Canvas -> sRGB texture. `draw(ctx, w, h)` paints it. */
export function canvasTexture(renderer, w, h, draw, { repeat = null } = {}) {
  const [c, ctx] = makeCanvas(w, h);
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

/** Soft radial glow sprite texture (additive blending). */
export function glowTexture(renderer, color = '#ffffff') {
  return canvasTexture(renderer, 128, 128, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
  });
}

/** Thin boxes between point pairs as one InstancedMesh (lattices, frames, rebar). */
export function strutMesh(segments, thickness, material) {
  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, segments.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), mid = new THREE.Vector3();
  segments.forEach(([a, b, t], i) => {
    dir.copy(b).sub(a);
    const len = dir.length();
    q.setFromUnitVectors(up, dir.normalize());
    const th = t || thickness;
    s.set(th, len, th);
    m.compose(mid.copy(a).add(b).multiplyScalar(0.5), q, s);
    mesh.setMatrixAt(i, m);
  });
  mesh.castShadow = true;
  return mesh;
}

/** A unit cylinder you can stretch between two points each frame: cable.userData.set(a, b). */
export function cable(radius, material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 6, 1), material);
  m.castShadow = true;
  const d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  m.userData.set = (a, b) => {
    d.subVectors(b, a);
    const len = d.length();
    m.visible = len > 0.01;
    if (!m.visible) return;
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(up, d.multiplyScalar(1 / len));
    m.scale.set(1, len, 1);
  };
  return m;
}

/** Fat-ish lines from a list of points (LineSegments). Good for blueprints/wireframes. */
export function lines(pairs, { color = 0x1e5fff, opacity = 1 } = {}) {
  const pos = [];
  pairs.forEach(([a, b]) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
}

/** Edges of any geometry as a drawable outline (EdgesGeometry wrapper). */
export function outline(geometry, { color = 0x1e5fff, opacity = 1, threshold = 20 } = {}) {
  return new THREE.LineSegments(new THREE.EdgesGeometry(geometry, threshold),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
}

/**
 * Grow a mesh from the ground up (0..1) by scaling y around its base.
 * Store the base height once: mesh.userData.baseY = mesh.position.y - height/2.
 */
export function grow(mesh, k, axis = 'y') {
  const v = Math.max(0.0001, k);
  mesh.scale[axis] = v;
  mesh.visible = k > 0.001;
}

/** Fade every material under `root` (sets transparent when < 1). */
export function fade(root, opacity) {
  root.traverse((o) => {
    if (!o.material) return;
    [].concat(o.material).forEach((m) => {
      if (m.userData.baseOpacity == null) m.userData.baseOpacity = m.opacity;
      m.opacity = m.userData.baseOpacity * opacity;
      m.transparent = m.opacity < 0.999 || m.userData.forceTransparent;
      m.depthWrite = m.opacity > 0.5;
    });
  });
  // only the root toggles: children keep their own .visible (set by your code)
  root.visible = opacity > 0.002;
}
