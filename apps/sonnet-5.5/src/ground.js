import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { HERO_Z, PALETTE, shared } from './config.js';
import { COMMON_GLSL } from './fog.js';

const MAX_POOLS = 20;

const vertexShader = /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vReflUv;
varying vec3 vWorld;
void main() {
  vReflUv = textureMatrix * vec4(position, 1.0);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragmentShader = /* glsl */ `
${COMMON_GLSL}
uniform sampler2D tDiffuse;
uniform vec4 uPools[${MAX_POOLS}];
uniform vec3 uPoolCol[${MAX_POOLS}];
uniform float uHeroZ;
uniform float uRain;
varying vec4 vReflUv;
varying vec3 vWorld;

// gradient of a single expanding ripple ring in a jittered grid cell
vec2 ripple(vec2 p, float scale, float t, float seed) {
  vec2 q = p * scale;
  vec2 cell = floor(q);
  vec2 f = fract(q) - 0.5;
  float rnd = h21(cell + seed);
  vec2 c = vec2(h21(cell + seed + 3.1), h21(cell + seed + 7.7)) - 0.5;
  c *= 0.5;
  float phase = fract(t * (0.5 + rnd * 0.4) + rnd * 9.0);
  vec2 dv = f - c;
  float r = length(dv) + 1e-4;
  float R = phase * 0.55;
  float w = 0.05;
  float ring = exp(-pow((r - R) / w, 2.0)) * (1.0 - phase) * (1.0 - phase);
  float dring = ring * (-2.0 * (r - R) / (w * w));
  return dv / r * dring * step(0.35, rnd) * 0.02;
}

void main() {
  vec2 p = vWorld.xz;
  float ax = abs(p.x);

  // ---- zoning ----
  float m = mod(p.y - 86.0 + 34.0, 68.0) - 34.0; // signed distance to nearest cross street
  float cz = abs(m);
  float avenue = 1.0 - smoothstep(24.0, 24.6, ax);
  float roadA = 1.0 - smoothstep(17.6, 18.0, ax);
  float crossRoad = 1.0 - smoothstep(6.0, 6.4, cz);
  float crossAll = 1.0 - smoothstep(8.0, 8.4, cz);
  float road = max(roadA, crossRoad * step(p.y, 122.0));
  float paved = max(avenue, crossAll);

  // ---- surface ----
  float grime = fbm(p * 0.12) * 0.7 + fbm(p * 0.9) * 0.3;
  vec3 asphalt = vec3(0.028, 0.028, 0.036) * (0.7 + 0.9 * grime);
  vec2 tile = fract(p / 1.6);
  float grout = 1.0 - smoothstep(0.0, 0.03, min(min(tile.x, tile.y), min(1.0 - tile.x, 1.0 - tile.y)));
  vec3 walk = vec3(0.07, 0.065, 0.085) * (0.7 + 0.6 * grime) * (1.0 - grout * 0.5);
  vec3 albedo = mix(walk, asphalt, road);
  albedo = mix(vec3(0.02), albedo, paved);

  // ---- markings ----
  float onAve = roadA * step(p.y, 122.0);
  float dbl = onAve * (step(abs(ax - 0.55), 0.09));
  float dash = step(0.5, fract(p.y / 9.0));
  float lane = onAve * dash * (step(abs(ax - 6.0), 0.09) + step(abs(ax - 12.0), 0.09));
  float edgeL = onAve * step(abs(ax - 17.3), 0.11);
  float zebra = step(6.4, cz) * step(cz, 9.6) * onAve * step(0.5, fract(p.x / 1.5));
  albedo += vec3(0.75, 0.6, 0.1) * dbl * 0.5;
  albedo += vec3(0.7) * (lane * 0.4 + edgeL * 0.35 + zebra * 0.4);

  // ---- wetness ----
  float pud = smoothstep(0.32, 0.72, fbm(p * 0.045) + 0.22 * fbm(p * 0.38));
  float wet = mix(0.5, 1.0, pud);
  wet = mix(wet * 0.55, wet, road);

  // ---- rain ripples ----
  vec2 rip = (ripple(p, 0.9, uTime, 1.0) + ripple(p, 1.6, uTime * 1.2, 5.0) + ripple(p, 2.7, uTime * 1.4, 9.0)) * uRain;
  vec2 rough = (vec2(vnoise(p * 3.0 + uTime * 0.2), vnoise(p * 3.0 + 40.0)) - 0.5) * 0.004;

  // ---- reflection (streaky wet asphalt) ----
  vec2 uv = vReflUv.xy / vReflUv.w;
  uv += rip * pud * 1.8 + rough * (1.0 - pud * 0.5);
  float smear = mix(0.011, 0.005, pud);
  vec3 refl = vec3(0.0);
  float wsum = 0.0;
  for (int i = -4; i <= 4; i++) {
    float fi = float(i);
    float w = exp(-fi * fi * 0.09);
    refl += texture2D(tDiffuse, uv + vec2(0.0, fi * smear * 0.6)).rgb * w;
    wsum += w;
  }
  refl /= wsum;

  vec3 V = normalize(cameraPosition - vWorld);
  float ndv = clamp(V.y, 0.0, 1.0);
  float F = clamp(0.22 + 0.78 * pow(1.0 - ndv, 3.0), 0.0, 1.0);

  // ---- neon light pools ----
  vec3 pool = vec3(0.0);
  for (int i = 0; i < ${MAX_POOLS}; i++) {
    vec4 pp = uPools[i];
    float d = length(p - pp.xy);
    pool += uPoolCol[i] * pp.w * exp(-(d * d) / (pp.z * pp.z));
  }

  vec3 col = albedo * (0.05 + pool * 1.3) + pool * 0.14 * (0.4 + wet);
  col += refl * F * wet * mix(0.55, 1.0, road) * vec3(1.0, 0.97, 1.03);

  // ---- arcology plaza: data grid + expanding pulse rings ----
  float pz = smoothstep(-236.0, -256.0, p.y) * (1.0 - smoothstep(-350.0, -360.0, p.y));
  vec2 g = abs(fract(p / 9.0) - 0.5);
  float gridLine = 1.0 - smoothstep(0.0, 0.03, min(g.x, g.y));
  float rd = length(p - vec2(0.0, uHeroZ + 70.0));
  float pulse = pow(0.5 + 0.5 * sin(rd * 0.09 - uTime * 1.4), 8.0);
  col += vec3(1.0, 0.1, 0.16) * pz * (gridLine * (0.25 + pulse * 1.8) + pulse * 0.05);

  col += albedo * uFlash * vec3(0.6, 0.7, 1.0) * 5.0;
  col = applyFog(col, vWorld);
  gl_FragColor = vec4(col, 1.0);
}
`;

// Hand-placed neon puddles of light: x, z, radius, strength.
function poolLayout() {
  const c = PALETTE;
  const pools = [];
  const add = (x, z, r, s, color) => pools.push({ x, z, r, s, color });
  for (let i = 0; i < 6; i++) {
    const z = 80 - i * 52;
    add(-21, z, 20, 1.0, i % 2 ? c.magenta : c.orange);
    add(21, z - 20, 20, 1.0, i % 2 ? c.cyan : c.violet);
  }
  add(0, HERO_Z + 130, 90, 1.4, c.red);
  add(0, -120, 40, 0.5, c.magenta);
  add(0, 20, 34, 0.45, c.cyan);
  return pools.slice(0, MAX_POOLS);
}

export function createGround(renderSize, pixelRatio) {
  const pools = poolLayout();
  const poolVec = [];
  const poolCol = [];
  for (let i = 0; i < MAX_POOLS; i++) {
    const p = pools[i];
    poolVec.push(p ? new THREE.Vector4(p.x, p.z, p.r, p.s * 0.55) : new THREE.Vector4(0, 0, 1, 0));
    poolCol.push(p ? p.color.clone() : new THREE.Color(0, 0, 0));
  }

  const shader = {
    name: 'WetStreet',
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uTime: { value: 0 },
      uFlash: { value: 0 },
      uFogColor: { value: shared.uFogColor.value },
      uFogDensity: { value: shared.uFogDensity.value },
      uPools: { value: poolVec },
      uPoolCol: { value: poolCol },
      uHeroZ: { value: HERO_Z },
      uRain: { value: 1 },
    },
    vertexShader,
    fragmentShader,
  };

  const reflector = new Reflector(new THREE.PlaneGeometry(6000, 6000), {
    shader,
    clipBias: 0.003,
    textureWidth: Math.floor(renderSize.x * pixelRatio * 0.5),
    textureHeight: Math.floor(renderSize.y * pixelRatio * 0.5),
    multisample: 0,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(0, 0, -200);

  const u = reflector.material.uniforms;
  return {
    mesh: reflector,
    setSize(w, h, pr) {
      reflector.getRenderTarget().setSize(Math.floor(w * pr * 0.5), Math.floor(h * pr * 0.5));
    },
    update() {
      u.uTime.value = shared.uTime.value;
      u.uFlash.value = shared.uFlash.value;
    },
    setRain(v) {
      u.uRain.value = v;
    },
  };
}
