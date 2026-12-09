// OMNIWARE 3D stage: a physically lit three.js scene tuned for "studio product"
// looks over a CSS background (transparent canvas), with soft shadows and a
// procedural environment map (no HDR files needed).
//
//   import * as THREE from 'three';
//   import { createStage } from '../omniware/three/stage.js';
//   const stage = createStage(canvas, { background: '#eef2f7' });
//   stage.scene.add(mesh);
//   film.onUpdate(() => stage.render());
import * as THREE from 'three';

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/**
 * Procedural PMREM environment: a vertical gradient sphere plus two emissive
 * "softbox" panels. Gives metals and glossy paint believable reflections.
 */
export function makeEnvironment(renderer, { low = '#7d848c', high = '#ffffff', key = 3, fill = 1.6 } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16);
  const pos = geo.attributes.position;
  const cols = [];
  const lo = new THREE.Color(low), hi = new THREE.Color(high), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    c.copy(lo).lerp(hi, clamp01((pos.getY(i) / 50 + 0.35) / 1.1));
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(key, key, key) }));
  p1.position.set(10, 34, 18); p1.lookAt(0, 0, 0); s.add(p1);
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(14, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color(fill, fill, fill * 1.06) }));
  p2.position.set(-40, 10, 0); p2.lookAt(0, 0, 0); s.add(p2);
  const env = pmrem.fromScene(s, 0.04).texture;
  pmrem.dispose();
  return env;
}

export function createStage(canvas, opts = {}) {
  const {
    fov = 30, near = 0.1, far = 900,
    background = '#e8ebee',     // match the CSS background behind the canvas (used for fog)
    fog = [60, 300],            // [near, far] or null
    exposure = 1,
    shadows = true,
    shadowBox = 14,             // half-size of the sun's shadow frustum (world units)
    sun = { color: 0xffffff, intensity: 2.6, position: [14, 28, 20] },
    hemi = { sky: 0xffffff, ground: 0xaeb5bc, intensity: 1.2 },
    env = {},
    envIntensity = 0.55,
    maxPixelRatio = 2,
  } = opts;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoftShadowMap was removed in r18x
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  if (fog) scene.fog = new THREE.Fog(new THREE.Color(background), fog[0], fog[1]);
  if (env !== false) {
    scene.environment = makeEnvironment(renderer, env);
    scene.environmentIntensity = envIntensity;
  }

  const camera = new THREE.PerspectiveCamera(fov, 1, near, far);

  const hemiLight = new THREE.HemisphereLight(hemi.sky, hemi.ground, hemi.intensity);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(sun.color, sun.intensity);
  sunLight.position.set(...sun.position);
  if (shadows) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    Object.assign(sunLight.shadow.camera, { left: -shadowBox, right: shadowBox, top: shadowBox, bottom: -shadowBox, near: 1, far: 120 });
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.03;
  }
  scene.add(sunLight, sunLight.target);

  /** A ground that only shows shadows (keeps the CSS background visible). */
  function shadowGround({ size = 400, opacity = 0.16, color = 0x1b2430 } = {}) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity, color }));
    g.rotation.x = -Math.PI / 2;
    g.receiveShadow = true;
    scene.add(g);
    return g;
  }

  const size = { w: 1, h: 1 };
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    size.w = w; size.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();

  return {
    renderer, scene, camera, sun: sunLight, hemi: hemiLight, size,
    shadowGround, resize,
    render() { renderer.render(scene, camera); },
  };
}
