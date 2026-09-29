import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Colour grade in linear HDR, before tone mapping: cool shadows, chromatic
// fringing toward the edges, vignette, film grain and a whisper of scanline.
const GradeShader = {
  name: 'CyberGrade',
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uFlash: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uRes;
    uniform float uFlash;
    varying vec2 vUv;

    float hash(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);
      vec2 ca = c * (0.0018 + r2 * 0.02);
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + ca).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - ca).b;

      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // split-tone: teal-violet shadows, warm highlights
      col = mix(col, col * vec3(0.82, 0.92, 1.22), (1.0 - smoothstep(0.0, 0.5, l)) * 0.55);
      col = mix(col, col * vec3(1.06, 0.98, 0.94), smoothstep(0.8, 3.0, l) * 0.5);

      col *= 1.0 - smoothstep(0.12, 0.62, r2) * 0.6;

      float g = hash(vUv * uRes + fract(uTime) * 91.7) - 0.5;
      col += g * 0.018;
      col *= 0.985 + 0.015 * sin(vUv.y * uRes.y * 1.5);
      col += vec3(0.5, 0.6, 1.0) * uFlash * 0.03;

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

// Half-float targets overflow to Inf/NaN on some GPUs, and bloom then smears a
// single bad pixel across the whole frame. Scrub and cap the HDR signal first.
const SanitizeShader = {
  name: 'CyberSanitize',
  uniforms: { tDiffuse: { value: null } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      bvec3 bad = bvec3(isnan(c.r) || isinf(c.r), isnan(c.g) || isinf(c.g), isnan(c.b) || isinf(c.b));
      c = mix(min(max(c, 0.0), 48.0), vec3(0.0), vec3(bad));
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

export function createPost(renderer, scene, camera, size, pixelRatio) {
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(size.x, size.y);

  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new ShaderPass(SanitizeShader));

  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.42, 0.5, 1.15);
  composer.addPass(bloom);

  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  return {
    composer,
    bloom,
    grade,
    setSize(w, h, pr) {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      grade.uniforms.uRes.value.set(w * pr, h * pr);
    },
    dispose() {
      composer.dispose();
      target.dispose();
    },
  };
}
