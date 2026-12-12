import * as T from 'three'
import { scene, renderer, V, box, pole, flush, shader, plane } from './engine'
import { label, red, cyan, white, gold } from './graphics'

const dark = 0x10101d,
  trim = 0x344155
const environment = new T.WebGLCubeRenderTarget(256, {
  generateMipmaps: true,
  minFilter: T.LinearMipmapLinearFilter,
})
const probe = new T.CubeCamera(0.1, 230, environment)
const cars = new T.Group()
export function reflectCars() {
  cars.visible = false
  probe.position.set(-2.64, 1.16, -3.52)
  probe.update(renderer, scene)
  cars.visible = true
}
const enamel = shader(
  /*glsl*/ `
  uniform samplerCube city;
  void main(){
    vec3 view=normalize(p-cameraPosition);
    vec3 norm=normalize(n);
    vec3 r=reflect(view,norm);
    float fresnel=pow(1.-abs(dot(view,norm)),3.);
    vec3 env=textureLod(city,r,1.75).rgb;
    vec3 paint=vec3(.036,.062,.094)*(.66+norm.y*.41);
    vec3 car=paint+env*(.47+fresnel*.51)*smoothstep(-.65,.34,r.y);
    gl_FragColor=vec4(haze(car,p),1.);
  }`,
  { city: { value: environment.texture } },
  { side: T.DoubleSide },
)

