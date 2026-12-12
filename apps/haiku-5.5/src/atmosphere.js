import * as THREE from 'three';
import { ROAD_CENTERS, ROAD_SPAN } from './city.js';
import { createRandom, createSignTexture, pick } from './textures.js';

const RAIN_COUNT = 7000;
const RAIN_HALF_EXTENT = 170;
const RAIN_HEIGHT = 240;
const RAIN_SLANT = 0.12;
const RAIN_STRIDE = 5; // x, y, z, streak length, fall speed
const CAR_HEIGHT = 0.6;
const LANE_OFFSET = 3.5;

const SPINNER_LOOPS = [
  { radius: 205, height: 95, count: 5, speed: 0.011 },
  { radius: 265, height: 150, count: 6, speed: -0.008 },
  { radius: 330, height: 215, count: 7, speed: 0.006 },
];

const HOLO_ADS = [
  { text: 'Breathe easy, citizen', position: [23, 42, 69], rotationY: 0 },
  { text: 'Your debt is our home', position: [-69, 50, -23], rotationY: 0 },
  { text: 'Nexus cares for you', position: [115, 38, 23], rotationY: 0 },
  { text: 'Sleep is a privilege', position: [-23, 58, -115], rotationY: Math.PI / 2 },
];

const SKY_VERTEX_SHADER = `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 zenithColor;
  uniform vec3 horizonColor;
  uniform vec3 glowColor;
  varying vec3 vDirection;
  void main() {
    float height = vDirection.y;
    vec3 color = mix(horizonColor, zenithColor, smoothstep(0.0, 0.55, height));
    color += glowColor * exp(-abs(height) * 14.0) * 0.6;
    gl_FragColor = vec4(color, 1.0);
  }
`;

function createSky() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      zenithColor: { value: new THREE.Color('#05030c') },
      horizonColor: { value: new THREE.Color('#2b0f38') },
      glowColor: { value: new THREE.Color('#ff2e88') },
    },
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 16), material);
  mesh.renderOrder = -1;
  return mesh;
}

// Tilted megastructure rings hanging over the city, far beyond the fog.
function createOrbitalRings() {
  const group = new THREE.Group();
  group.position.y = 520;
  const rings = [
    { radius: 900, tube: 9, color: '#22e4ff', tilt: 1.25 },
    { radius: 980, tube: 3, color: '#ff2e88', tilt: 1.1 },
  ];
  for (const ring of rings) {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(ring.radius, ring.tube, 8, 240),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(ring.color).multiplyScalar(1.2), fog: false }),
    );
    mesh.rotation.x = ring.tilt;
    group.add(mesh);
  }
  return {
    object: group,
    update(elapsed) {
      group.rotation.y = elapsed * 0.01;
    },
  };
}

function wrapAround(value, center) {
  const span = RAIN_HALF_EXTENT * 2;
  const offset = (((value - center + RAIN_HALF_EXTENT) % span) + span) % span;
  return center + offset - RAIN_HALF_EXTENT;
}

