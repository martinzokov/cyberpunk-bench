import * as T from 'three'

// Palette values are display-referred, with extra headroom for luminous surfaces.
T.ColorManagement.enabled = false
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(64, 1, 0.42, 455)
export const renderer = new T.WebGLRenderer({
  canvas: document.querySelector('canvas'),
  powerPreference: 'high-performance',
})
const hdr = renderer.extensions.has('EXT_color_buffer_float')
const target = (extra = {}) =>
  new T.WebGLRenderTarget(1, 1, { type: hdr ? T.HalfFloatType : T.UnsignedByteType, ...extra })
const main = target({ samples: 2 })
export const mirror = target({ generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter })
export const clock = { value: 0 },
  mirrorMatrix = { value: new T.Matrix4() }
export const V = (x, y, z) => new T.Vector3(x, y, z)
let seed = 38241
export function rand(a = 0, b = 1) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return a + ((b - a) * seed) / 4294967296
}
export const pick = (list) => list[Math.floor(rand(0, list.length))]
export const color = (c, k = 1) => new T.Color(c).multiplyScalar(k)
export const updates = []
export const fog = /*glsl*/ `
vec3 haze(vec3 rgb,vec3 pos) {
  vec3 d=pos-cameraPosition;
  float dist=length(d);
  float altitude=max(0.,d.y/dist);
  vec3 sky=mix(vec3(.108,.464,.58),vec3(.034,.08,.143),smoothstep(.36,.99,altitude));
  sky+=vec3(.071,.052,.104)*exp(-abs(altitude)*8.);
  float density=.006+.0035*smoothstep(117.,185.,dist)+.009*exp(-max(pos.y,0.)*.16);
  float extinction=exp(-max(dist-6.,0.)*density*(1.+1.8*smoothstep(124.,152.,dist)));
  vec3 distant=mix(sky, vec3(.095,.22,.31),exp(-dist*.018));
  return mix(distant,rgb,extinction);
}`
export const vertex = /*glsl*/ `
varying vec2 vUv;
varying vec3 p,n;
void main(){
  vUv=uv;
  vec4 world=modelMatrix*vec4(position,1.);
  p=world.xyz;
  n=mat3(modelMatrix)*normal;
  gl_Position=projectionMatrix*viewMatrix*world;
}`
export function shader(fragment, uniforms = {}, config = {}) {
  return new T.ShaderMaterial({
    uniforms: { time: clock, ...uniforms },
    vertexShader: vertex,
    fragmentShader: `varying vec2 vUv; varying vec3 p,n; uniform float time; ${fog}\n${fragment}`,
    ...config,
  })
}
// Single instanced draw per primitive type. Positive power identifies emissive surfaces.
const solid = new T.ShaderMaterial({
  uniforms: { time: clock },
  vertexShader: /*glsl*/ `
    varying vec3 p,n,paint;
    varying float power;
    attribute vec4 finish;
    void main(){
      mat4 m=modelMatrix*instanceMatrix;
      vec4 v=m*vec4(position,1.);
      p=v.xyz;
      mat3 basis=mat3(m);
      n=normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
      paint=finish.rgb;
      power=finish.a;
      gl_Position=projectionMatrix*viewMatrix*v;
    }`,
  fragmentShader: /*glsl*/ `
    uniform float time;
    varying vec3 p,n,paint;
    varying float power;
    ${fog}
    vec3 lamp(vec3 x,vec3 tint,vec3 N,vec3 R) {
      vec3 l=x-p;
      float d=dot(l,l);
      l=normalize(l);
      return tint*(max(0.,dot(l,N))*.36+pow(max(dot(l,R),0.),14.)*1.8)/(1.+d*.10);
    }
    void main(){
      vec3 c=paint;
      if(power>0.) {
        c*=power;
        if(power>4.5) c*=.15+.85*smoothstep(.35,.65,sin(time*3.+floor(p.x)));
      } else {
        vec3 N=normalize(n), I=normalize(p-cameraPosition),R=reflect(I,N);
        float sky=max(0.,R.y);
        float rim=pow(1.-abs(dot(I,N)),3.);
        c*=.49+.32*N.y+.09*N.x+.09*N.z;
        c+=vec3(.08,.17,.23)*(rim*.45+sky*sky)*min(1.,length(paint)*2.);
        vec3 glow=lamp(vec3(-6.,5.,-4.),vec3(1.,.013,.16),N,R)
                +lamp(vec3(6.,3.,-4.),vec3(.03,.8,1.),N,R)
                +lamp(vec3(-6.,8.,-13.),vec3(.02,.7,1.),N,R)
                +lamp(vec3(7.,7.,-14.),vec3(1.,.02,.08),N,R)
                +lamp(vec3(0.,6.,-25.),vec3(.13,.62,.9),N,R);
        glow+=lamp(vec3(-2.65,.82,-1.55),vec3(1.,.015,.045),N,R)*.58;
        glow+=lamp(vec3(2.,1.,-9.),vec3(.05,.72,1.),N,R)*.76;
        c+=glow*min(1.,length(paint)*1.45);
        float close=1.-smoothstep(2.,12.,length(p.xz-vec2(2.,-2.)));
        c+=rim*close*(vec3(.02,.29,.4)+vec3(.54,.015,.02)*max(0.,N.x));
        c*=.84+.16*smoothstep(.0,.7,p.y);
      }
      gl_FragColor=vec4(haze(c,p),1.);
    }`,
})
export const cube = new T.BoxGeometry(),
  rod = new T.CylinderGeometry(1, 1, 1, 10)
export const orb = new T.SphereGeometry(1, 14, 10)
const batches = new Map(),
  dummy = new T.Object3D()
