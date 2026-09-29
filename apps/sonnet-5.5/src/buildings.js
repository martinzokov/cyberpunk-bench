import * as THREE from 'three';
import {
  AVENUE_HALF,
  BLOCK,
  HERO_Z,
  PALETTE,
  PITCH,
  ROW0_Z,
  shared,
} from './config.js';
import { COMMON_GLSL } from './fog.js';
import { mulberry32, pick, range } from './util.js';

/* -------------------------------------------------------------------------- */
/*  Facade shader: one unit box, instanced. Windows, shopfronts, neon trims   */
/*  and data-pulses are all drawn procedurally from world-space coordinates.  */
/* -------------------------------------------------------------------------- */

const vertexShader = /* glsl */ `
attribute float aSeed;
attribute float aKind;
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vN;
varying vec3 vLocal;
varying vec3 vSize;
varying float vSeed;
varying float vKind;
varying vec3 vTint;

void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vN = normal;
  vLocal = position;
  vSize = vec3(
    length(instanceMatrix[0].xyz),
    length(instanceMatrix[1].xyz),
    length(instanceMatrix[2].xyz)
  );
  vSeed = aSeed;
  vKind = aKind;
  vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragmentShader = /* glsl */ `
${COMMON_GLSL}
varying vec3 vWorld;
varying vec3 vN;
varying vec3 vLocal;
varying vec3 vSize;
varying float vSeed;
varying float vKind;
varying vec3 vTint;

vec3 neonPick(float r) {
  if (r < 0.28) return vec3(0.0, 0.85, 1.0);
  if (r < 0.56) return vec3(1.0, 0.08, 0.7);
  if (r < 0.72) return vec3(1.0, 0.42, 0.06);
  if (r < 0.84) return vec3(0.55, 0.2, 1.0);
  if (r < 0.94) return vec3(1.0, 0.7, 0.34);
  return vec3(0.55, 1.0, 0.15);
}

