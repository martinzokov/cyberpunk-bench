import './style.css';
import * as THREE from 'three';
import { createCameraRig } from './camera.js';
import { FOG_COLOR, FOG_DENSITY, shared } from './config.js';
import { createBeacons, createCables, createEmblem, createRain, createSearchlights, createSteam } from './effects.js';
import { createGround } from './ground.js';
import { createArcologyDetails } from './hero.js';
import { generateCity } from './buildings.js';
import { createPost } from './post.js';
import { createScreens, createSigns } from './signs.js';
import { createSky } from './sky.js';
import { createBlimp, createDrones, createPedestrians, createTraffic, createTrains } from './traffic.js';

const canvas = document.getElementById('scene');
const hud = document.getElementById('hud');
const fpsLabel = document.getElementById('fps');
const tourButton = document.getElementById('tour');
const boot = document.getElementById('boot');
const bootLine = document.getElementById('boot-line');

const MAX_PIXEL_RATIO = 1.5;
const MIN_PIXEL_RATIO = 0.75;

function start() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch {
    document.body.classList.add('nogl');
    boot?.classList.add('done');
    return () => {};
  }

  let pixelRatio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;

  const scene = new THREE.Scene();
  scene.background = FOG_COLOR;
  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.5, 6500);

  /* ---- world ---- */
  const sky = createSky();
  const city = generateCity();
  const screens = createScreens();
  const signs = createSigns(city.anchors, screens);
  const ground = createGround(new THREE.Vector2(innerWidth, innerHeight), pixelRatio);
  const hero = createArcologyDetails();
  const rain = createRain();
  const beacons = createBeacons(city.beacons);
  const cables = createCables();
  const steam = createSteam();
  const lights = createSearchlights();
  const emblem = createEmblem(camera);
  const traffic = createTraffic();
  const trains = createTrains();
  const walkers = createPedestrians();
  const blimp = createBlimp(screens[0].texture);
  const drones = createDrones();

  scene.add(
    sky,
    city.mesh,
    ground.mesh,
    signs.group,
    hero.group,
    beacons.mesh,
    cables.group,
    steam.mesh,
    lights.group,
    emblem.group,
    traffic.group,
    trains.group,
    walkers.group ?? walkers.mesh,
    blimp.group,
    drones.group,
    rain.mesh
  );

  const size = new THREE.Vector2(innerWidth, innerHeight);
  const post = createPost(renderer, scene, camera, size, pixelRatio);
  const rig = createCameraRig(camera, canvas);

  const pointMaterials = [beacons.material, cables.material, steam.material];
  const setPointScale = () => {
    const h = renderer.domElement.height;
    const uScale = h / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    for (const m of pointMaterials) {
      m.uniforms.uScale.value = uScale;
    }
  };

  const resize = () => {
    const w = innerWidth;
    const h = innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    post.setSize(w, h, pixelRatio);
    ground.setSize(w, h, pixelRatio);
    setPointScale();
  };
  resize();
  addEventListener('resize', resize);

  /* ---- interface ---- */
  let rainOn = true;
  let rainLevel = 1;
  const syncTour = () => {
    tourButton.textContent = `Auto camera: ${rig.auto ? 'on' : 'off'}`;
    tourButton.setAttribute('aria-pressed', String(rig.auto));
  };
  const toggleTour = () => {
    rig.setAuto(!rig.auto);
    syncTour();
  };
  tourButton.addEventListener('click', toggleTour);
  canvas.addEventListener('pointerdown', syncTour);
  canvas.addEventListener('wheel', syncTour, { passive: true });
  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) {
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 't') {
      toggleTour();
    } else if (k === 'r') {
      rainOn = !rainOn;
    } else if (k === 'h') {
      hud.classList.toggle('hidden');
    }
  };
  addEventListener('keydown', onKey);

  /* ---- loop ---- */
  const clock = new THREE.Clock();
  let time = 0;
  let nextBolt = 6 + Math.random() * 6;
  let boltStart = -10;
  let frames = 0;
  let acc = 0;
  let slowSeconds = 0;
  let raf = 0;
  let running = true;

  const lightning = (t) => {
    if (t > nextBolt) {
      boltStart = t;
      nextBolt = t + 6 + Math.random() * 12;
    }
    const d = t - boltStart;
    if (d < 0 || d > 0.9) {
      return 0;
    }
    // double-strike with a flicker tail
    const a = Math.exp(-d * 9) * (0.6 + 0.4 * Math.sin(d * 90));
    const b = d > 0.28 ? Math.exp(-(d - 0.28) * 7) * 0.8 : 0;
    return Math.max(0, a, b);
  };

  const frame = () => {
    if (!running) {
      return;
    }
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.1);
    time += dt;

    shared.uTime.value = time;
    shared.uFlash.value = lightning(time);
    post.grade.uniforms.uTime.value = time;
    post.grade.uniforms.uFlash.value = shared.uFlash.value;

    rig.update(dt);
    sky.position.copy(camera.position);

    rainLevel += ((rainOn ? 1 : 0) - rainLevel) * Math.min(1, dt * 3);
    rain.setIntensity(rainLevel);
    ground.setRain(rainLevel);
    rain.update(camera);
    ground.update();

    for (const s of screens) {
      s.update(time, dt);
    }
    signs.update(time);
    hero.update(time);
    lights.update(time);
    emblem.update(time);
    traffic.update(time, dt);
    trains.update(time);
    walkers.update(time, dt);
    blimp.update(time);
    drones.update(time);

    post.composer.render(dt);

    // FPS readout and adaptive resolution
    frames += 1;
    acc += dt;
    if (acc >= 1) {
      const fps = frames / acc;
      fpsLabel.textContent = String(Math.round(fps));
      slowSeconds = fps < 40 ? slowSeconds + 1 : 0;
      if (slowSeconds >= 2 && pixelRatio > MIN_PIXEL_RATIO) {
        pixelRatio = Math.max(MIN_PIXEL_RATIO, pixelRatio - 0.25);
        slowSeconds = 0;
        resize();
      }
      frames = 0;
      acc = 0;
    }
  };

  const onHide = () => {
    dispose();
  };

  function dispose() {
    running = false;
    cancelAnimationFrame(raf);
    removeEventListener('resize', resize);
    removeEventListener('keydown', onKey);
    removeEventListener('pagehide', onHide);
    tourButton.removeEventListener('click', toggleTour);
    canvas.removeEventListener('pointerdown', syncTour);
    canvas.removeEventListener('wheel', syncTour);
    rig.dispose();
    post.dispose();
    scene.traverse((o) => {
      o.geometry?.dispose?.();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        m?.dispose?.();
      }
    });
    renderer.dispose();
  }
  addEventListener('pagehide', onHide);

  // Compile everything before the first visible frame, then lift the boot screen.
  if (bootLine) {
    bootLine.textContent = 'compiling neon…';
  }
  renderer.compile(scene, camera);
  frame();
  requestAnimationFrame(() => {
    setTimeout(() => boot?.classList.add('done'), 700);
  });

  return dispose;
}

const dispose = start();
if (import.meta.hot) {
  import.meta.hot.dispose(dispose);
}
