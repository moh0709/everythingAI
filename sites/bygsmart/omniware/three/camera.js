// OMNIWARE camera solving: make 3D objects line up with DOM layout.
import * as THREE from 'three';

const tanHalf = (fovDeg) => Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2);

/** Distance at which `worldHeight` fills `pxHeight` pixels of a viewport `viewH` px tall. */
export function distanceForHeight(worldHeight, pxHeight, viewH, fovDeg) {
  const visH = (worldHeight * viewH) / pxHeight;
  return visH / (2 * tanHalf(fovDeg));
}

/** Distance at which `worldWidth` spans the full viewport width. */
export function distanceForWidth(worldWidth, aspect, fovDeg) {
  return worldWidth / aspect / (2 * tanHalf(fovDeg));
}

/**
 * Place a camera looking along -z so that a face of `worldHeight` whose centre is
 * `facePoint` lands exactly on a DOM rect (e.g. a gap left in a headline).
 * Returns { pos, target, visW, visH }.
 */
export function fitToRect({ rect, worldHeight, facePoint, fov, viewW = window.innerWidth, viewH = window.innerHeight }) {
  const dist = distanceForHeight(worldHeight, rect.height, viewH, fov);
  const visH = 2 * dist * tanHalf(fov);
  const visW = visH * (viewW / viewH);
  const ndcX = ((rect.left + rect.width / 2) / viewW) * 2 - 1;
  const ndcY = -(((rect.top + rect.height / 2) / viewH) * 2 - 1);
  const pos = new THREE.Vector3(facePoint.x - (ndcX * visW) / 2, facePoint.y - (ndcY * visH) / 2, facePoint.z + dist);
  const target = pos.clone().add(new THREE.Vector3(0, 0, -1));
  return { pos, target, visW, visH, dist };
}

/** Vertical lens shift that moves the point `h` below the eye at distance `d` to the screen centre. */
export function lensShiftFor(h, d, fovDeg) {
  return h / d / tanHalf(fovDeg);
}

/** Apply a vertical lens shift (keeps verticals straight, like a tilt-shift lens). Call after updateProjectionMatrix. */
export function applyLens(camera, shiftY = 0, shiftX = 0) {
  camera.projectionMatrix.elements[9] -= shiftY;
  camera.projectionMatrix.elements[8] += shiftX;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

/**
 * A camera move along smooth curves: `points` for the position, `looks` for the
 * target (same count). Returns sample(t) -> { pos, look }.
 */
export function path(points, looks) {
  const P = new THREE.CatmullRomCurve3(points.map((p) => p.clone()), false, 'centripetal');
  const L = new THREE.CatmullRomCurve3(looks.map((p) => p.clone()), false, 'centripetal');
  const pos = new THREE.Vector3(), look = new THREE.Vector3();
  return {
    P, L,
    sample(t) {
      const k = Math.min(1, Math.max(0, t));
      P.getPointAt(k, pos);
      L.getPointAt(k, look);
      return { pos, look };
    },
  };
}

/** Orbit position around `center` at radius r, azimuth (deg, 0 = +z) and elevation (deg). */
export function orbit(center, r, azimuthDeg, elevationDeg, out = new THREE.Vector3()) {
  const a = THREE.MathUtils.degToRad(azimuthDeg), e = THREE.MathUtils.degToRad(elevationDeg);
  return out.set(center.x + r * Math.cos(e) * Math.sin(a), center.y + r * Math.sin(e), center.z + r * Math.cos(e) * Math.cos(a));
}

/** World -> CSS pixel coordinates. */
export function project(v, camera, viewW = window.innerWidth, viewH = window.innerHeight) {
  const p = v.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * viewW, y: (-p.y * 0.5 + 0.5) * viewH, behind: p.z > 1 };
}

/** Rotate an object about a world-space pivot (pendulums, doors, hooks). */
export function rotateAbout(obj, pivot, axis, angle) {
  obj.position.sub(pivot).applyAxisAngle(axis, angle).add(pivot);
  obj.rotateOnWorldAxis(axis, angle);
}
