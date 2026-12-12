import * as THREE from 'three';
import {
  createEmblemTexture,
  createFacadeTextures,
  createLaneMarkingTexture,
  createRandom,
  createSignTexture,
  pick,
} from './textures.js';

export const BLOCK_SIZE = 46;
export const STREET_WIDTH = 16;
export const RING_BLOCKS = 3;
// Road centre lines, one every block boundary, from the outermost road on one side to the other.
export const ROAD_CENTERS = Array.from(
  { length: 2 * (RING_BLOCKS + 1) },
  (_, index) => (index - RING_BLOCKS - 0.5) * BLOCK_SIZE,
);
export const ROAD_SPAN = 2 * (RING_BLOCKS + 2) * BLOCK_SIZE;

const TILE_METERS = 12;
const FACADE_SEEDS = [11, 29, 47, 71, 97, 131];
const NEON_COLORS = ['#ff2e88', '#22e4ff', '#ffb42e', '#9d5cff', '#7cff6b'];
const SIGN_WORDS = [
  'Nexus',
  'Kairos',
  'Voidline',
  'Blackwell',
  'Helix-9',
  'Synthcore',
  'Zenith',
  'Meridian',
  'Nullpoint',
  'Omni-Labs',
];
const SIGN_BRIGHTNESS = 1.8;
const BEACON_GEOMETRY = new THREE.SphereGeometry(0.45, 8, 6);
const LIGHT_SPOTS = [
  { x: 23, z: 23, color: '#ff2e88' },
  { x: -23, z: -23, color: '#22e4ff' },
  { x: 23, z: -23, color: '#ffb42e' },
  { x: -23, z: 23, color: '#9d5cff' },
  { x: 115, z: -115, color: '#7cff6b' },
];

// BoxGeometry emits four vertices per face in +x, -x, +y, -y, +z, -z order. Scaling UVs by the
// real face size keeps window cells the same size on every building.
function createBuildingGeometry(width, height, depth) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const uv = geometry.attributes.uv;
  const faceSpans = [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ];
  faceSpans.forEach(([spanU, spanV], face) => {
    const repeatU = Math.max(1, Math.round(spanU / TILE_METERS));
    const repeatV = Math.max(1, Math.round(spanV / TILE_METERS));
    for (let corner = 0; corner < 4; corner++) {
      const index = face * 4 + corner;
      uv.setXY(index, uv.getX(index) * repeatU, uv.getY(index) * repeatV);
    }
  });
  uv.needsUpdate = true;
  return geometry.translate(0, height / 2, 0);
}

function createFacadeMaterials() {
  return FACADE_SEEDS.map((seed) => {
    const { map, emissiveMap } = createFacadeTextures(seed);
    return new THREE.MeshStandardMaterial({
      map,
      emissiveMap,
      emissive: 0xffffff,
      emissiveIntensity: 1.6,
      roughness: 0.55,
      metalness: 0.35,
    });
  });
}

