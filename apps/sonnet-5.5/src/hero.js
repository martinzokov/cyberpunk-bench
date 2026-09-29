import * as THREE from 'three';
import { HERO_Z, PALETTE, shared } from './config.js';
import { createBeam } from './effects.js';

// A ring of dashed light: segments race around it.
function haloMaterial(color, dashes) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uColor: { value: color },
      uDashes: { value: dashes },
      uDir: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uDashes;
      uniform float uDir;
      varying vec2 vUv;
      void main() {
        float a = fract(vUv.x * uDashes - uTime * 0.35 * uDir);
        float dash = smoothstep(0.0, 0.08, a) * (1.0 - smoothstep(0.55, 0.65, a));
        float glow = 0.35 + 0.65 * dash;
        gl_FragColor = vec4(uColor * glow * 3.2, 1.0);
      }
    `,
  });
}

function wordmarkTexture(vertical) {
  const c = document.createElement('canvas');
  c.width = vertical ? 256 : 2048;
  c.height = vertical ? 2048 : 256;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const font = '"Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Arial Black", sans-serif';
  const draw = (fn, color, w) => {
    g.shadowColor = '#ff1f3d';
    g.shadowBlur = w * 2.6;
    g.strokeStyle = color;
    g.lineWidth = w;
    fn();
    fn();
    g.shadowBlur = 0;
    g.strokeStyle = '#ffd6da';
    g.lineWidth = Math.max(2, w * 0.3);
    fn();
  };
  if (vertical) {
    const chars = [...'ハルシオン・ヴォス'];
    g.font = `900 150px ${font}`;
    const cell = 200;
    const y0 = 1024 - ((chars.length - 1) * cell) / 2;
    chars.forEach((ch, i) => draw(() => g.strokeText(ch, 128, y0 + i * cell), '#ff2a4d', 10));
  } else {
    g.font = `900 170px ${font}`;
    draw(() => g.strokeText('HALCYON-VOSS', 1024, 132), '#ff2a4d', 12);
    g.fillStyle = 'rgba(255,42,77,0.2)';
    g.fillText('HALCYON-VOSS', 1024, 132);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function createArcologyDetails() {
  const group = new THREE.Group();
  const cz = HERO_Z;

  // Halo rings circling the crown
  const haloA = new THREE.Mesh(new THREE.TorusGeometry(62, 1.6, 10, 220), haloMaterial(PALETTE.red.clone(), 40));
  haloA.rotation.x = Math.PI / 2;
  haloA.position.set(0, 352, cz);
  const haloB = new THREE.Mesh(new THREE.TorusGeometry(44, 1.1, 10, 180), haloMaterial(PALETTE.orange.clone(), 28));
  haloB.material.uniforms.uDir.value = -1;
  haloB.rotation.x = Math.PI / 2;
  haloB.position.set(0, 410, cz);
  const haloC = new THREE.Mesh(new THREE.TorusGeometry(86, 0.9, 8, 260), haloMaterial(PALETTE.magenta.clone(), 60));
  haloC.rotation.set(Math.PI / 2 + 0.08, 0, 0.05);
  haloC.position.set(0, 296, cz);
  group.add(haloA, haloB, haloC);

  // The beam that punches through the cloud deck
  const beam = createBeam({
    length: 1500,
    r0: 3.2,
    r1: 7,
    color: new THREE.Color(1, 0.12, 0.2),
    intensity: 1.15,
    power: 0.7,
  });
  beam.mesh.position.set(0, 478, cz);
  group.add(beam.mesh);

  // Vertical katakana strip on the shaft, wide wordmark on the podium
  const vert = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 120),
    new THREE.MeshBasicMaterial({
      map: wordmarkTexture(true),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  vert.material.color.setScalar(2.2);
  vert.position.set(0, 118, cz + 50.3);
  group.add(vert);

  const wide = new THREE.Mesh(
    new THREE.PlaneGeometry(128, 16),
    new THREE.MeshBasicMaterial({
      map: wordmarkTexture(false),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  wide.material.color.setScalar(2.2);
  wide.position.set(0, 22, cz + 66.4);
  group.add(wide);

  return {
    group,
    update(t) {
      haloA.rotation.z = t * 0.05;
      haloB.rotation.z = -t * 0.08;
      haloC.rotation.z = t * 0.03;
    },
  };
}