void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vWorld);
  float seed = vSeed;
  float kind = vKind;
  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);

  vec3 albedo = vec3(0.1);
  vec3 emis = vec3(0.0);
  vec3 L = vec3(0.06, 0.04, 0.11);

  if (N.y > 0.5) {
    // ---- roof ----
    vec2 rp = vWorld.xz;
    float rg = h21(floor(rp / 3.0) + seed * 7.0);
    albedo = vec3(0.05, 0.05, 0.075) * (0.6 + 0.8 * rg);
    float edge = min((0.5 - abs(vLocal.x)) * vSize.x, (0.5 - abs(vLocal.z)) * vSize.z);
    emis += vTint * (1.0 - smoothstep(0.25, 0.5, edge)) * step(0.45, h11(seed * 11.3)) * 2.0;
    emis += step(0.988, h21(floor(rp / 2.5) + seed)) * vec3(1.0, 0.35, 0.18) * 2.0;
    L += vTint * 0.08;
  } else {
    // ---- walls ----
    bool isX = abs(N.x) > 0.5;
    float faceId = isX ? (N.x > 0.0 ? 1.0 : 2.0) : (N.z > 0.0 ? 3.0 : 4.0);
    float u = isX ? vWorld.z : vWorld.x;
    float v = vWorld.y;
    float fs = seed * 91.7 + faceId * 13.13;
    float along = isX ? vSize.z : vSize.x;
    float edge = (0.5 - abs(isX ? vLocal.z : vLocal.x)) * along;
    float dTop = (0.5 - vLocal.y) * vSize.y;

    float r0 = h11(seed * 3.1);
    float r1 = h11(seed * 5.7);
    float cw;
    float ch;
    float winX;
    float winY;
    float litP;
    bool glassy = (kind > 0.5 && kind < 1.5) || kind > 2.5;

    if (kind < 0.5) {
      cw = mix(2.8, 4.0, r0); ch = mix(3.2, 4.0, r1);
      winX = 0.5; winY = 0.5; litP = 0.40;
      albedo = vec3(0.11, 0.105, 0.14);
    } else if (kind < 1.5) {
      cw = mix(1.8, 3.6, r0); ch = mix(3.4, 4.2, r1);
      winX = 0.9; winY = 0.55; litP = 0.70;
      albedo = vec3(0.06, 0.09, 0.15);
    } else if (kind < 2.5) {
      cw = 2.6; ch = 3.0;
      winX = 0.5; winY = 0.45; litP = 0.50;
      vec2 pc = floor(vec2(u / 6.0, v / 5.0));
      albedo = vec3(0.16, 0.10, 0.08) * (0.6 + 0.8 * h21(pc + fs));
      albedo = mix(albedo, albedo.bgr * 1.2, step(0.8, h21(pc + fs + 4.0)));
    } else {
      cw = 9.0; ch = 5.2;
      winX = 0.94; winY = 0.5; litP = 0.16;
      albedo = vec3(0.035, 0.035, 0.06);
    }

    // window grid
    vec2 cell = vec2(u / cw, v / ch);
    vec2 id = floor(cell);
    vec2 f = fract(cell);
    float aa = max(fwidth(cell.x), fwidth(cell.y));
    vec2 dd = abs(f - 0.5) - 0.5 * vec2(winX, winY);
    float win = 1.0 - smoothstep(-aa * 0.5, aa, max(dd.x, dd.y));
    float aboveShops = smoothstep(7.0, 7.6, v);
    win *= aboveShops;

    float rr = h21(id + fs);
    float rowr = h21(vec2(id.y, fs));
    float mixr = (kind > 0.5 && kind < 1.5) ? rowr * 0.65 + rr * 0.35 : rr * 0.7 + rowr * 0.3;
    float lit = step(1.0 - litP, mixr);
    float tick = floor(uTime * 0.2 + rr * 50.0);
    float tg = h21(id * 1.7 + tick + fs);
    lit = abs(lit - step(0.985, tg));

    float cr = h21(id.yx * 1.3 + fs * 1.7);
    vec3 wc = vec3(1.0, 0.62, 0.28);
    if (glassy) {
      wc = mix(vec3(0.5, 0.82, 1.0), vec3(0.85, 0.95, 1.0), cr);
      if (cr > 0.9) wc = vTint;
    } else {
      if (cr > 0.9) wc = vec3(0.15, 0.8, 1.0);
      else if (cr > 0.82) wc = vec3(1.0, 0.1, 0.55);
      else if (cr > 0.76) wc = vec3(0.55, 0.3, 1.0);
      else if (cr > 0.4) wc = vec3(1.0, 0.75, 0.46);
    }
    float inten = mix(0.5, 2.1, h21(id + fs + 9.0));
    vec3 glass = vec3(0.008, 0.012, 0.028) + fres * vTint * 0.05;
    vec3 winCol = mix(glass, wc * inten, lit);
    float pf = smoothstep(0.3, 0.8, aa);
    vec3 avgCol = vec3(1.0, 0.7, 0.42) * litP * winX * winY * 1.1 * aboveShops;
    emis += mix(winCol * win, avgCol, pf);

    // floor ledges and grime
    albedo *= mix(0.6, 1.0, smoothstep(0.0, 0.12, f.y));
    albedo *= mix(0.45, 1.0, smoothstep(0.0, 7.0, v));

    // light spilling up from the neon street
    float spill = exp(-v * 0.03);
    vec3 spillCol = mix(
      vec3(1.0, 0.08, 0.65),
      vec3(0.0, 0.72, 1.0),
      smoothstep(0.3, 0.7, h21(vec2(floor(u / 14.0), fs)))
    );
    L += spillCol * spill * 0.5 + vTint * fres * 0.28;

    // crown light + corner strips
    float rn = h11(seed * 11.3);
    emis += vTint * (1.0 - smoothstep(0.3, 0.6, dTop)) * step(0.4, rn) * 2.6;
    emis += vTint * (1.0 - smoothstep(0.18, 0.35, edge)) * step(0.72, h11(seed * 17.9)) * 2.2;

    // data pulses running up the glass towers
    if (glassy) {
      float sw = cw * 3.0;
      float sid = floor(u / sw);
      float sf = fract(u / sw);
      float dx = abs(sf - 0.5) * sw;
      float stripe = 1.0 - smoothstep(0.2, 0.2 + fwidth(u) * 1.2, dx);
      float pulse = pow(0.5 + 0.5 * sin(v * 0.05 - uTime * (0.8 + h11(sid + fs) * 1.4) + h11(sid + fs + 1.0) * 6.28), 10.0);
      float onStripe = step(0.35, h11(sid * 1.7 + fs));
      emis += vTint * stripe * onStripe * (0.2 + 3.0 * pulse) * (kind > 2.5 ? 1.5 : 1.0);
    }

    // arcology seams
    if (kind > 2.5) {
      float fr = fract(v / 38.0);
      float seam = 1.0 - smoothstep(0.25, 0.25 + fwidth(v) * 1.5, min(fr, 1.0 - fr) * 38.0);
      emis += vTint * seam * (2.4 + 1.2 * sin(uTime * 1.5 + v * 0.1));
    }

    // street-level shopfronts
    if (v < 7.6) {
      float sx = floor(u / 5.0);
      float sr = h21(vec2(sx, fs));
      vec3 sc = neonPick(h21(vec2(sx + 7.0, fs)));
      float band = smoothstep(0.6, 1.0, v) * (1.0 - smoothstep(5.0, 5.4, v));
      float fr2 = fract(u / 2.5);
      float pane = smoothstep(0.08, 0.14, min(fr2, 1.0 - fr2));
      float shopOn = step(0.2, sr);
      emis += sc * band * pane * shopOn * (0.7 + 1.3 * h21(vec2(sx, fs + 5.0)));
      float aw = smoothstep(5.5, 5.7, v) * (1.0 - smoothstep(6.3, 6.5, v));
      emis += sc * aw * shopOn * 2.4 * (0.75 + 0.25 * sin(uTime * 3.0 * sr + sx));
    }
  }

  vec3 col = albedo * L + emis;
  col += albedo * uFlash * vec3(0.5, 0.65, 1.0) * 4.0;
  col = applyFog(col, vWorld);
  gl_FragColor = vec4(col, 1.0);
}
`;

export function createBuildingMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uFlash: shared.uFlash,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
    },
    vertexShader,
    fragmentShader,
  });
}

/* -------------------------------------------------------------------------- */
/*  Box collection -> one InstancedMesh                                        */
/* -------------------------------------------------------------------------- */

export const KIND = { MIDRISE: 0, GLASS: 1, SLUM: 2, ARCOLOGY: 3 };

class BoxSet {
  constructor() {
    this.items = [];
  }

  add(x, yBase, z, w, h, d, kind, tint, seed) {
    this.items.push({ x, y: yBase, z, w, h, d, kind, tint, seed });
  }

  build() {
    const n = this.items.length;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const seeds = new Float32Array(n);
    const kinds = new Float32Array(n);
    const tints = new Float32Array(n * 3);
    const mesh = new THREE.InstancedMesh(geo, createBuildingMaterial(), n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    this.items.forEach((b, i) => {
      p.set(b.x, b.y + b.h / 2, b.z);
      s.set(b.w, b.h, b.d);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      seeds[i] = b.seed;
      kinds[i] = b.kind;
      tints[i * 3] = b.tint.r;
      tints[i * 3 + 1] = b.tint.g;
      tints[i * 3 + 2] = b.tint.b;
    });
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    geo.setAttribute('aKind', new THREE.InstancedBufferAttribute(kinds, 1));
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 3));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  }
}

/* -------------------------------------------------------------------------- */
/*  City layout                                                                */
/* -------------------------------------------------------------------------- */

const TINTS = [
  [PALETTE.cyan, 0.26],
  [PALETTE.magenta, 0.26],
  [PALETTE.orange, 0.16],
  [PALETTE.violet, 0.12],
  [PALETTE.red, 0.1],
  [PALETTE.acid, 0.05],
  [PALETTE.ice, 0.05],
];

// Cool teal on the right of the avenue, hot pink/orange on the left.
function pickTint(rng, x) {
  const bias = x < 0 ? [PALETTE.magenta, PALETTE.orange] : [PALETTE.cyan, PALETTE.violet];
  if (rng() < 0.42) {
    return pick(rng, bias);
  }
  let r = rng();
  for (const [c, w] of TINTS) {
    r -= w;
    if (r <= 0) {
      return c;
    }
  }
  return PALETTE.cyan;
}

function heightAt(x, z) {
  const dz = (z + 380) / 300;
  const dx = x / 280;
  const core = Math.exp(-(dz * dz) - dx * dx * 0.6);
  const canyon = Math.exp(-(((Math.abs(x) - 55) / 60) ** 2));
  return 44 + 150 * core + 46 * canyon;
}

const ROWS = 14;
const COLS = 7;

export function generateCity() {
  const rng = mulberry32(20870);
  const set = new BoxSet();
  const anchors = { blade: [], front: [] };
  const beacons = [];

  for (let j = 0; j < ROWS; j++) {
    const zc = ROW0_Z - j * PITCH;
    for (const s of [-1, 1]) {
      for (let k = 0; k < COLS; k++) {
        // The arcology plaza: keep the two inner columns clear near the tower.
        if (k < 2 && zc < -240 && zc > -560) {
          continue;
        }
        const inner = AVENUE_HALF + k * PITCH;
        const cx = s * (inner + BLOCK / 2);
        const outer = k >= 3;
        const nx = outer ? (rng() < 0.7 ? 3 : 2) : rng() < 0.5 ? 2 : 1;
        const nz = outer ? 2 : rng() < 0.5 ? 2 : 1;
        const cellW = BLOCK / nx;
        const cellD = BLOCK / nz;

        for (let ix = 0; ix < nx; ix++) {
          for (let iz = 0; iz < nz; iz++) {
            const gap = range(rng, 0.5, 3.2);
            const w = cellW - gap;
            const d = cellD - gap;
            // ix = 0 is the cell nearest the avenue
            const lx = s * (inner + ix * cellW + cellW / 2);
            const lz = zc + BLOCK / 2 - iz * cellD - cellD / 2;

            let H = heightAt(lx, lz) * range(rng, 0.72, 1.38);
            if (rng() < 0.12 && k < 4) {
              H *= 1.45;
            }
            if (outer) {
              H *= 0.55;
            }
            H = Math.min(H, 300);

            const r = rng();
            let kind = KIND.MIDRISE;
            if (outer) {
              kind = r < 0.55 ? KIND.SLUM : KIND.MIDRISE;
            } else if (H > 150) {
              kind = r < 0.7 ? KIND.GLASS : KIND.MIDRISE;
            } else {
              kind = r < 0.38 ? KIND.GLASS : r < 0.8 ? KIND.MIDRISE : KIND.SLUM;
            }
            const tint = pickTint(rng, lx);
            const seed = rng() * 100 + 1;

            const tiers = 1 + (rng() < 0.65 ? 1 : 0) + (rng() < 0.3 ? 1 : 0);
            const fracs = tiers === 1 ? [1] : tiers === 2 ? [0.62, 0.38] : [0.5, 0.3, 0.2];
            let y = 0;
            let tw = w;
            let td = d;
            for (let t = 0; t < tiers; t++) {
              const th = H * fracs[t];
              set.add(lx, y, lz, tw, th, td, kind, tint, seed + t * 0.37);
              y += th;
              tw *= range(rng, 0.7, 0.88);
              td *= range(rng, 0.7, 0.88);
            }

            // rooftop antenna + aviation light
            if (H > 90 && rng() < 0.8) {
              const ah = range(rng, 10, 32);
              set.add(lx, y, lz, 0.7, ah, 0.7, KIND.ARCOLOGY, PALETTE.red, seed);
              beacons.push({ x: lx, y: y + ah + 0.5, z: lz, r: rng() });
            }

            // sign anchors on the walls that face the avenue
            if (k === 0 && ix === 0) {
              const h0 = H * fracs[0];
              anchors.blade.push({
                s,
                faceX: s * (inner + ix * cellW + gap / 2),
                z0: lz - d / 2,
                z1: lz + d / 2,
                hMax: h0,
              });
              if (iz === 0) {
                anchors.front.push({
                  x0: lx - w / 2,
                  w,
                  zFace: lz + d / 2,
                  hMax: h0,
                  s,
                });
              }
            }
          }
        }
      }
    }
  }

  addStalls(set, rng);
  addInfrastructure(set);
  addArcology(set, beacons);

  return { mesh: set.build(), anchors, beacons, count: set.items.length };
}

// Market stalls and kiosks crowding the sidewalks.
function addStalls(set, rng) {
  for (const s of [-1, 1]) {
    let z = 112;
    while (z > -240) {
      const stepZ = range(rng, 4, 9);
      // cross streets are centred on z = 86 - 68j; keep their mouths open
      const m = (((z - 86) % PITCH) + PITCH) % PITCH;
      const nearCross = Math.min(m, PITCH - m) < 10;
      if (!nearCross) {
        const w = range(rng, 2.6, 4.2);
        const h = range(rng, 3.5, 8);
        const d = range(rng, 3, 5);
        const x = s * (AVENUE_HALF - 1.2 - w / 2 - rng() * 0.6);
        set.add(x, 0, z, w, h, d, KIND.SLUM, pickTint(rng, x), rng() * 100 + 1);
      }
      z -= stepZ;
    }
  }
}

// Viaducts, pylons and glass sky-bridges crossing the avenue.
function addInfrastructure(set) {
  const viaducts = [
    { z: 86 - PITCH * 2, y: 40, h: 4, d: 6, tint: PALETTE.cyan },
    { z: 86 - PITCH * 4, y: 86, h: 4, d: 5, tint: PALETTE.magenta },
  ];
  for (const v of viaducts) {
    set.add(0, v.y, v.z, 1000, v.h, v.d, KIND.ARCOLOGY, v.tint, 12.5 + v.y);
    for (const px of [-21.5, 21.5]) {
      set.add(px, 0, v.z, 3.2, v.y, 3.2, KIND.ARCOLOGY, v.tint, 3.3 + px);
    }
  }
  const bridges = [
    { z: 86 - PITCH, y: 60, h: 7, d: 8, tint: PALETTE.magenta },
    { z: 86 - PITCH * 3, y: 118, h: 6, d: 7, tint: PALETTE.cyan },
  ];
  for (const b of bridges) {
    set.add(0, b.y, b.z, AVENUE_HALF * 2 + 2, b.h, b.d, KIND.GLASS, b.tint, 40.1 + b.y);
  }
}

// HALCYON-VOSS arcology: a stepped black monolith with red seams and twin fins.
function addArcology(set, beacons) {
  const c = HERO_Z;
  const red = PALETTE.red;
  const orange = PALETTE.orange;
  const A = KIND.ARCOLOGY;
  set.add(0, 0, c, 170, 34, 132, A, orange, 71.1);
  set.add(0, 34, c, 100, 150, 100, A, red, 72.2);
  set.add(0, 184, c, 80, 120, 80, A, red, 73.3);
  set.add(0, 304, c, 58, 84, 58, A, red, 74.4);
  set.add(0, 388, c, 70, 12, 70, A, orange, 75.5);
  set.add(0, 400, c, 12, 78, 12, A, red, 76.6);
  // twin fins
  set.add(-86, 0, c + 6, 32, 230, 34, KIND.GLASS, PALETTE.magenta, 77.7);
  set.add(86, 0, c + 6, 32, 260, 34, KIND.GLASS, PALETTE.cyan, 78.8);
  set.add(-118, 0, c - 30, 26, 170, 26, KIND.GLASS, PALETTE.violet, 79.9);
  set.add(118, 0, c - 30, 26, 190, 26, KIND.GLASS, PALETTE.magenta, 80.5);
  beacons.push({ x: 0, y: 480, z: c, r: 0.1 });
  beacons.push({ x: -86, y: 232, z: c + 6, r: 0.4 });
  beacons.push({ x: 86, y: 262, z: c + 6, r: 0.7 });
}
