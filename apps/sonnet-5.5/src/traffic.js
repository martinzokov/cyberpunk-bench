import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE, PITCH, shared } from './config.js';
import { createBeam } from './effects.js';
import { mulberry32, pick, range } from './util.js';

const dummy = new THREE.Object3D();
const CAR_COLORS = [PALETTE.cyan, PALETTE.magenta, PALETTE.orange, PALETTE.violet, PALETTE.ice, PALETTE.red];

function box(w, h, d, x, y, z, color) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    c.set([color.r, color.g, color.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/* -------------------------------------------------------------------------- */
/*  Vehicles: dark body + emissive lights + under-glow + light trail           */
/* -------------------------------------------------------------------------- */

const trailMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime },
    vertexShader: /* glsl */ `
      varying float vT;
      varying vec3 vC;
      void main() {
        vT = uv.y;
        vC = instanceColor;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vT;
      varying vec3 vC;
      void main() {
        float a = pow(1.0 - vT, 2.2);
        gl_FragColor = vec4(vC * a * 1.6, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

class VehicleFleet {
  // lanes: [{ axis:'z'|'x', pos, y, dir, speed }], scale enlarges the model
  constructor(count, laneFn, { scale = 1, trail = 12 } = {}) {
    this.count = count;
    this.rng = mulberry32(count * 977 + Math.round(scale * 10));
    this.items = [];
    for (let i = 0; i < count; i++) {
      this.items.push(laneFn(this.rng, i));
    }

    const bodyGeo = mergeGeometries([
      box(1.7, 0.55, 4.4, 0, 0, 0, new THREE.Color(1, 1, 1)),
      box(1.15, 0.45, 1.9, 0, 0.45, -0.3, new THREE.Color(0.6, 0.6, 0.7)),
    ]);
    const lightGeo = mergeGeometries([
      box(0.32, 0.16, 0.08, 0.55, 0.05, 2.22, new THREE.Color(5, 5.4, 6)),
      box(0.32, 0.16, 0.08, -0.55, 0.05, 2.22, new THREE.Color(5, 5.4, 6)),
      box(0.34, 0.14, 0.08, 0.6, 0.12, -2.22, new THREE.Color(5, 0.25, 0.3)),
      box(0.34, 0.14, 0.08, -0.6, 0.12, -2.22, new THREE.Color(5, 0.25, 0.3)),
    ]);
    const glowGeo = new THREE.BoxGeometry(1.5, 0.08, 3.6);
    glowGeo.translate(0, -0.32, 0);
    const trailGeo = new THREE.PlaneGeometry(0.7, trail);
    // lie flat behind the car; uv.y runs 0 (at the tail-lights) to 1 (far end)
    trailGeo.rotateX(-Math.PI / 2);
    trailGeo.translate(0, 0.1, -2.3 - trail / 2);

    this.body = new THREE.InstancedMesh(
      bodyGeo,
      new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x0c0a14 }),
      count
    );
    this.lights = new THREE.InstancedMesh(
      lightGeo,
      new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      count
    );
    this.glow = new THREE.InstancedMesh(glowGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), count);
    this.trail = new THREE.InstancedMesh(trailGeo, trailMaterial(), count);

    this.group = new THREE.Group();
    this.parts = [this.body, this.lights, this.glow, this.trail];
    for (const p of this.parts) {
      p.frustumCulled = false;
      this.group.add(p);
    }
    this.trail.renderOrder = 6;

    const col = new THREE.Color();
    this.items.forEach((it, i) => {
      col.copy(it.color).multiplyScalar(3.2);
      this.glow.setColorAt(i, col);
      col.copy(it.color).multiplyScalar(0.9);
      this.trail.setColorAt(i, col);
    });
    this.glow.instanceColor.needsUpdate = true;
    this.trail.instanceColor.needsUpdate = true;
    this.scale = scale;
    this.update(0, 0);
  }

  update(t, dt) {
    for (let i = 0; i < this.count; i++) {
      const it = this.items[i];
      it.s += it.speed * it.dir * dt;
      if (it.s > it.wrap) {
        it.s -= it.wrap * 2;
      } else if (it.s < -it.wrap) {
        it.s += it.wrap * 2;
      }
      const bob = it.bob ? Math.sin(t * 1.3 + it.phase) * it.bob : 0;
      if (it.axis === 'z') {
        dummy.position.set(it.pos + Math.sin(t * 0.6 + it.phase) * 0.4 * it.bob, it.y + bob, it.s + it.zOff);
        dummy.rotation.set(0, it.dir > 0 ? 0 : Math.PI, Math.sin(t * 0.9 + it.phase) * 0.05 * (it.bob ? 1 : 0));
      } else {
        dummy.position.set(it.s, it.y + bob, it.pos);
        dummy.rotation.set(0, it.dir > 0 ? Math.PI / 2 : -Math.PI / 2, Math.sin(t * 0.9 + it.phase) * 0.05);
      }
      dummy.scale.setScalar(this.scale);
      dummy.updateMatrix();
      for (const p of this.parts) {
        p.setMatrixAt(i, dummy.matrix);
      }
    }
    for (const p of this.parts) {
      p.instanceMatrix.needsUpdate = true;
    }
  }
}

// z-axis traffic in the avenue: left lanes flow toward camera, right lanes away
function skyLane(rng) {
  const lanes = [-16, -10, -4, 4, 10, 16];
  const pos = pick(rng, lanes);
  return {
    axis: 'z',
    pos: pos + range(rng, -1, 1),
    y: pick(rng, [24, 32, 44, 58, 74, 96, 122, 150]) + range(rng, -3, 3),
    dir: pos < 0 ? 1 : -1,
    speed: range(rng, 26, 62),
    wrap: 265,
    s: range(rng, -265, 265),
    zOff: -75,
    bob: range(rng, 0.2, 0.8),
    phase: rng() * 6,
    color: pick(rng, CAR_COLORS),
  };
}

// x-axis traffic threading the cross streets
function crossLane(rng) {
  const j = Math.floor(rng() * 6);
  return {
    axis: 'x',
    pos: 86 - PITCH * j + range(rng, -3, 3),
    y: range(rng, 36, 150),
    dir: rng() < 0.5 ? 1 : -1,
    speed: range(rng, 36, 80),
    wrap: 520,
    s: range(rng, -520, 520),
    zOff: 0,
    bob: range(rng, 0.2, 0.6),
    phase: rng() * 6,
    color: pick(rng, CAR_COLORS),
  };
}

function streetLane(rng) {
  const lanes = [-15, -9, -3, 3, 9, 15];
  const pos = pick(rng, lanes);
  return {
    axis: 'z',
    pos,
    y: 0.6,
    dir: pos < 0 ? 1 : -1,
    speed: range(rng, 8, 20),
    wrap: 260,
    s: range(rng, -260, 260),
    zOff: -40,
    bob: 0,
    phase: rng() * 6,
    color: pick(rng, CAR_COLORS),
  };
}

export function createTraffic() {
  const sky = new VehicleFleet(120, (rng, i) => (i % 4 === 0 ? crossLane(rng) : skyLane(rng)));
  const street = new VehicleFleet(26, (rng) => streetLane(rng), { trail: 7 });
  const group = new THREE.Group();
  group.add(sky.group, street.group);
  return {
    group,
    update(t, dt) {
      sky.update(t, dt);
      street.update(t, dt);
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Maglev trains on the elevated viaducts                                     */
/* -------------------------------------------------------------------------- */

function trainTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0a14';
  g.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 3 === 1 ? '#7dfff0' : '#d8f4ff';
    g.fillRect(12 + i * 62, 14, 48, 24);
  }
  g.fillStyle = '#ff2ec8';
  g.fillRect(0, 50, 512, 5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createTrains() {
  const cars = [
    // z, y (top of viaduct), dir, speed, carriages
    { z: 86 - PITCH * 2, y: 44 + 2, dir: 1, speed: 46, n: 6, off: -200 },
    { z: 86 - PITCH * 4, y: 90 + 2, dir: -1, speed: 64, n: 5, off: 260 },
  ];
  const total = cars.reduce((a, c) => a + c.n, 0);
  const geo = new THREE.BoxGeometry(16, 3.4, 3.6);
  const mat = new THREE.MeshBasicMaterial({ map: trainTexture(), toneMapped: false });
  mat.color.setScalar(1.6);
  const mesh = new THREE.InstancedMesh(geo, mat, total);
  mesh.frustumCulled = false;

  const glowGeo = new THREE.BoxGeometry(15, 0.15, 3.2);
  glowGeo.translate(0, -1.8, 0);
  const glow = new THREE.InstancedMesh(
    glowGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 2.6, 3), toneMapped: false }),
    total
  );
  glow.frustumCulled = false;

  const group = new THREE.Group();
  group.add(mesh, glow);
  const LOOP = 1100;
  return {
    group,
    update(t) {
      let idx = 0;
      for (const c of cars) {
        for (let i = 0; i < c.n; i++) {
          let x = (c.off + t * c.speed * c.dir - i * 17.2 * c.dir) % LOOP;
          if (x > LOOP / 2) {
            x -= LOOP;
          } else if (x < -LOOP / 2) {
            x += LOOP;
          }
          dummy.position.set(x, c.y, c.z);
          dummy.rotation.set(0, c.dir > 0 ? 0 : Math.PI, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          mesh.setMatrixAt(idx, dummy.matrix);
          glow.setMatrixAt(idx, dummy.matrix);
          idx++;
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      glow.instanceMatrix.needsUpdate = true;
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Pedestrians under neon umbrellas                                           */
/* -------------------------------------------------------------------------- */

export function createPedestrians(count = 150) {
  const rng = mulberry32(808);
  const canopy = new THREE.ConeGeometry(0.95, 0.42, 10);
  canopy.translate(0, 2.05, 0);
  const canopyMesh = new THREE.InstancedMesh(canopy, new THREE.MeshBasicMaterial({ toneMapped: false }), count);
  const body = new THREE.CapsuleGeometry(0.28, 1.1, 3, 6);
  body.translate(0, 0.85, 0);
  const bodyMesh = new THREE.InstancedMesh(body, new THREE.MeshBasicMaterial({ color: 0x0d0a16 }), count);
  canopyMesh.frustumCulled = false;
  bodyMesh.frustumCulled = false;

  const walkers = [];
  const col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const side = rng() < 0.5 ? -1 : 1;
    const c = pick(rng, [PALETTE.cyan, PALETTE.magenta, PALETTE.orange, PALETTE.violet, PALETTE.warm, PALETTE.red]);
    col.copy(c).multiplyScalar(range(rng, 0.7, 1.7));
    canopyMesh.setColorAt(i, col);
    walkers.push({
      x: side * range(rng, 18.6, 23.4),
      z: range(rng, 120, -250),
      dir: rng() < 0.5 ? 1 : -1,
      speed: range(rng, 1.1, 2.1),
      phase: rng() * 6,
    });
  }
  canopyMesh.instanceColor.needsUpdate = true;
  const group = new THREE.Group();
  group.add(canopyMesh, bodyMesh);
  return {
    group,
    update(t, dt) {
      walkers.forEach((w, i) => {
        w.z += w.dir * w.speed * dt;
        if (w.z > 125) {
          w.z = -255;
        } else if (w.z < -255) {
          w.z = 125;
        }
        const bob = Math.abs(Math.sin(t * 5 + w.phase)) * 0.08;
        dummy.position.set(w.x, bob, w.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        canopyMesh.setMatrixAt(i, dummy.matrix);
        bodyMesh.setMatrixAt(i, dummy.matrix);
      });
      canopyMesh.instanceMatrix.needsUpdate = true;
      bodyMesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Ad blimp and police drones                                                 */
/* -------------------------------------------------------------------------- */

export function createBlimp(screenTexture) {
  const group = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.SphereGeometry(1, 28, 16),
    new THREE.MeshBasicMaterial({ color: 0x120c1e })
  );
  hull.scale.set(44, 12, 12);
  group.add(hull);

  const screenMat = new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false, side: THREE.DoubleSide });
  screenMat.color.setScalar(1.9);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(40, 9.5), screenMat);
  screen.position.set(0, 0.5, 11.2);
  const screenB = screen.clone();
  screenB.position.z = -11.2;
  screenB.rotation.y = Math.PI;
  group.add(screen, screenB);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(8, 9, 0.6), new THREE.MeshBasicMaterial({ color: 0x0c0814 }));
  fin.position.set(-40, 0, 0);
  group.add(fin);

  const lamp = createBeam({ length: 170, r0: 0.5, r1: 15, color: new THREE.Color(1, 0.9, 0.8), intensity: 0.35, power: 1.4 });
  lamp.mesh.rotation.x = Math.PI;
  lamp.mesh.position.set(6, -7, 0);
  group.add(lamp.mesh);

  group.position.set(0, 168, -110);
  return {
    group,
    update(t) {
      const x = ((t * 7 + 300) % 900) - 450;
      group.position.x = x;
      group.position.y = 168 + Math.sin(t * 0.3) * 3;
    },
  };
}

export function createDrones(count = 4) {
  const rng = mulberry32(64);
  const group = new THREE.Group();
  const drones = [];
  for (let i = 0; i < count; i++) {
    const d = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 2.4), new THREE.MeshBasicMaterial({ color: 0x0a0812 }));
    d.add(body);
    const redMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.2, 0.3), toneMapped: false });
    const blueMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.0, 6), toneMapped: false });
    const l1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), redMat);
    const l2 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), blueMat);
    l1.position.set(1.3, 0.1, 0);
    l2.position.set(-1.3, 0.1, 0);
    d.add(l1, l2);
    const cone = createBeam({ length: 62, r0: 0.4, r1: 9, color: new THREE.Color(0.75, 0.9, 1), intensity: 0.5, power: 1.3 });
    cone.mesh.rotation.x = Math.PI;
    cone.mesh.position.y = -0.5;
    d.add(cone.mesh);
    group.add(d);
    drones.push({
      g: d,
      l1,
      l2,
      cx: range(rng, -12, 12),
      cz: range(rng, 60, -180),
      y: range(rng, 34, 70),
      r: range(rng, 6, 16),
      rate: range(rng, 0.15, 0.35) * (i % 2 ? 1 : -1),
      ph: rng() * 6,
    });
  }
  return {
    group,
    update(t) {
      for (const d of drones) {
        const a = t * d.rate + d.ph;
        d.g.position.set(d.cx + Math.cos(a) * d.r, d.y + Math.sin(t * 0.9 + d.ph) * 1.2, d.cz + Math.sin(a) * d.r * 2.5);
        d.g.rotation.y = -a + Math.PI / 2;
        const flash = Math.sin(t * 9 + d.ph) > 0;
        d.l1.visible = flash;
        d.l2.visible = !flash;
      }
    },
  };
}