export function shape(geo, x, y, z, w, h, d, c, k = 0, ry = 0, rx = 0, rz = 0) {
  if (!batches.has(geo)) batches.set(geo, [])
  dummy.position.set(x, y, z)
  dummy.scale.set(w, h, d)
  if (ry.isQuaternion) dummy.quaternion.copy(ry)
  else dummy.rotation.set(rx, ry, rz, 'YXZ')
  dummy.updateMatrix()
  const col = color(c)
  batches.get(geo).push([dummy.matrix.clone(), col.r, col.g, col.b, k])
}
export const box = (...args) => shape(cube, ...args)
export const sphere = (...args) => shape(orb, ...args)
export function pole(a, b, r, c, k = 0, geo = rod) {
  const m = a.clone().lerp(b, 0.5),
    dir = b.clone().sub(a)
  shape(
    geo,
    m.x,
    m.y,
    m.z,
    r,
    dir.length(),
    r,
    c,
    k,
    new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize()),
  )
}
export function flush(parent = scene) {
  for (const [geo, list] of batches) {
    const g = geo.clone(),
      m = new T.InstancedMesh(g, solid, list.length)
    const props = new Float32Array(4 * list.length)
    list.forEach(([matrix, r, g, b, k], i) => {
      m.setMatrixAt(i, matrix)
      props.set([r, g, b, k], 4 * i)
    })
    g.setAttribute('finish', new T.InstancedBufferAttribute(props, 4))
    parent.add(m)
  }
  batches.clear()
}
const planeGeo = new T.PlaneGeometry()
export function plane(x, y, z, w, h, angle, mat, parent = scene) {
  const mesh = new T.Mesh(planeGeo, mat)
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, 1)
  mesh.rotation.y = angle
  parent.add(mesh)
  return mesh
}

// Dual-filter bloom. Each level widens the halo without a large blur kernel.
const levels = Array.from({ length: 6 }, () => target({ depthBuffer: false }))
const quadCamera = new T.Camera()
function pass(fragment, uniforms) {
  const mesh = new T.Mesh(
    planeGeo,
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy*2.,0.,1.);}',
      fragmentShader: 'varying vec2 v;' + fragment,
      uniforms,
    }),
  )
  mesh.frustumCulled = false
  return (dest) => {
    renderer.setRenderTarget(dest)
    renderer.render(mesh, quadCamera)
  }
}
const source = { value: null },
  first = { value: false }
const blur = pass(
  /*glsl*/ `
uniform sampler2D src;
uniform bool first;
void main(){
 vec2 d=1./vec2(textureSize(src,0));
 vec3 c=texture2D(src,v).rgb*4.;
 c+=texture2D(src,v+d).rgb+texture2D(src,v-d).rgb;
 d.x=-d.x;
 c+=texture2D(src,v+d).rgb+texture2D(src,v-d).rgb;
 c*=.125;
 if(first)c*=smoothstep(.32,1.,max(c.r,max(c.g,c.b)));
 gl_FragColor=vec4(c,1.);
}`,
  { src: source, first },
)
const composite = pass(
  /*glsl*/ `
uniform sampler2D frame,lights[6];
uniform float time;
void main(){
  vec3 c=texture2D(frame,v).rgb;
  vec2 shift=(v-.5)*dot(v-.5,v-.5)*.003;
  c.r=texture2D(frame,v+shift).r;
  c.b=texture2D(frame,v-shift).b;
  vec3 halo=texture2D(lights[0],v).rgb*.09+texture2D(lights[1],v).rgb*.14
           +texture2D(lights[2],v).rgb*.24+texture2D(lights[3],v).rgb*.34
           +texture2D(lights[4],v).rgb*.45+texture2D(lights[5],v).rgb*.42;
  c+=halo*.86;
  c*=vec3(1.04,.968,1.015);
  vec2 q=v-.5;
  c*=1.045-1.12*dot(q,q);
  c=max(vec3(0.),c-.027);
  vec3 shoulder=max(vec3(0.),c-.70);
  c=min(c,vec3(.70))+.30*(1.-exp(-3.33*shoulder));
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))+fract(time*.71)));
  gl_FragColor=vec4(c+(noise-.5)*.028,1.);
}`,
  { frame: { value: main.texture }, lights: { value: levels.map((l) => l.texture) }, time: clock },
)
export function resize() {
  const w = innerWidth,
    h = innerHeight
  const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(2500000 / (w * h)))
  const W = Math.floor(w * ratio),
    H = Math.floor(h * ratio)
  renderer.setSize(W, H, false)
  main.setSize(W, H)
  mirror.setSize(Math.ceil(W * 0.65), Math.ceil(H * 0.65))
  levels.forEach((l, i) => l.setSize(Math.max(1, W >> (i + 1)), Math.max(1, H >> (i + 1))))
  camera.aspect = w / h
  camera.updateProjectionMatrix()
}
const reflected = new T.PerspectiveCamera()
export function draw() {
  reflected.copy(camera)
  reflected.position.y *= -1
  reflected.rotation.x *= -1
  reflected.updateMatrixWorld()
  mirrorMatrix.value.multiplyMatrices(reflected.projectionMatrix, reflected.matrixWorldInverse)
  reflected.layers.set(0)
  renderer.setRenderTarget(mirror)
  renderer.render(scene, reflected)
  renderer.setRenderTarget(main)
  renderer.render(scene, camera)
  levels.forEach((l, i) => {
    source.value = i === 0 ? main.texture : levels[i - 1].texture
    first.value = i === 0
    blur(l)
  })
  composite(null)
}