function addStreets(group) {
  const roadGeometry = new THREE.PlaneGeometry(STREET_WIDTH, ROAD_SPAN).rotateX(-Math.PI / 2);
  const asphalt = new THREE.MeshStandardMaterial({
    color: 0x06060b,
    roughness: 0.16,
    metalness: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const markingTexture = createLaneMarkingTexture();
  markingTexture.repeat.set(1, ROAD_SPAN / 16);
  const markingMaterial = new THREE.MeshBasicMaterial({
    map: markingTexture,
    color: new THREE.Color(1.2, 0.8, 0.35),
    transparent: true,
    alphaTest: 0.5,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

  // Roads are built running along z; roads running along x are turned 90 degrees around y.
  const addRoad = (x, z, alongX) => {
    const rotationY = alongX ? Math.PI / 2 : 0;
    const road = new THREE.Mesh(roadGeometry, asphalt);
    road.position.set(x, 0.01, z);
    road.rotation.y = rotationY;
    const marking = new THREE.Mesh(roadGeometry, markingMaterial);
    marking.position.set(x, 0.03, z);
    marking.rotation.y = rotationY;
    group.add(road, marking);
  };
  for (const center of ROAD_CENTERS) {
    addRoad(center, 0, false);
    addRoad(0, center, true);
  }

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x0d0b15, roughness: 0.55, metalness: 0.25 }),
  );
  group.add(ground);
}

function addLights(group) {
  for (const spot of LIGHT_SPOTS) {
    const light = new THREE.PointLight(spot.color, 900, 130, 2);
    light.position.set(spot.x, 9, spot.z);
    group.add(light);
  }
}

function createSearchlight() {
  const geometry = new THREE.CylinderGeometry(70, 0.6, 900, 24, 1, true).translate(0, 450, 0);
  const material = new THREE.MeshBasicMaterial({
    color: 0xbfe9ff,
    transparent: true,
    opacity: 0.04,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const pivot = new THREE.Group();
  pivot.rotation.order = 'YXZ';
  pivot.add(new THREE.Mesh(geometry, material));
  return pivot;
}

function createNexusTower(facadeMaterials) {
  const group = new THREE.Group();
  const towerMaterial = facadeMaterials[0].clone();
  towerMaterial.emissiveIntensity = 2.2;

  const tiers = [
    { width: 30, depth: 30, height: 120, y: 0 },
    { width: 22, depth: 22, height: 110, y: 120 },
    { width: 14, depth: 14, height: 90, y: 230 },
  ];
  for (const tier of tiers) {
    const body = new THREE.Mesh(createBuildingGeometry(tier.width, tier.height, tier.depth), towerMaterial);
    body.position.y = tier.y;
    group.add(body);
  }

  const stripMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color('#22e4ff').multiplyScalar(2.4) });
  const stripGeometry = new THREE.BoxGeometry(0.5, 120, 0.5).translate(0, 60, 0);
  for (const [sx, sz] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    const strip = new THREE.Mesh(stripGeometry, stripMaterial);
    strip.position.set(sx * 15.3, 0, sz * 15.3);
    group.add(strip);
  }

  const emblemMaterial = new THREE.MeshBasicMaterial({
    map: createEmblemTexture('#22e4ff'),
    color: new THREE.Color(1.5, 1.5, 1.5),
    transparent: true,
    depthWrite: false,
  });
  const emblemGeometry = new THREE.PlaneGeometry(24, 24);
  // [x, z, rotationY] for each face of the lower tier, normals pointing outwards
  const faces = [
    [0, 15.2, 0],
    [0, -15.2, Math.PI],
    [15.2, 0, Math.PI / 2],
    [-15.2, 0, -Math.PI / 2],
  ];
  for (const [x, z, rotationY] of faces) {
    const emblem = new THREE.Mesh(emblemGeometry, emblemMaterial);
    emblem.position.set(x, 60, z);
    emblem.rotation.y = rotationY;
    group.add(emblem);
  }

  const crown = new THREE.Group();
  crown.position.y = 326;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(10, 0.5, 8, 64),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#22e4ff').multiplyScalar(2.6) }),
  );
  ring.rotation.x = Math.PI / 2.6;
  crown.add(ring);
  group.add(crown);

  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 3.5, 70, 8),
    new THREE.MeshStandardMaterial({ color: 0x14121e, metalness: 0.9, roughness: 0.25 }),
  );
  spire.position.y = 355;
  group.add(spire);

  const beaconMaterial = new THREE.MeshBasicMaterial({ color: 0x330505 });
  const beacon = new THREE.Mesh(BEACON_GEOMETRY, beaconMaterial);
  beacon.position.y = 392;
  group.add(beacon);

  const searchlights = [0, 1, 2].map((index) => {
    const angle = (index / 3) * Math.PI * 2;
    const pivot = createSearchlight();
    pivot.position.set(Math.cos(angle) * 9, 322, Math.sin(angle) * 9);
    group.add(pivot);
    return { pivot, offset: index * 2.1 };
  });

  return {
    group,
    update(elapsed) {
      crown.rotation.y = elapsed * 0.25;
      const on = Math.sin(elapsed * 1.6) > 0.2;
      beaconMaterial.color.setRGB(on ? 3 : 0.2, on ? 0.12 : 0.02, on ? 0.12 : 0.02);
      for (const light of searchlights) {
        light.pivot.rotation.y = elapsed * 0.11 + light.offset;
        light.pivot.rotation.x = 0.5 + 0.22 * Math.sin(elapsed * 0.21 + light.offset);
      }
    },
  };
}

function addCornerStrip(block, size, random, context) {
  if (random() < 0.5) {
    return;
  }
  const geometry = new THREE.BoxGeometry(0.35, size.height * 0.9, 0.35).translate(0, size.height * 0.45, 0);
  const strip = new THREE.Mesh(geometry, pick(random, context.stripMaterials));
  const sx = random() < 0.5 ? 1 : -1;
  const sz = random() < 0.5 ? 1 : -1;
  strip.position.set(sx * (size.width / 2 + 0.2), 0, sz * (size.depth / 2 + 0.2));
  block.add(strip);
}

