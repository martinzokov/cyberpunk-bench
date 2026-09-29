import * as THREE from 'three';
import { shared } from './config.js';
import { COMMON_GLSL } from './fog.js';

const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragmentShader = /* glsl */ `
${COMMON_GLSL}
varying vec3 vDir;

void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.3, 1.0);

  vec3 zenith = vec3(0.004, 0.006, 0.022);
  vec3 mid = vec3(0.028, 0.010, 0.07);
  vec3 col = mix(uFogColor * 1.5, mid, smoothstep(0.0, 0.33, h));
  col = mix(col, zenith, smoothstep(0.22, 0.85, h));

  // city glow hugging the horizon
  float glow = exp(-abs(d.y) * 7.0);
  col += vec3(0.16, 0.035, 0.16) * glow;

  // a poisoned, dim sun-disc behind the smog
  vec3 sun = normalize(vec3(0.52, 0.30, -1.0));
  float ds = dot(d, sun);
  float disc = smoothstep(0.9975, 0.9985, ds);
  float halo = pow(max(ds, 0.0), 90.0);
  col += vec3(1.0, 0.16, 0.07) * (disc * 0.9 + halo * 0.35);

  if (d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.14) * 0.55;
    vec2 drift = vec2(uTime * 0.006, uTime * 0.003);
    float c1 = fbm(uv * 1.2 + drift);
    float c2 = fbm(uv * 3.1 - drift * 2.0 + 5.0);
    float cl = smoothstep(0.34, 0.86, c1 * 0.78 + c2 * 0.32);

    // clouds are lit from below by the neon city
    vec3 lit = mix(vec3(1.0, 0.10, 0.5), vec3(0.08, 0.55, 1.0), fbm(uv * 0.7 + 9.0));
    float low = 1.0 - smoothstep(0.0, 0.7, d.y);
    vec3 cloud = lit * (0.06 + 0.5 * low) * (0.35 + cl) + vec3(0.012, 0.012, 0.035);
    float vis = cl * smoothstep(0.0, 0.14, d.y) * 0.9;
    col = mix(col, cloud, vis);

    // lightning lights the cloud deck
    col += vec3(0.55, 0.62, 1.0) * uFlash * (0.25 + cl * 1.6) * smoothstep(0.0, 0.2, d.y);
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

export function createSky() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uFlash: shared.uFlash,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
    },
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24), material);
  mesh.renderOrder = -1000;
  mesh.frustumCulled = false;
  return mesh;
}
