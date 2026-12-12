import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { createAtmosphere } from './atmosphere.js';
import { createCity, ROAD_CENTERS } from './city.js';

const FOG_COLOR = '#1a0a24';
const FOG_DENSITY = 0.0042;
const CAMERA_FLOOR = 14;
const CAMERA_CLIMB = 85;
const CAMERA_LAPS_PER_SECOND = 0.013;
const CAMERA_LOOK_AHEAD = 0.035;
const CITY_FOCUS = new THREE.Vector3(0, 110, 0);
const RING_ROAD_EDGE = ROAD_CENTERS[6];
const RING_ROAD = [
  [RING_ROAD_EDGE, -RING_ROAD_EDGE],
  [RING_ROAD_EDGE, 0],
  [RING_ROAD_EDGE, RING_ROAD_EDGE],
  [0, RING_ROAD_EDGE],
  [-RING_ROAD_EDGE, RING_ROAD_EDGE],
  [-RING_ROAD_EDGE, 0],
  [-RING_ROAD_EDGE, -RING_ROAD_EDGE],
  [0, -RING_ROAD_EDGE],
];

const FILM_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float time;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      // Slight chromatic split that grows toward the edges of the frame.
      vec2 offset = (uv - 0.5) * 0.0035;
      vec3 color = vec3(
        texture2D(tDiffuse, uv + offset).r,
        texture2D(tDiffuse, uv).g,
        texture2D(tDiffuse, uv - offset).b
      );
      float vignette = 1.0 - smoothstep(0.25, 0.95, distance(uv, vec2(0.5)));
      color *= mix(0.35, 1.0, vignette);
      color += (hash(uv * 1024.0 + fract(time)) - 0.5) * 0.035;
      gl_FragColor = vec4(color, 1.0);
    }
  `,
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.append(renderer.domElement);

// Neon panels in a dark studio give the wet asphalt and glass something to reflect.
function createReflectionEnvironment() {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#0d0716');
  const panelGeometry = new THREE.PlaneGeometry(60, 140);
  const panelColors = ['#ff2e88', '#22e4ff', '#ffb42e', '#9d5cff'];
  for (const [index, color] of panelColors.entries()) {
    const angle = (index / panelColors.length) * Math.PI * 2;
    const panel = new THREE.Mesh(
      panelGeometry,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3), side: THREE.DoubleSide }),
    );
    panel.position.set(Math.cos(angle) * 120, 70, Math.sin(angle) * 120);
    panel.lookAt(0, 70, 0);
    envScene.add(panel);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const texture = generator.fromScene(envScene, 0.04).texture;
  generator.dispose();
  return texture;
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(FOG_COLOR);
scene.fog = new THREE.FogExp2(FOG_COLOR, FOG_DENSITY);
scene.environment = createReflectionEnvironment();
scene.environmentIntensity = 0.6;
scene.add(new THREE.HemisphereLight('#6a4aa8', '#050409', 0.45));
const moon = new THREE.DirectionalLight('#8fb0ff', 0.3);
moon.position.set(-200, 400, 150);
scene.add(moon);

const city = createCity();
const atmosphere = createAtmosphere();
scene.add(city.group, atmosphere.group);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 6000);
const ringRoad = new THREE.CatmullRomCurve3(
  RING_ROAD.map(([x, z]) => new THREE.Vector3(x, 0, z)),
  true,
  'centripetal',
);
const pointer = new THREE.Vector2();
const smoothedPointer = new THREE.Vector2();
window.addEventListener('pointermove', (event) => {
  pointer.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
});

// The camera drives the ring road between the street canyons, climbing slowly from street level
// to an overview, and turns toward the central tower at the top of the climb.
function updateCamera(elapsed) {
  const progress = (elapsed * CAMERA_LAPS_PER_SECOND) % 1;
  const climb = 0.5 - 0.5 * Math.cos(elapsed * 0.07);
  const position = ringRoad.getPointAt(progress);
  position.y = CAMERA_FLOOR + CAMERA_CLIMB * climb;

  const target = ringRoad
    .getPointAt((progress + CAMERA_LOOK_AHEAD) % 1)
    .lerp(CITY_FOCUS, 0.15 + 0.2 * climb);
  smoothedPointer.lerp(pointer, 0.05);
  target.x += smoothedPointer.x * 6;
  target.y += smoothedPointer.y * 3;

  camera.position.copy(position);
  camera.lookAt(target);
}

const composerTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
  type: THREE.HalfFloatType,
  samples: 4,
});
const composer = new EffectComposer(renderer, composerTarget);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(
  new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.8, 0.55, 0.85),
);
const film = new ShaderPass(FILM_SHADER);
composer.addPass(film);
composer.addPass(new OutputPass());
composer.setSize(window.innerWidth, window.innerHeight);

window.addEventListener('resize', () => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  composer.setSize(width, height);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  city.update(elapsed);
  atmosphere.update(elapsed, delta, camera);
  updateCamera(elapsed);
  film.uniforms.time.value = elapsed;
  composer.render(delta);
});
