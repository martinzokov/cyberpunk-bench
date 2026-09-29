import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Cinematic path through the canyon: [position, look-at].
// Kept inside the avenue (|x| < 20) or well above the rooftops so it never clips a facade.
const SHOTS = [
  [[0, 56, 195], [0, 150, -380]], // establishing: the arcology fills the end of the avenue
  [[-6, 30, 100], [8, 90, -300]], // drop into the canyon
  [[8, 15, 10], [0, 80, -330]], // street level: stalls, signs, steam
  [[-4, 22, -70], [-6, 60, -300]],
  [[4, 120, -110], [0, 190, -410]], // rise between the viaducts
  [[12, 200, -160], [0, 300, -410]],
  [[120, 320, -60], [0, 230, -410]], // above the rooftops: the arcology crown and halo
  [[-120, 260, 40], [0, 130, -300]],
  [[-10, 90, 150], [0, 110, -300]],
];

const PERIOD = 150; // seconds per loop

export function createCameraRig(camera, dom) {
  const controls = new OrbitControls(camera, dom);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 8;
  controls.maxDistance = 1100;
  controls.maxPolarAngle = Math.PI * 0.497;
  controls.zoomSpeed = 0.8;
  controls.target.set(0, 130, -300);

  const posCurve = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s[0])), true, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s[1])), true, 'centripetal');

  const state = { auto: true, u: 0, look: new THREE.Vector3(...SHOTS[0][1]) };
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  const pointer = new THREE.Vector2();

  const onMove = (e) => {
    pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  };
  addEventListener('pointermove', onMove);

  camera.position.set(...SHOTS[0][0]);
  camera.lookAt(state.look);
  controls.enabled = false;

  const api = {
    controls,
    get auto() {
      return state.auto;
    },
    setAuto(on) {
      if (on === state.auto) {
        return;
      }
      state.auto = on;
      controls.enabled = !on;
      if (!on) {
        // continue from wherever the shot left the camera
        controls.target.copy(state.look);
        controls.update();
      }
    },
    update(dt) {
      if (state.auto) {
        state.u = (state.u + dt / PERIOD) % 1;
        posCurve.getPointAt(state.u, wantPos);
        lookCurve.getPointAt(state.u, wantLook);
        // a slow breath + pointer parallax keeps the frame alive
        const t = performance.now() * 0.001;
        wantPos.x += pointer.x * 4 + Math.sin(t * 0.31) * 1.2;
        wantPos.y += -pointer.y * 2 + Math.sin(t * 0.23) * 0.8;
        const k = 1 - Math.exp(-dt * 1.6);
        camera.position.lerp(wantPos, k);
        state.look.lerp(wantLook, k);
        camera.lookAt(state.look);
      } else {
        controls.update();
        camera.position.y = Math.max(camera.position.y, 1.6);
        state.look.copy(controls.target);
      }
    },
    dispose() {
      removeEventListener('pointermove', onMove);
      controls.dispose();
    },
  };

  // Grabbing the scene hands control to the viewer.
  const takeover = () => api.setAuto(false);
  dom.addEventListener('pointerdown', takeover);
  dom.addEventListener('wheel', takeover, { passive: true });
  const oldDispose = api.dispose;
  api.dispose = () => {
    dom.removeEventListener('pointerdown', takeover);
    dom.removeEventListener('wheel', takeover);
    oldDispose();
  };
  api.onAutoChange = null;
  return api;
}
