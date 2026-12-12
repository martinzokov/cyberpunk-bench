import * as T from 'three'
import { scene, V, box, pole, sphere, flush, plane, shader, updates } from './engine'
import { red, white, cyan } from './graphics'
import { noise } from './street'

const black = 0x111723,
  graphite = 0x334155,
  silver = 0x637681

export function patrol() {
  const scout = new T.Group(),
    body = new T.Group()
  scene.add(scout)
  scout.add(body)
  box(0, 0, 0, 0.76, 0.248, 0.57, black)
  box(0, 0.124, 0, 0.64, 0.112, 0.51, graphite)
  box(0, 0.19, 0, 0.47, 0.047, 0.38, silver)
  box(0, 0.05, 0.293, 0.478, 0.047, 0.032, red, 2.35)
  for (const s of [-1, 1]) {
    box(0.417 * s, 0.002, 0, 0.227, 0.192, 0.232, silver)
    box(0.435 * s, 0.084, 0, 0.056, 0.066, 0.248, black)
    pole(V(0.66 * s, -0.012, 0), V(0.66 * s, 0.12, 0), 0.263, black)
    pole(V(0.66 * s, 0.047, 0), V(0.66 * s, 0.071, 0), 0.267, red, 2.35)
    pole(V(0.66 * s, 0.12, 0), V(0.66 * s, 0.14, 0), 0.235, graphite)
    box(0.33 * s, -0.052, 0.303, 0.077, 0.036, 0.032, white, 1.8)
    pole(V(0.235 * s, 0.164, -0.04), V(0.335 * s, 0.413, -0.127), 0.009, graphite)
    sphere(0.335 * s, 0.413, -0.127, 0.017, 0.017, 0.017, red, 5)
    box(s * 0.34, -0.18, -0.04, 0.056, 0.215, 0.27, graphite, 0, 0, s * 0.26)
  }
  sphere(0, -0.148, 0.113, 0.201, 0.142, 0.176, black)
  sphere(0, -0.208, 0.221, 0.108, 0.062, 0.072, cyan, 3.3)
  flush(body)
  const beam = plane(
    0,
    -0.224,
    0.221,
    1,
    1,
    0,
    shader(
      /*glsl*/ `
    uniform sampler2D grit;
    void main() {
      float depth=1.-vUv.y;
      float cone=abs(vUv.x-.5)/(.038+.462*depth);
      float light=1.-smoothstep(.46,1.,cone);
      float mist=texture2D(grit,p.xy*.007+time*.001).x;
      float power=light*(.09+.91*exp(-depth*6.))*(1.-smoothstep(.79,1.,depth));
      gl_FragColor=vec4(.5,.84,1.,power*(.84+.36*mist));
    }`,
      { grit: noise },
      { transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide },
    ),
    scout,
  )
  beam.geometry = beam.geometry.clone().translate(0, -0.5, 0)
  updates.push((t) => {
    scout.position.set(
      1.94 * Math.cos(t * 0.289),
      5.76 + 0.23 * Math.sin(0.92 * t),
      -9.8 + Math.sin(t * 0.314) * 2,
    )
    body.rotation.set(0.043 * Math.sin(t), 0.26 * Math.sin(t * 0.694), 0.066 * Math.sin(t * 1.13))
    beam.rotation.z = -0.36 * Math.cos(0.29 * t) + 0.26 * Math.sin(t * 1.05)
    beam.scale.set(1.92, scout.position.y / Math.cos(beam.rotation.z), 1)
  })
  for (let i = 0; i < 5; i++) {
    const flyer = new T.Group()
    scene.add(flyer)
    box(0, 0.2, 0, 4.36, 0.78, 1.82, black)
    box(-0.34, 0.75, 0, 2.24, 0.51, 1.42, graphite)
    for (const side of [-1, 1]) {
      box(0, 0.12, 0.923 * side, 3.9, 0.062, 0.088, i % 2 ? cyan : red, 2.42)
      box(-0.33, 0.78, 0.72 * side, 2.03, 0.32, 0.055, black)
      for (let j = -1; j < 2; j++) box(-0.33 + j * 0.64, 0.74, 0.76 * side, 0.55, 0.18, 0.045, cyan, 0.72)
      box(0, -0.13, 0.946 * side, 4.08, 0.09, 0.12, graphite)
      box(-1.46, 0.54, 0.62 * side, 0.91, 0.08, 0.11, silver, 0, 0, -0.41)
    }
    for (const s of [-1, 1]) {
      box(s * 1.53, -0.29, 0.11, 0.78, 0.37, 2, graphite)
      box(s * 1.53, -0.48, 0.11, 0.64, 0.063, 1.88, cyan, 2.32)
    }
    box(-2.19, 0.25, 0, 0.1, 0.23, 1.85, white, 3.8)
    box(2.19, 0.25, 0, 0.1, 0.23, 1.85, red, 3.8)
    box(1.84, 0.8, 0, 0.32, 1.09, 0.18, graphite, 0, 0, -0.37)
    box(2.03, 1.34, 0, 0.23, 0.08, 0.21, red, 2.87)
    flush(flyer)
    const side = i % 2 === 1 ? -1 : 1
    flyer.rotation.y = side === 1 ? 0 : Math.PI
    updates.push((t) =>
      flyer.position.set(
        side * (24 - ((t * (4 + i) + i * 14) % 92)),
        15.3 + 3.7 * i + 0.18 * Math.cos(t),
        -49 - i * 6,
      ),
    )
  }
}
