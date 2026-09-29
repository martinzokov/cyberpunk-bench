import * as THREE from 'three';
import { HERO_Z, PALETTE, shared } from './config.js';
import { COMMON_GLSL } from './fog.js';
import { mulberry32, range } from './util.js';

/* -------------------------------------------------------------------------- */
/*  Rain: streaks wrapped around the camera, animated entirely on the GPU      */
/* -------------------------------------------------------------------------- */

export function createRain(count = 11000) {
  const BOX_W = 340;
  const BOX_H = 260;
  const rng = mulberry32(99);
  const base = new Float32Array(count * 6);
  const end = new Float32Array(count * 2);
  const speed = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const x = rng() * BOX_W;
    const y = rng() * BOX_H;
    const z = rng() * BOX_W;
    const sp = range(rng, 95, 150);
    for (let k = 0; k < 2; k++) {
      base.set([x, y, z], (i * 2 + k) * 3);
      end[i * 2 + k] = k;
      speed[i * 2 + k] = sp;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 6), 3));
  geo.setAttribute('aBase', new THREE.BufferAttribute(base, 3));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uCam: { value: new THREE.Vector3() },
      uBox: { value: new THREE.Vector2(BOX_W, BOX_H) },
      uIntensity: { value: 1 },
      uFlash: shared.uFlash,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aBase;
      attribute float aEnd;
      attribute float aSpeed;
      uniform float uTime;
      uniform vec3 uCam;
      uniform vec2 uBox;
      varying float vA;
      void main() {
        vec3 p = aBase;
        p.y = mod(p.y - uTime * aSpeed, uBox.y);
        p.xz = mod(p.xz - uCam.xz + uBox.x * 0.5, uBox.x) - uBox.x * 0.5 + uCam.xz;
        vec3 dir = normalize(vec3(0.14, -1.0, 0.05));
        p -= dir * aEnd * 2.6;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = -mv.z;
        vA = (1.0 - aEnd * 0.85) * exp(-d * 0.0055) * smoothstep(0.5, 3.0, d);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      uniform float uFlash;
      varying float vA;
      void main() {
        vec3 c = vec3(0.55, 0.72, 1.0) * vA * (0.9 + uFlash * 3.0) * uIntensity;
        gl_FragColor = vec4(c, vA * uIntensity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.renderOrder = 10;
  return {
    mesh: lines,
    setIntensity(v) {
      mat.uniforms.uIntensity.value = v;
    },
    update(camera) {
      mat.uniforms.uCam.value.copy(camera.position);
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Round glowing points: aviation beacons, cable lanterns                     */
/* -------------------------------------------------------------------------- */

function pointsMaterial(uniforms, extraVertex, extraFragment) {
  return new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 800 }, uTime: shared.uTime, ...uniforms },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aPhase;
      attribute float aSize;
      uniform float uScale;
      uniform float uTime;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = -mv.z;
        vColor = aColor;
        vAlpha = 1.0;
        ${extraVertex}
        gl_PointSize = clamp(aSize * uScale / d, 1.5, 90.0);
        vAlpha *= exp(-d * 0.0009);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = pow(max(1.0 - r, 0.0), 2.2);
        ${extraFragment}
        gl_FragColor = vec4(vColor * a * vAlpha, a * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function buildPoints(list, size, material) {
  const pos = new Float32Array(list.length * 3);
  const col = new Float32Array(list.length * 3);
  const phase = new Float32Array(list.length);
  const sz = new Float32Array(list.length);
  list.forEach((p, i) => {
    pos.set([p.x, p.y, p.z], i * 3);
    col.set([p.color.r, p.color.g, p.color.b], i * 3);
    phase[i] = p.phase;
    sz[i] = p.size ?? size;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const pts = new THREE.Points(g, material);
  pts.frustumCulled = false;
  pts.renderOrder = 8;
  return pts;
}

export function createBeacons(beacons) {
  const list = beacons.map((b) => ({
    x: b.x,
    y: b.y,
    z: b.z,
    phase: b.r * 6.28,
    color: PALETTE.red.clone().multiplyScalar(4.5),
  }));
  const mat = pointsMaterial(
    {},
    'vAlpha = smoothstep(0.35, 0.75, 0.5 + 0.5 * sin(uTime * 1.6 + aPhase * 7.0));',
    ''
  );
  return { mesh: buildPoints(list, 2.6, mat), material: mat };
}

/* Cables strung across the avenue, hung with paper lanterns. */
export function createCables() {
  const rng = mulberry32(555);
  const positions = [];
  const lanterns = [];
  const palette = [PALETTE.orange, PALETTE.red, PALETTE.magenta, PALETTE.warm, PALETTE.cyan];
  const N = 42;
  for (let i = 0; i < N; i++) {
    const y0 = range(rng, 16, 78);
    const y1 = y0 + range(rng, -6, 6);
    const z0 = range(rng, 110, -230);
    const z1 = z0 + range(rng, -10, 10);
    const a = new THREE.Vector3(-23.5, y0, z0);
    const b = new THREE.Vector3(23.5, y1, z1);
    const sag = range(rng, 3, 9);
    const seg = 14;
    let prev = a.clone();
    for (let s = 1; s <= seg; s++) {
      const t = s / seg;
      const p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      positions.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
      prev = p;
    }
    if (rng() < 0.7) {
      const n = 3 + Math.floor(rng() * 5);
      const c = palette[Math.floor(rng() * palette.length)];
      for (let l = 0; l < n; l++) {
        const t = (l + 0.7 + rng() * 0.4) / (n + 0.4);
        const p = a.clone().lerp(b, t);
        p.y -= Math.sin(t * Math.PI) * sag + 0.9;
        lanterns.push({
          x: p.x,
          y: p.y,
          z: p.z,
          phase: rng() * 6.28,
          size: range(rng, 1.4, 2.2),
          color: c.clone().multiplyScalar(2.6),
        });
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const lines = new THREE.LineSegments(
    g,
    new THREE.LineBasicMaterial({ color: 0x1d1230, transparent: true, opacity: 0.9 })
  );
  lines.frustumCulled = false;

  const mat = pointsMaterial({}, 'vAlpha = 0.8 + 0.2 * sin(uTime * 2.0 + aPhase);', '');
  const pts = buildPoints(lanterns, 1.8, mat);
  const group = new THREE.Group();
  group.add(lines, pts);
  return { group, material: mat };
}

/* -------------------------------------------------------------------------- */
/*  Steam venting from street grates                                           */
/* -------------------------------------------------------------------------- */

export function createSteam() {
  const rng = mulberry32(31);
  const vents = [];
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    vents.push({
      x: rng() < 0.7 ? side * range(rng, 14, 20) : range(rng, -6, 6),
      z: range(rng, 95, -220),
      c: [PALETTE.magenta, PALETTE.cyan, PALETTE.orange, PALETTE.violet][i % 4],
    });
  }
  const per = 28;
  const total = vents.length * per;
  const pos = new Float32Array(total * 3);
  const seed = new Float32Array(total);
  const col = new Float32Array(total * 3);
  vents.forEach((v, vi) => {
    for (let k = 0; k < per; k++) {
      const i = vi * per + k;
      pos.set([v.x, 0.2, v.z], i * 3);
      seed[i] = rng();
      col.set([v.c.r, v.c.g, v.c.b], i * 3);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uScale: { value: 800 } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uScale;
      varying vec3 vColor;
      varying float vAge;
      void main() {
        float life = fract(uTime * 0.11 * (0.6 + aSeed * 0.8) + aSeed * 7.0);
        vec3 p = position + vec3(
          sin(aSeed * 40.0 + uTime * 0.5) * life * 3.0,
          life * 15.0,
          cos(aSeed * 33.0 + uTime * 0.4) * life * 3.0
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(mix(2.0, 8.5, life) * uScale / -mv.z, 1.0, 140.0);
        vColor = aColor;
        vAge = life;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAge;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d) * (1.0 - vAge) * smoothstep(0.0, 0.08, vAge) * 0.13;
        gl_FragColor = vec4((vColor * 0.9 + 0.08) * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 7;
  return { mesh: pts, material: mat };
}

/* -------------------------------------------------------------------------- */
/*  Volumetric-looking light beams (searchlights, drone cones, arcology beam)  */
/* -------------------------------------------------------------------------- */

const beamMaterialFor = (color, intensity, power, length) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uLength: { value: length },
      uColor: { value: color.clone() },
      uIntensity: { value: intensity },
      uPower: { value: power },
      uTime: shared.uTime,
    },
    vertexShader: /* glsl */ `
      uniform float uLength;
      varying float vT;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        vT = position.y / uLength;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      varying float vT;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        float edge = pow(abs(dot(normalize(vN), normalize(vView))), 1.4);
        float a = edge * pow(clamp(1.0 - vT, 0.0, 1.0), uPower) * uIntensity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

// Cone/cylinder whose small end sits at the origin and extends up +Y.
// vT is normalised height (0 at the source, 1 at the far end).
export function createBeam({ length, r0 = 0.4, r1 = 6, color, intensity = 0.5, power = 1.6 }) {
  const geo = new THREE.CylinderGeometry(r1, r0, length, 28, 1, true);
  geo.translate(0, length / 2, 0);
  const mesh = new THREE.Mesh(geo, beamMaterialFor(color, intensity, power, length));
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return { mesh };
}

export function createSearchlights() {
  const group = new THREE.Group();
  const lights = [];
  const spots = [
    { x: -110, z: 30, y: 150, color: PALETTE.cyan },
    { x: 96, z: -70, y: 190, color: PALETTE.magenta },
    { x: -70, z: -230, y: 240, color: PALETTE.orange },
    { x: 140, z: -300, y: 120, color: PALETTE.ice },
  ];
  spots.forEach((s, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(s.x, s.y, s.z);
    const { mesh } = createBeam({ length: 900, r0: 0.6, r1: 16, color: s.color, intensity: 0.42, power: 1.1 });
    pivot.add(mesh);
    group.add(pivot);
    lights.push({ pivot, beam: mesh, phase: i * 1.7, tilt: 0.35 + i * 0.05, rate: 0.12 + i * 0.03 });
  });
  return {
    group,
    update(t) {
      for (const l of lights) {
        l.pivot.rotation.y = t * l.rate + l.phase;
        l.beam.rotation.z = l.tilt + Math.sin(t * 0.25 + l.phase) * 0.12;
      }
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  The corporation's sigil: a holographic emblem hovering over the plaza      */
/* -------------------------------------------------------------------------- */

export function createEmblem(cameraRef) {
  const group = new THREE.Group();
  group.position.set(0, 118, HERO_Z + 118);

  const holoMat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uColor: { value: new THREE.Color(1.0, 0.16, 0.2) } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vP;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vP = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vP;
      void main() {
        float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        float scan = 0.55 + 0.45 * sin(vP.y * 1.6 - uTime * 4.0);
        float glitch = step(0.985, fract(sin(floor(uTime * 8.0) * 12.9898) * 43758.5453));
        float a = (0.12 + 0.75 * fres) * scan * (1.0 - glitch * 0.6);
        gl_FragColor = vec4(uColor * (0.3 + 2.2 * fres) * scan, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(15, 1), holoMat);
  const wire = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(27, 1)),
    new THREE.LineBasicMaterial({
      color: new THREE.Color(1.6, 0.35, 0.25),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const inner = new THREE.Mesh(
    new THREE.OctahedronGeometry(7, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.1, 0.7), toneMapped: false })
  );
  group.add(core, wire, inner);

  const rings = [];
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 0.5, 0.4),
    toneMapped: false,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  [40, 47, 55].forEach((r, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.28 + i * 0.05, 8, 160), ringMat);
    ring.rotation.set(1.1 * i, 0.4 * i, 0.5 * i);
    group.add(ring);
    rings.push(ring);
  });

  // Floating legend that always faces the camera.
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '800 64px "Arial Black", "Hiragino Sans", sans-serif';
  g.shadowColor = '#ff1f3d';
  g.shadowBlur = 24;
  g.fillStyle = '#ff5a6a';
  g.fillText('HALCYON·VOSS', 512, 52);
  g.shadowBlur = 8;
  g.font = '600 26px ui-monospace, Menlo, monospace';
  g.fillStyle = '#ffb3bb';
  g.fillText('TOMORROW, OWNED.', 512, 106);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(64, 8),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  label.material.color.setScalar(1.8);
  label.position.y = -62;
  group.add(label);

  return {
    group,
    update(t) {
      core.rotation.y = t * 0.35;
      core.rotation.x = t * 0.18;
      wire.rotation.y = -t * 0.22;
      wire.rotation.z = t * 0.09;
      inner.rotation.y = t * 1.1;
      inner.rotation.x = t * 0.7;
      rings.forEach((r, i) => {
        r.rotation.y += 0.004 * (i + 1) * (i % 2 ? -1 : 1);
        r.rotation.x += 0.0025 * (i + 1);
      });
      const pulse = 1 + Math.sin(t * 1.4) * 0.03;
      group.children[0].scale.setScalar(pulse);
      group.position.y = 118 + Math.sin(t * 0.6) * 2.5;
      label.lookAt(cameraRef.position);
    },
  };
}
