// The swinging hook block in the contact section. A "Start a project" tag hangs from it.
import * as THREE from 'three';
import { buildHook } from './parts.js';

export function createHook(canvas, tagEl) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 0, 16);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a6a40, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(-6, 8, 10);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe2c2, 1.4);
  rim.position.set(8, 2, -6);
  scene.add(rim);

  // simple studio environment for the steel parts
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#9a8f86');
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4, 4) }));
  panel.position.set(-6, 10, 10); panel.lookAt(0, 0, 0); envScene.add(panel);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.7;
  pmrem.dispose();

  const rig = new THREE.Group(); // pivot at the top of the view
  scene.add(rig);
  const hook = buildHook();
  hook.scale.setScalar(0.95);
  rig.add(hook);
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.5, metalness: 0.4 });
  const ropes = [-0.22, 0.22].map((x) => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), ropeMat);
    r.position.x = x;
    rig.add(r);
    return r;
  });

  const S = { drop: 0 };
  let W = 1, H = 1, top = 5, rest = 0;
  let vel = 0, ang = 0, lastScroll = 0;

  function layout() {
    W = Math.max(1, canvas.offsetWidth); H = Math.max(1, canvas.offsetHeight);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    top = visH / 2 + 0.5;
    rest = visH * 0.24; // block top sits well above the middle, the tag hangs below
  }

  const hp = new THREE.Vector3();
  function render(time, scrollVel = 0) {
    // pendulum: idle sway + a kick from scroll velocity
    vel += (-ang * 9 - vel * 1.8) * 0.016 + scrollVel * 0.00004;
    ang += vel * 0.016;
    const sway = Math.sin(time * 1.3) * 0.035 + ang;
    rig.position.set(0, top, 0);
    rig.rotation.z = sway;
    const d = S.drop;
    const blockY = THREE.MathUtils.lerp(4.5, top - rest, d); // distance below the pivot
    hook.position.set(0, -blockY, 0);
    ropes.forEach((r) => { r.scale.y = blockY; r.position.y = -blockY / 2; });
    renderer.render(scene, camera);

    // pin the tag under the hook
    hp.set(0, -blockY - 2.86 * hook.scale.y, 0);
    rig.localToWorld(hp);
    hp.project(camera);
    // coordinates inside the section (the tag and the canvas share the same parent)
    const x = canvas.offsetLeft + (hp.x + 1) / 2 * W;
    const y = canvas.offsetTop + (1 - hp.y) / 2 * H;
    if (tagEl) {
      const tw = tagEl.offsetWidth;
      tagEl.style.transform = `translate(${x - tw / 2}px, ${y + 26}px) rotate(${(-sway * 57.3 * 0.8).toFixed(2)}deg)`;
      tagEl.style.opacity = d > 0.2 ? Math.min(1, (d - 0.2) / 0.4) : 0;
    }
  }

  layout();
  return { S, render, layout };
}
