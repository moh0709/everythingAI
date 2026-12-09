// The 3D stage: tower crane, hanging container, truck and the trip into the container.
// main.js tweens the numbers in `S`; render() turns them into a picture.
import * as THREE from 'three';
import { buildCrane, buildHook, buildContainer, buildTruck, buildBackdrop, CONT } from './parts.js';

const BG = '#e8ebee';
const FOV = 30;
const HANG = new THREE.Vector3(0, 9, -1.62); // container bottom-centre while hanging (above the truck's deck)
const MOUNT_Y = 1.35;
const SLING_H = 2.7;
const TRUCK_FROM_Z = -95;

const ease = {
  io: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
};
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;

function makeEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16);
  const pos = geo.attributes.position;
  const cols = [];
  const lo = new THREE.Color('#7d848c'), hi = new THREE.Color('#ffffff'), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = clamp01((pos.getY(i) / 50 + 0.35) / 1.1);
    c.copy(lo).lerp(hi, t);
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const box = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3) }));
  box.position.set(10, 34, 18); box.lookAt(0, 0, 0); s.add(box);
  const box2 = new THREE.Mesh(new THREE.PlaneGeometry(14, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.7) }));
  box2.position.set(-40, 10, 0); box2.lookAt(0, 0, 0); s.add(box2);
  const env = pmrem.fromScene(s, 0.04).texture;
  pmrem.dispose();
  return env;
}

// A unit cylinder stretched between two points (ropes and slings).
function cable(radius, color) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 6, 1), new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.3 }));
  m.castShadow = true;
  m.userData.set = (a, b) => {
    const d = new THREE.Vector3().subVectors(b, a);
    const len = d.length();
    m.visible = len > 0.01;
    if (!m.visible) return;
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.multiplyScalar(1 / len));
    m.scale.set(1, len, 1);
  };
  return m;
}

function roadTexture(renderer) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#26282c'; ctx.fillRect(0, 0, 1024, 64);
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let x = 0; x < 1024; x += 128) ctx.fillRect(x, 30, 64, 4);
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.fillRect(0, 3, 1024, 2); ctx.fillRect(0, 59, 1024, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping; t.repeat.set(30, 1);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
function roadAlpha() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 4;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#000'); g.addColorStop(0.3, '#fff'); g.addColorStop(0.62, '#fff'); g.addColorStop(1, '#000');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 4);
  return new THREE.CanvasTexture(c);
}