function createRain(random) {
  const state = new Float32Array(RAIN_COUNT * RAIN_STRIDE);
  const positions = new Float32Array(RAIN_COUNT * 6);
  for (let index = 0; index < RAIN_COUNT; index++) {
    const offset = index * RAIN_STRIDE;
    state[offset] = (random() * 2 - 1) * RAIN_HALF_EXTENT;
    state[offset + 1] = random() * RAIN_HEIGHT;
    state[offset + 2] = (random() * 2 - 1) * RAIN_HALF_EXTENT;
    state[offset + 3] = 1.5 + random() * 2.5;
    state[offset + 4] = 110 + random() * 70;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({
    color: '#9fb4ff',
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;

  return {
    object: lines,
    update(_elapsed, delta, cameraPosition) {
      for (let index = 0; index < RAIN_COUNT; index++) {
        const offset = index * RAIN_STRIDE;
        state[offset + 1] -= state[offset + 4] * delta;
        if (state[offset + 1] < 0) {
          state[offset + 1] += RAIN_HEIGHT;
        }
        // Drops are folded into a box centred on the camera so rain is always around the viewer.
        const x = wrapAround(state[offset], cameraPosition.x);
        const z = wrapAround(state[offset + 2], cameraPosition.z);
        const y = state[offset + 1];
        const streak = state[offset + 3];
        const base = index * 6;
        positions[base] = x;
        positions[base + 1] = y;
        positions[base + 2] = z;
        positions[base + 3] = x + RAIN_SLANT * streak;
        positions[base + 4] = y + streak;
        positions[base + 5] = z;
      }
      geometry.attributes.position.needsUpdate = true;
    },
  };
}

function wrapRoadPosition(value) {
  return ((((value + ROAD_SPAN / 2) % ROAD_SPAN) + ROAD_SPAN) % ROAD_SPAN) - ROAD_SPAN / 2;
}

// Street traffic as instanced light streaks. One mesh per direction gives the headlight/taillight split.
function createLaneTraffic(random, { count, color, direction, laneOffset }) {
  const geometry = new THREE.BoxGeometry(0.4, 0.4, 3.4);
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.4) });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;

  const cars = Array.from({ length: count }, () => ({
    alongX: random() < 0.5,
    road: pick(random, ROAD_CENTERS),
    position: random() * ROAD_SPAN - ROAD_SPAN / 2,
    speed: (12 + random() * 14) * direction,
  }));
  const dummy = new THREE.Object3D();

  return {
    object: mesh,
    update(_elapsed, delta) {
      for (const [index, car] of cars.entries()) {
        car.position = wrapRoadPosition(car.position + car.speed * delta);
        if (car.alongX) {
          dummy.position.set(car.position, CAR_HEIGHT, car.road + laneOffset);
          dummy.rotation.set(0, Math.PI / 2, 0);
        } else {
          dummy.position.set(car.road + laneOffset, CAR_HEIGHT, car.position);
          dummy.rotation.set(0, 0, 0);
        }
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function createLoopCurve(radius, height) {
  const points = Array.from({ length: 12 }, (_, step) => {
    const angle = (step / 12) * Math.PI * 2;
    const wobble = 1 + 0.05 * Math.sin(angle * 3);
    return new THREE.Vector3(
      Math.cos(angle) * radius * wobble,
      height + 6 * Math.sin(angle * 2),
      Math.sin(angle) * radius * wobble,
    );
  });
  return new THREE.CatmullRomCurve3(points, true, 'centripetal');
}

// Air traffic on closed loops around the arcology.
function createSpinners(random) {
  const group = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x0b0c14, metalness: 0.85, roughness: 0.3 });
  const tailMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.1, 0.12) });
  const headMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.5, 2.3) });
  const bodyGeometry = new THREE.BoxGeometry(3, 1.1, 6);
  const lightGeometry = new THREE.BoxGeometry(2.4, 0.25, 0.1);
  const vehicles = [];

  for (const loop of SPINNER_LOOPS) {
    const curve = createLoopCurve(loop.radius, loop.height);
    for (let index = 0; index < loop.count; index++) {
      const vehicle = new THREE.Group();
      const tail = new THREE.Mesh(lightGeometry, tailMaterial);
      tail.position.z = -3.02;
      const head = new THREE.Mesh(lightGeometry, headMaterial);
      head.position.z = 3.02;
      vehicle.add(new THREE.Mesh(bodyGeometry, bodyMaterial), tail, head);
      group.add(vehicle);
      vehicles.push({
        vehicle,
        curve,
        speed: loop.speed,
        offset: index / loop.count + random() * 0.05,
      });
    }
  }

  return {
    object: group,
    update(elapsed) {
      for (const { vehicle, curve, speed, offset } of vehicles) {
        const progress = (((offset + elapsed * speed) % 1) + 1) % 1;
        const point = curve.getPointAt(progress);
        const direction = Math.sign(speed);
        const ahead = curve.getTangentAt(progress).multiplyScalar(direction).add(point);
        vehicle.position.copy(point);
        vehicle.lookAt(ahead);
      }
    },
  };
}

function createHolograms(random) {
  const group = new THREE.Group();

  const coreGroup = new THREE.Group();
  coreGroup.position.y = 430;
  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(16, 1),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#22e4ff').multiplyScalar(1.6),
      wireframe: true,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(7),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ff2e88').multiplyScalar(2),
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  coreGroup.add(shell, core);
  group.add(coreGroup);

  const adGroup = new THREE.Group();
  const ads = HOLO_ADS.map((ad) => {
    const material = new THREE.MeshBasicMaterial({
      map: createSignTexture(ad.text, '#22e4ff', { width: 1024, height: 288, scanlines: true }),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(26, (26 * 288) / 1024), material);
    panel.position.set(...ad.position);
    panel.rotation.y = ad.rotationY;
    adGroup.add(panel);
    return { panel, material, baseX: ad.position[0], phase: random() * 10 };
  });
  group.add(adGroup);

  return {
    object: group,
    update(elapsed) {
      coreGroup.rotation.y = elapsed * 0.3;
      shell.rotation.x = elapsed * 0.17;
      core.rotation.y = -elapsed * 0.6;
      for (const ad of ads) {
        // Brief glitch: the panel jolts sideways and brightens.
        const glitch = Math.sin(elapsed * 1.7 + ad.phase) * Math.sin(elapsed * 0.45 + ad.phase * 2) > 0.92;
        ad.panel.position.x = ad.baseX + (glitch ? 1.8 : 0);
        ad.material.color.setScalar(glitch ? 2.4 : 1.3);
      }
    },
  };
}

export function createAtmosphere() {
  const random = createRandom(4242);
  const group = new THREE.Group();

  const parts = [
    { object: createSky() },
    createOrbitalRings(),
    createRain(random),
    createLaneTraffic(random, { count: 90, color: '#fff1d6', direction: 1, laneOffset: LANE_OFFSET }),
    createLaneTraffic(random, { count: 90, color: '#ff1f3d', direction: -1, laneOffset: -LANE_OFFSET }),
    createSpinners(random),
    createHolograms(random),
  ];
  for (const part of parts) {
    group.add(part.object);
  }
  const animated = parts.filter((part) => part.update);

  return {
    group,
    update(elapsed, delta, camera) {
      for (const part of animated) {
        part.update(elapsed, delta, camera.position);
      }
    },
  };
}
