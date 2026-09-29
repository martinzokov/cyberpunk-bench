// GLSL shared by every custom shader: global uniforms, hashes and fog.
// Exp-squared fog plus a low-lying haze that pools in the street canyon.
export const COMMON_GLSL = /* glsl */ `
uniform float uTime;
uniform float uFlash;
uniform vec3 uFogColor;
uniform float uFogDensity;

float h11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float h21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
    mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec2(17.1, 9.2);
    a *= 0.5;
  }
  return s;
}

vec3 applyFog(vec3 col, vec3 wp) {
  float d = length(wp - cameraPosition);
  float f = 1.0 - exp(-pow(d * uFogDensity, 2.0));
  float low = exp(-max(wp.y, 0.0) * 0.016) * (1.0 - exp(-d * 0.005)) * 0.32;
  f = clamp(f + low * (1.0 - f), 0.0, 1.0);
  vec3 fc = uFogColor * (1.0 + uFlash * 2.5);
  return mix(col, fc, f);
}
`;