function addFacadeSign(block, size, random, context) {
  if (size.height < 26 || random() > 0.4) {
    return;
  }
  const signWidth = Math.min(size.width * 0.75, 13);
  const signHeight = signWidth / 3.2;
  const y = 8 + random() * (size.height - 12 - signHeight);
  const faces = [
    { x: 0, z: size.depth / 2 + 0.15, rotationY: 0 },
    { x: 0, z: -size.depth / 2 - 0.15, rotationY: Math.PI },
    { x: size.width / 2 + 0.15, z: 0, rotationY: Math.PI / 2 },
    { x: -size.width / 2 - 0.15, z: 0, rotationY: -Math.PI / 2 },
  ];
  const face = pick(random, faces);
  const material = new THREE.MeshBasicMaterial({
    map: pick(random, context.signTextures),
    transparent: true,
    depthWrite: false,
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(signWidth, signHeight), material);
  sign.position.set(face.x, y, face.z);
  sign.rotation.y = face.rotationY;
  block.add(sign);
  context.signs.push({
    material,
    phase: random() * 10,
    speed: 1 + random() * 3,
    dead: random() < 0.12,
  });
}

function addRooftop(block, height, random, context) {
  if (random() < 0.45) {
    return;
  }
  const mastHeight = 5 + random() * 16;
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.2, mastHeight, 6).translate(0, mastHeight / 2, 0),
    context.metal,
  );
  mast.position.y = height;
  block.add(mast);

  const beaconMaterial = new THREE.MeshBasicMaterial({ color: 0x330505 });
  const beacon = new THREE.Mesh(BEACON_GEOMETRY, beaconMaterial);
  beacon.position.y = height + mastHeight;
  block.add(beacon);
  context.blinkers.push({ material: beaconMaterial, phase: random() * 10 });
}

function addBlock(parent, centerX, centerZ, random, context) {
  const distance = Math.hypot(centerX, centerZ);
  const proximity = 1 - Math.min(distance / 200, 1);
  const size = {
    width: 16 + random() * 12,
    depth: 16 + random() * 12,
    height: 30 + Math.pow(random(), 1.7) * 110 + proximity * 70 * random(),
  };

  const block = new THREE.Group();
  // Jitter stays under one metre so buildings keep clear of the street edges.
  block.position.set(centerX + (random() - 0.5) * 2, 0, centerZ + (random() - 0.5) * 2);
  const body = new THREE.Mesh(
    createBuildingGeometry(size.width, size.height, size.depth),
    pick(random, context.facadeMaterials),
  );
  block.add(body);

  addCornerStrip(block, size, random, context);
  addFacadeSign(block, size, random, context);
  addRooftop(block, size.height, random, context);
  parent.add(block);
}

export function createCity() {
  const random = createRandom(2077);
  const group = new THREE.Group();
  const facadeMaterials = createFacadeMaterials();
  const context = {
    facadeMaterials,
    signTextures: SIGN_WORDS.map((word, index) =>
      createSignTexture(word, NEON_COLORS[index % NEON_COLORS.length]),
    ),
    stripMaterials: NEON_COLORS.map(
      (color) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.4) }),
    ),
    metal: new THREE.MeshStandardMaterial({ color: 0x202030, metalness: 0.9, roughness: 0.4 }),
    signs: [],
    blinkers: [],
  };

  addStreets(group);
  addLights(group);
  const tower = createNexusTower(facadeMaterials);
  group.add(tower.group);

  for (let i = -RING_BLOCKS; i <= RING_BLOCKS; i++) {
    for (let j = -RING_BLOCKS; j <= RING_BLOCKS; j++) {
      if (i === 0 && j === 0) {
        continue;
      }
      addBlock(group, i * BLOCK_SIZE, j * BLOCK_SIZE, random, context);
    }
  }

  const { blinkers, signs } = context;
  return {
    group,
    update(elapsed) {
      tower.update(elapsed);
      for (const blinker of blinkers) {
        const on = Math.sin(elapsed * 2.4 + blinker.phase) > 0.3;
        blinker.material.color.setRGB(on ? 3 : 0.25, on ? 0.12 : 0.03, on ? 0.12 : 0.03);
      }
      for (const sign of signs) {
        // Two out-of-phase sines: most of the time a sign holds, then it stutters.
        const wave = Math.sin(elapsed * sign.speed + sign.phase) * Math.sin(elapsed * sign.speed * 2.31 + sign.phase * 0.7);
        const cutoff = sign.dead ? 0.4 : 0.93;
        sign.material.color.setScalar(wave > cutoff ? 0.12 : SIGN_BRIGHTNESS);
      }
    },
  };
}
