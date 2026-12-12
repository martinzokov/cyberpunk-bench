import * as T from 'three'
import { updates, V, scene, box, pole, sphere, flush, shape, rand, pick, shader, plane } from './engine'
import { red, cyan } from './graphics'
import { noise } from './street'

const coat = new T.CylinderGeometry(0.68, 1, 1, 12)
const chest = new T.CylinderGeometry(1, 0.78, 1, 12)
const ink = 0x0a0f1a,
  leather = 0x192034
function umbrella(tint) {
  const vertices = [],
    faces = []
  const count = 10,
    radius = 0.88
  const point = (a, r) => V(Math.sin(a) * radius * r, 2.36 - 0.334 * r * r, Math.cos(a) * radius * r)
  for (let i = 0; i < count; i++) {
    const angle = (i * 2 * Math.PI) / count
    for (let j = 0; j < 5; j++) {
      const s = point(angle, j / 5),
        e = point(angle, (j + 1) / 5)
      pole(s, e, 0.004, 0x29313d)
      for (let k = 0; k <= 6; k++) {
        const r = j / 4
        const q = point(angle + ((Math.PI * 2) / count) * (k / 6), r)
        q.y += Math.sin((k * Math.PI) / 6) * (0.018 * r + 0.042 * r * r)
        const n = vertices.length / 3
        vertices.push(...q.toArray())
        if (j * k) faces.push(n, n - 1, n - 7, n - 7, n - 1, n - 8, n, n - 7, n - 1, n - 7, n - 8, n - 1)
      }
    }
    const tip = point(angle, 1)
    sphere(tip.x, tip.y, tip.z, 0.015, 0.022, 0.015, 0x839baf)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setIndex(faces)
  const panels = g.toNonIndexed()
  panels.computeVertexNormals()
  shape(panels, 0, 0, 0, 1, 1, 1, tint)
  pole(V(0, 2.36, 0), V(0, 2.43, 0), 0.015, ink)
}
function person(x, z, angle, scale, tint, shade = false, hero = false, walk = false) {
  const group = new T.Group()
  const fabric = hero ? 0x161e2f : tint
  for (const s of [-1, 1]) {
    const foot = V(s * 0.123, 0.128, walk ? 0 : s * (hero ? 0.114 : 0.186))
    const knee = V(s * 0.121, 0.505, walk ? -0.057 : s * 0.08 - 0.071)
    pole(foot, knee, 0.083, ink)
    pole(knee, V(s * 0.103, 0.89, 0), 0.102, leather)
    sphere(foot.x, 0.074, foot.z - 0.046, 0.097, 0.075, 0.18, ink)
    pole(foot, V(foot.x, 0.276, foot.z - 0.024), 0.091, leather)
    box(foot.x, 0.032, foot.z - 0.046, 0.181, 0.045, 0.3, ink)
    if (walk) {
      const joint = new T.Group()
      // Walkers pivot at the hip, with the moving foot lifting on its return.
      const leg = new T.Group()
      flush(leg)
      leg.position.y = -0.89
      joint.position.y = 0.89
      joint.add(leg)
      group.add(joint)
      updates.push((t) => {
        const step = t * 5.2 + x
        joint.rotation.x = s * 0.335 * Math.cos(step)
        joint.position.y = 0.89 - 0.04 * Math.cos(step) ** 2 + 0.064 * Math.max(0, -s * Math.sin(step))
      })
    }
  }
  for (const s of [-1, 1]) {
    const shoulder = V(0.195 * s, 1.405, 0)
    const elbow = V(0.251 * s, 1.128, 0.016)
    const hand = shade && s === 1 ? V(0.235, 1.29, -0.209) : V(0.236 * s, 0.87, -0.05)
    sphere(shoulder.x, shoulder.y, 0, 0.101, 0.111, 0.127, fabric)
    pole(shoulder, elbow, 0.095, fabric)
    sphere(...elbow.toArray(), 0.087, 0.099, 0.091, fabric)
    pole(elbow, hand, 0.079, fabric)
    sphere(...hand.toArray(), 0.056, 0.085, 0.068, leather)
    if (shade && s === 1) pole(V(0.235, 1.21, -0.209), V(0.235, 2.36, -0.209), 0.014, 0x5e6372)
  }
  shape(coat, 0, 0.866, 0, 0.266, 0.649, 0.174, fabric)
  shape(chest, 0, 1.262, 0, 0.259, 0.459, 0.158, fabric)
  sphere(0, 1.435, 0, 0.264, 0.1, 0.157, fabric)
  sphere(0, 1.638, -0.047, 0.132, 0.172, 0.151, ink)
  sphere(0, 1.523, 0.02, 0.198, 0.115, 0.185, leather)
  if (hero) {
    shape(chest, 0, 1.538, 0, 0.186, 0.142, 0.176, leather)
    box(0, 1.214, 0.157, 0.324, 0.464, 0.138, ink)
    box(0, 1.261, 0.236, 0.25, 0.252, 0.053, leather)
    for (let i = -1; i <= 1; i++) box(i * 0.053, 1.304, 0.269, 0.021, 0.097, 0.011, red, 1.87, 0, 0, -0.26)
    for (const s of [-1, 1]) {
      box(s * 0.107, 1.202, 0.269, 0.02, 0.057, 0.012, 0x627a87)
      box(s * 0.166, 1.223, 0.182, 0.04, 0.311, 0.069, leather)
    }
  }
  flush(group)
  if (shade) {
    const canopy = new T.Group()
    umbrella(tint)
    flush(canopy)
    canopy.position.set(0.235, 0, -0.209)
    group.add(canopy)
    if (hero)
      updates.push((t) => {
        canopy.rotation.z = 0.011 * Math.sin(t * 1.54)
        canopy.rotation.y = 0.056 * Math.sin(t * 1.1)
      })
  }
  group.position.set(x, 0.009, z)
  group.scale.setScalar(scale)
  group.rotation.y = angle
  scene.add(group)
  if (walk)
    updates.push((t) => {
      const phase = (7.5 + x + t * 0.95) % 15
      group.position.x = phase - 7.5
      group.position.y = 0.009 + 0.016 * Math.sin(t * 5.2 + x) ** 2
      group.visible = Math.abs(group.position.x) < 7.24
    })
}
export function pedestrians() {
  person(3.69, -0.48, -0.57, 1.065, 0x151729, true, true)
  person(-5.97, -4.02, 1.1, 0.96, 0x131422, false)
  person(5.95, -5.82, -0.7, 0.94, 0x342337, true)
  for (let i = 0; i < 43; i++) {
    const s = pick([-1, 1])
    person(
      s * rand(5.58, 6.67),
      -8 - i * 1.27,
      rand(-3, 3),
      rand(0.87, 1.09),
      pick([0x191922, 0x171c2c, 0x43182a, 0x152634]),
      rand() > 0.64,
    )
  }
  person(-1.9, -21.9, -1.57, 1.05, 0x32182b, true, false, true)
  person(-3.31, -20.92, -1.57, 0.94, 0x15263a, false, false, true)
}

export function vapor() {
  function mist(x, z, w, h, tint, gain) {
    const material = shader(
      /*glsl*/ `
      uniform sampler2D grain;
      uniform vec3 tint;
      uniform float gain;
      void main(){
        vec2 v=vUv;
        vec2 uv=vec2(v.x*.065,v.y*.049-time*.006)+p.z;
        float steam=texture2D(grain,uv*.26).r*.48+texture2D(grain,uv*.59+time*.002).r*.28
             +texture2D(grain,uv).g*.16+texture2D(grain,uv*2.19).b*.08;
        float shape=1.-smoothstep(.06,.5,abs(v.x-.5+sin(v.y*5.+time*.56)*.123));
        float fade=shape*smoothstep(0.,.14,v.y)*(1.-smoothstep(.08,1.,v.y));
        gl_FragColor=vec4(tint,fade*gain*smoothstep(.21,.96,steam));
      }`,
      { grain: noise, tint: { value: new T.Color(tint) }, gain: { value: gain } },
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
    )
    plane(x, h * 0.48, z, w, h, 0, material)
  }
  mist(-4.64, -7.68, 3.31, 3.6, '#ff4f8a', 0.68)
  mist(5.1, -3.11, 2.6, 3.08, cyan, 0.58)
  mist(-3.64, -16.62, 7.9, 4.6, cyan, 0.61)
  mist(4.22, -23, 6.2, 5.1, '#ff3152', 0.62)
  mist(0.28, -41, 24, 9, cyan, 0.56)
  mist(0, -54, 24, 7, '#ffeeec', 0.46)
}