export function createStage(canvas, { slotEl }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(new THREE.Color(BG), 60, 300);
  scene.environment = makeEnvironment(renderer);
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 900);

  // lights
  scene.add(new THREE.HemisphereLight(0xffffff, 0xaeb5bc, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(14, 28, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 90 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const inLight = new THREE.PointLight(0xcfe2ff, 0, 9, 1.6);
  scene.add(inLight);

  // ground: invisible except for shadows, plus a road that fades in for the rear view
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.16, color: 0x1b2430 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(260, 6.4),
    new THREE.MeshStandardMaterial({ map: roadTexture(renderer), alphaMap: roadAlpha(), transparent: true, opacity: 0, roughness: 0.95, depthWrite: false }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(-40, 0.01, 0);
  road.receiveShadow = true;
  scene.add(road);

  // backdrop city + cranes (fades in once we leave the hero)
  const backdrop = buildBackdrop();
  const backMats = new Set();
  backdrop.traverse((o) => { if (o.material) backMats.add(o.material); });
  backMats.forEach((m) => { m.transparent = true; m.opacity = 0; m.color.set('#cdd3d9'); });
  scene.add(backdrop);

  // truck + container
  const truck = buildTruck(renderer);
  scene.add(truck.group);
  const crate = buildContainer(renderer);
  crate.traverse((o) => { if (o.isMesh && o.material && o.material.side === THREE.BackSide) o.receiveShadow = true; });
  scene.add(crate);

  // hook block, falls and slings
  const hook = buildHook();
  hook.scale.setScalar(1.15);
  scene.add(hook);
  const falls = [cable(0.028, 0x1a1b1e), cable(0.028, 0x1a1b1e)];
  const slings = [0, 1, 2, 3].map(() => cable(0.024, 0x2b2d31));
  scene.add(...falls, ...slings);

  let crane = null;
  const jibTip = new THREE.Vector3();

  const S = {
    intro: 0,     // 0 = container above the screen, 1 = hanging in the wordmark slot
    swingBoost: 0,
    lower: 0,     // container lowered onto the truck
    cam: 0,       // hero camera -> road camera
    truckIn: 0,   // truck drives up from the far end of the site
    hookUp: 0,    // hook released and raised
    turn: 0,      // truck turns side-on
    drive: 0,     // metres driven (wheels + parallax)
    portal: 0,    // camera path around to the doors and inside
    doors: 0,     // rear doors open
    road: 0,
  };

  const L = {}; // layout: camera keyframes etc.
  const tmp = { m: new THREE.Matrix4(), m2: new THREE.Matrix4(), q: new THREE.Quaternion(), v: new THREE.Vector3(), v2: new THREE.Vector3() };
  const RY = new THREE.Matrix4().makeRotationY(-Math.PI / 2);

  function layout() {
    const W = window.innerWidth, H = window.innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = FOV;
    camera.updateProjectionMatrix();
    const tanH = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

    // HERO: frame the container's end so it sits exactly in the wordmark's empty slot
    const r = slotEl.getBoundingClientRect();
    const visH = CONT.H * H / Math.max(20, r.height);
    const visW = visH * W / H;
    const dist = visH / (2 * tanH);
    const ndcX = ((r.left + r.width / 2) / W) * 2 - 1;
    const ndcY = 1 - ((r.top + r.height / 2) / H) * 2;
    const face = new THREE.Vector3(HANG.x, HANG.y + CONT.H / 2, HANG.z + CONT.L / 2);
    L.hero = {
      pos: new THREE.Vector3(face.x - (ndcX * visW) / 2, face.y - (ndcY * visH) / 2, face.z + dist),
      lens: 0,
    };
    L.hero.target = L.hero.pos.clone().add(new THREE.Vector3(0, 0, -1));

    // ROAD (split screen): truck ~26% of the width, standing on the screen's middle line
    const vwRoad = Math.max(37, 22 * W / H);
    const dS = Math.max(vwRoad * H / W, 15) / (2 * tanH);
    const hS = 3.0;
    L.road = {
      pos: new THREE.Vector3(0, hS, dS),
      target: new THREE.Vector3(0, hS, 0),
      lens: (hS / dS) / tanH, // shift so ground at the truck lands on screen centre
    };

    // PORTAL path: side view -> rear three-quarter -> behind -> in through the doors
    const rearX = -1.62 - CONT.L / 2;
    const slitX = -1.62 + CONT.L / 2 - 0.07;
    const inY = MOUNT_Y + CONT.H / 2;
    const fovIn = 40;
    const dIn = (1.45 / 0.56) / (2 * Math.tan(THREE.MathUtils.degToRad(fovIn / 2)));
    L.path = new THREE.CatmullRomCurve3([
      L.road.pos.clone(),
      new THREE.Vector3(-22, 6.5, 24),
      new THREE.Vector3(-24, inY + 0.25, 3),
      new THREE.Vector3(rearX - 7, inY, 0),
      new THREE.Vector3(slitX - dIn, inY, 0),
    ], false, 'centripetal');
    L.look = new THREE.CatmullRomCurve3([
      L.road.target.clone(),
      new THREE.Vector3(-3, 2.2, 0),
      new THREE.Vector3(0, inY, 0),
      new THREE.Vector3(2, inY, 0),
      new THREE.Vector3(slitX + 4, inY, 0),
    ], false, 'centripetal');
    L.fovIn = fovIn;

    // CRANE: mast top ~8% from the top and ~10% from the left in the hero, jib reaching over the container
    const craneZ = HANG.z - 30;
    const d = L.hero.pos.z - craneZ;
    const vh = 2 * d * tanH, vw = vh * W / H;
    const topX = L.hero.pos.x - 0.76 * vw / 2;
    const topY = L.hero.pos.y + 0.58 * vh / 2; // ~21% from the top, so the luffing jib crosses the frame
    const sink = 40; // the mast foot sits below the (invisible) ground so it never shows
    const mast = Math.max(16, topY) + sink;
    const dx = HANG.x - topX, dz = HANG.z - craneZ;
    const reach = Math.hypot(dx, dz);
    const jibAngle = 0.5;
    const jibLength = (reach - 0.9) / Math.cos(jibAngle);
    if (crane) {
      scene.remove(crane);
      crane.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    crane = buildCrane({ mastHeight: mast, jibLength, jibAngle });
    crane.position.set(topX, -sink, craneZ);
    crane.rotation.y = Math.atan2(-dz, dx);
    crane.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    scene.add(crane);
    crane.updateMatrixWorld(true);
    jibTip.copy(crane.userData.jibEnd).applyMatrix4(crane.matrixWorld);
    needs = true;
  }

  // ---------------------------------------------------------------- per-frame
  const swingQ = new THREE.Quaternion();
  const swingE = new THREE.Euler();
  let needs = true;
  let lastT = 0;

  function rotateAbout(p, pivot, q) {
    return p.sub(pivot).applyQuaternion(q).add(pivot);
  }

  function update(time) {
    const lower = ease.io(clamp01(S.lower));
    const truckIn = clamp01(S.truckIn);
    const turn = ease.io(clamp01(S.turn));

    // truck
    truck.group.visible = truckIn > 0.001;
    truck.group.position.set(0, 0, lerp(TRUCK_FROM_Z, 0, ease.out(truckIn)));
    truck.group.rotation.y = -Math.PI / 2 * (1 - turn);
    truck.group.updateMatrixWorld(true);
    const dist = -TRUCK_FROM_Z * ease.out(truckIn) + S.drive + turn * 3;
    truck.wheels.forEach((w) => { w.rotation.z = -dist / truck.radius; });

    // backdrop parallax and fade
    backdrop.position.x = -S.drive * 0.55;
    const bo = clamp01((S.cam - 0.35) / 0.5) * (1 - clamp01(S.portal * 2.2)) * 0.95;
    backMats.forEach((m) => { m.opacity = bo; });
    backdrop.visible = bo > 0.002;

    // container + hook
    const amp = (0.009 + S.swingBoost) * (1 - lower);
    swingE.set(Math.sin(time * 1.7 + 0.6) * amp * 0.45, 0, Math.sin(time * 2.0) * amp);
    swingQ.setFromEuler(swingE);
    const dropY = (1 - ease.out(clamp01(S.intro))) * 22;

    if (lower < 0.9995) {
      const y = lerp(HANG.y, MOUNT_Y, lower) + dropY;
      const pos = tmp.v.set(HANG.x, y, HANG.z);
      rotateAbout(pos, jibTip, swingQ);
      tmp.q.setFromRotationMatrix(RY).premultiply(swingQ);
      crate.position.copy(pos);
      crate.quaternion.copy(tmp.q);
    } else {
      truck.mount.updateMatrixWorld(true);
      truck.mount.matrixWorld.decompose(crate.position, crate.quaternion, tmp.v2);
    }
    crate.updateMatrixWorld(true);

    // doors
    const dOpen = ease.io(clamp01(S.doors)) * THREE.MathUtils.degToRad(110);
    crate.userData.doors[0].rotation.y = dOpen;
    crate.userData.doors[1].rotation.y = -dOpen;

    // hook point: sits above the container while attached, then rises away
    const attachedTop = lerp(HANG.y, MOUNT_Y, lower) + dropY + CONT.H + SLING_H;
    const hookUp = ease.io(clamp01(S.hookUp));
    const topY = jibTip.y - 3.5;
    const hp = tmp.v2.set(HANG.x, lerp(attachedTop, topY, hookUp), HANG.z);
    if (lower < 0.9995) rotateAbout(hp, jibTip, swingQ);
    const hookPoint = hp.clone();
    const hookLocal = new THREE.Vector3(0, -2.86 * hook.scale.y, 0);
    hook.position.copy(hookPoint).sub(hookLocal.applyQuaternion(lower < 0.9995 ? swingQ : tmp.q.identity()));
    hook.quaternion.copy(lower < 0.9995 ? swingQ : tmp.q.identity());
    hook.visible = S.portal < 0.3;

    // falls from the jib tip to the block
    const blockTop = hook.position;
    const off = new THREE.Vector3(0.17, 0, 0).applyQuaternion(hook.quaternion);
    falls[0].userData.set(jibTip.clone().add(off), blockTop.clone().add(off));
    falls[1].userData.set(jibTip.clone().sub(off), blockTop.clone().sub(off));

    // slings to the four top corners (collapse once released)
    const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    corners.forEach(([sx, sz], i) => {
      const c = new THREE.Vector3(sx * (CONT.L / 2 - 0.12), CONT.H, sz * (CONT.W / 2 - 0.1)).applyMatrix4(crate.matrixWorld);
      const hang = hookPoint.clone().add(new THREE.Vector3(sx * 0.12, -1.6, sz * 0.12));
      const k = clamp01(hookUp * 4);
      slings[i].userData.set(hookPoint, c.lerp(hang, k));
      slings[i].visible = slings[i].visible && hook.visible;
    });

    // camera
    const cam = ease.io(clamp01(S.cam));
    const p = clamp01(S.portal);
    let pos, target, lens, fov = FOV;
    if (p <= 0) {
      pos = tmp.v.copy(L.hero.pos).lerp(L.road.pos, cam);
      target = new THREE.Vector3().copy(L.hero.target).lerp(L.road.target, cam);
      // arc the camera up a little on the way
      pos.y += Math.sin(cam * Math.PI) * 4;
      lens = lerp(L.hero.lens, L.road.lens, cam);
    } else {
      const u = ease.io(p);
      pos = L.path.getPoint(u, tmp.v);
      target = L.look.getPoint(u);
      lens = L.road.lens * (1 - clamp01(p * 3));
      fov = lerp(FOV, L.fovIn, clamp01((p - 0.6) / 0.4));
    }
    camera.position.copy(pos);
    camera.lookAt(target);
    if (camera.fov !== fov) camera.fov = fov;
    camera.updateProjectionMatrix();
    if (lens) {
      camera.projectionMatrix.elements[9] -= lens;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }

    ground.material.opacity = 0.16 * clamp01((S.cam - 0.6) / 0.4);
    ground.visible = ground.material.opacity > 0.001;
    if (crane) crane.visible = p < 0.3;
    // road + interior light
    road.material.opacity = clamp01(S.road);
    road.visible = road.material.opacity > 0.002;
    road.material.map.offset.x = S.drive / 8.7;
    inLight.intensity = clamp01((p - 0.55) / 0.3) * 6;
    inLight.position.set(-1.62 + CONT.L / 2 - 0.8, MOUNT_Y + CONT.H / 2, 0);
    sun.target.position.set(camera.position.x * 0.2, 0, 0);
    sun.position.set(14 + sun.target.position.x, 28, 20);
  }

  function render(time = performance.now() / 1000) {
    update(time);
    renderer.render(scene, camera);
    lastT = time;
  }

  // world -> screen helper (used for the hand-off to the DOM portal)
  function project(v) {
    const p = v.clone().project(camera);
    return { x: (p.x + 1) / 2 * window.innerWidth, y: (1 - p.y) / 2 * window.innerHeight };
  }

  layout();
  return { S, render, layout, project, renderer, scene, camera, parts: { ground, road, backdrop, truck, crate, hook, get crane() { return crane; } }, get needs() { return needs; } };
}