// Connect trapezoidal cross-sections to get the shoulder, roof and haunches.
function shell(parent, sections) {
  const vertices = [],
    faces = []
  for (const [z, base, top, w, roof, bevel] of sections) {
    const start = vertices.length / 3
    for (const [x, y] of [
      [-w * 0.94, base],
      [-w, base + 0.096],
      [-roof - bevel, top - bevel],
      [-roof, top],
      [roof, top],
      [roof + bevel, top - bevel],
      [w, base + 0.096],
      [w * 0.94, base],
    ]) {
      vertices.push(x, y, z)
    }
    if (!start) continue
    for (let j = 0; j < 8; j++) {
      const a = start + j,
        b = start + ((j + 1) % 8)
      faces.push(a - 8, b - 8, a, b - 8, b, a)
    }
  }
  const last = vertices.length / 3 - 8
  for (let j = 1; j < 7; j++) faces.push(0, j + 1, j, last, last + j, last + j + 1)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(faces)
  const flat = geo.toNonIndexed()
  flat.computeVertexNormals()
  parent.add(new T.Mesh(flat, enamel))
}
function coupe() {
  const body = new T.Group()
  shell(body, [
    [2.38, 0.33, 0.91, 1.09, 0.98, 0.09],
    [2.12, 0.2, 1, 1.19, 1.08, 0.095],
    [1.52, 0.19, 1.035, 1.21, 1.09, 0.11],
    [0.62, 0.18, 0.91, 1.15, 1.02, 0.09],
    [-0.75, 0.18, 0.88, 1.14, 1.01, 0.09],
    [-1.67, 0.19, 0.92, 1.18, 1.05, 0.09],
    [-2.4, 0.27, 0.73, 1.11, 1.01, 0.075],
    [-2.52, 0.31, 0.58, 1.04, 0.91, 0.08],
  ])
  shell(body, [
    [1.83, 0.92, 1.01, 0.99, 0.87, 0.03],
    [0.54, 0.85, 1.47, 0.98, 0.71, 0.06],
    [-0.38, 0.84, 1.456, 0.97, 0.7, 0.052],
    [-1.43, 0.82, 0.91, 0.99, 0.86, 0.04],
  ])
  for (let j = 0; j < 9; j++) {
    box(0, 1.063 + j * 0.0495, 1.83 - j * 0.137, 1.77 - j * 0.035, 0.04, 0.132, dark, 0, 0, 0.126)
    box(0, 1.078 + j * 0.0495, 1.88 - j * 0.137, 1.77 - j * 0.035, 0.019, 0.016, trim)
  }
  for (const side of [-1, 1]) {
    for (const z of [-1.53, 1.51]) {
      const ax = (x1, x2, y, r, c, k) => pole(V(x1 * side, y, z), V(x2 * side, y, z), r, c, k)
      ax(0.826, 1.226, 0.428, 0.428, 0x080811)
      ax(1.19, 1.234, 0.428, 0.308, trim)
      ax(1.232, 1.246, 0.428, 0.273, dark)
      ax(1.24, 1.25, 0.428, 0.089, trim)
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5
        box(side * 1.254, 0.428 + 0.16 * Math.sin(a), z + 0.16 * Math.cos(a), 0.027, 0.048, 0.225, trim, 0, 0, -a)
      }
      for (let i = 0; i < 8; i++) {
        const p = (t) => V(1.214 * side, 0.428 + 0.492 * Math.sin(t), z + 0.494 * Math.cos(t))
        pole(p(i * 0.3927), p((i + 1) * 0.3927), 0.042, trim)
      }
    }
    pole(V(0.88 * side, 1.01, 1.93), V(0.713 * side, 1.479, 0.52), 0.048, trim)
    pole(V(0.71 * side, 1.46, -0.39), V(0.953 * side, 0.91, -1.36), 0.045, trim)
    box(1.13 * side, 0.31, 0.02, 0.109, 0.12, 2.1, dark)
    box(1.186 * side, 0.38, 0.02, 0.015, 0.022, 1.99, cyan, 1.1)
    box(1.16 * side, 0.74, 1.9, 0.047, 0.06, 0.4, red, 2)
    box(0.986 * side, 1.05, -0.82, 0.33, 0.044, 0.07, trim)
    box(1.19 * side, 1.095, -0.82, 0.29, 0.13, 0.27, dark)
    box(1.19 * side, 1.099, -0.673, 0.211, 0.041, 0.013, red, 1.9)
    box(0.82 * side, 0.99, 2.07, 0.068, 0.18, 0.28, dark)
    box(0.86 * side, 0.63, 2.44, 0.34, 0.042, 0.044, gold, 1.74)
    for (let i = 0; i < 2; i++) {
      const x = (0.81 - i * 0.18) * side
      pole(V(x, 0.354, 2.3), V(x, 0.354, 2.498), 0.085, trim)
      pole(V(x, 0.354, 2.494), V(x, 0.354, 2.503), 0.064, dark)
    }
  }
  box(0, 1.076, 2.21, 2.37, 0.063, 0.32, trim, 0, 0, 0.085)
  box(0, 0.729, 2.37, 2.19, 0.33, 0.095, dark)
  box(0, 0.462, 2.35, 2.19, 0.11, 0.158, trim)
  box(0, 0.84, 2.426, 2.102, 0.028, 0.035, '#ff0834', 2.82)
  box(0, 0.805, 2.44, 2.102, 0.027, 0.015, '#ff382f', 2.76)
  for (let j = -12; j <= 12; j++) {
    if (Math.abs(j) > 3) box(j * 0.083, 0.719, 2.437, 0.058, 0.095, 0.032, '#ff071a', 2.38, 0, 0, -0.28)
    if (Math.abs(j) < 8) box(j * 0.072, 0.304, 2.38, 0.023, 0.131, 0.148, dark)
  }
  box(0, 0.53, 2.451, 0.56, 0.205, 0.064, dark)
  plane(0, 0.53, 2.492, 0.52, 0.164, 0, label('夜  09-48', white, 3.1, 'panel', 0.84), body)
  plane(0, 0.708, 2.444, 0.439, 0.075, 0, label('N  O  I  R', white, 5.8, 'plain', 1), body)
  flush(body)
  body.position.set(-2.64, 0.002, -4.11)
  body.rotation.y = -0.116
  cars.add(body)
}
function traffic() {
  for (let i = 0; i < 5; i++) {
    const head = i < 3,
      group = new T.Group()
    shell(group, [
      [-2.21, 0.24, 0.86, 1, 0.87, 0.08],
      [-1.8, 0.19, 1.03, 1.13, 1, 0.103],
      [1.39, 0.19, 0.96, 1.12, 0.994, 0.108],
      [2.18, 0.31, 0.78, 1.04, 0.91, 0.06],
    ])
    shell(group, [
      [-1.8, 0.82, 0.94, 0.98, 0.85, 0.05],
      [-0.74, 0.83, 1.48, 0.96, 0.75, 0.068],
      [0.32, 0.82, 1.48, 0.98, 0.73, 0.07],
      [1.18, 0.79, 0.96, 0.97, 0.84, 0.05],
    ])
    for (let j = 0; j < 4; j++) box(0, 0.38 + j * 0.063, 2.19, 1.86, 0.032, 0.066, trim)
    box(0, 0.472, 2.24, 0.54, 0.186, 0.044, dark)
    box(0, 0.76, 2.177, 1.94, 0.34, 0.09, dark)
    for (const s of [-1, 1]) {
      box(0.706 * s, 0.78, 2.244, 0.48, 0.103, 0.085, head ? '#88eaff' : red, head ? 3.5 : 2.67)
      box(s * 0.88, 0.32, 1.41, 0.28, 0.64, 0.64, dark)
    }
    box(0, 0.863, 2.244, 1.84, 0.02, 0.045, head ? white : red, 2.12)
    flush(group)
    group.position.x = head ? 2.17 : -2.39
    if (head) {
      for (let s of [-1, 1]) {
        const halo = plane(
          0.706 * s,
          0.78,
          2.31,
          6,
          2.6,
          0,
          shader(
            /*glsl*/ `
          void main(){
            vec2 d=vUv-.5;
            float a=exp(-length(d)*11.)+.26*exp(-abs(d.y)*80.-abs(d.x)*6.);
            gl_FragColor=vec4(.36,.78,1.,a);
          }`,
            {},
            { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
          ),
          group,
        )
        halo.layers.set(1)
      }
    }
    cars.add(group)
    group.position.z = [-12.24, -27, -46, -34, -61][i]
    if (!head) group.position.x = -1.94
    group.rotation.y = i === 0 ? 0.06 : 0
  }
}
export function vehicles() {
  scene.add(cars)
  coupe()
  traffic()
}
