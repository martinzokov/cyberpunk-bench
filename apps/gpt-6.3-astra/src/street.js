import * as T from 'three'
import { scene, camera, rand, mirror, mirrorMatrix, shader, plane, clock } from './engine'

function makeNoise() {
  const size = 512
  const data = new Uint8Array(size * size * 4)
  for (let i = 0; i < data.length; i++) data[i] = rand(0, 256)
  const tex = new T.DataTexture(data, size, size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = tex.needsUpdate = true
  return tex
}
export const noise = { value: makeNoise() }
export function street() {
  camera.layers.enable(1)
  const floor = shader(
    /*glsl*/ `
  uniform sampler2D mirrorTex,grain;
  uniform mat4 reflected;
  vec4 noise4(vec2 q) {return texture2D(grain,q/512.);}
  float band(float q,float w){return 1.-smoothstep(w,w+.012,abs(q));}
  vec2 rain(vec2 q){
    vec3 s=noise4(floor(q)+.5).rgb;
    vec2 v=fract(q)-.5+(s.xy-.5)*.52;
    float r=length(v);
    float t=fract(time*1.9+s.z*13.);
    float delta=r-t*.32;
    return v/(r+.001)*exp(-abs(delta)*42.)*cos(delta*120.)*(1.-t);
  }
  void main(){
    vec2 q=p.xz;
    float x=abs(q.x);
    float dist=distance(p,cameraPosition);
    vec4 fine=noise4(q*118.);
    vec4 grit=noise4(q*39.);
    vec4 large=noise4(q*3.);
    vec4 rough=noise4(q*13.);
    float wet=smoothstep(.32,.69,noise4(q*1.2).x*.4+large.g*.22+rough.r*.18+fine.b*.2);
    float stone=grit.y*.36+fine.r*.4+rough.a*.24;
    vec2 bump=(fine.gr-.5)*.47+(grit.rg-.5)*.53+(rough.br-.5)*.32+(large.ra-.5)*.12;
    float sidewalk=step(5.,x);
    vec2 tile=abs(fract(q*vec2(1.1,.68))-.5);
    float seam=smoothstep(.474,.5,max(tile.x,tile.y))*sidewalk;
    bump*=mix(1.,.27,wet)*mix(1.,.45,sidewalk);
    bump+=rain(q*2.4)*.52+rain(q*4.8+.2)*.32;
    bump+=sidewalk*(noise4(floor(q*vec2(1.1,.68))+.5).rg-.5)*.19;
    vec4 proj=reflected*vec4(p,1.);
    vec2 uv=proj.xy/proj.w*.5+.5;
    uv+=bump*vec2(.023,.123)*min(1.,11./dist);
    float blur=(1.-wet)*2.65+.25;
    vec3 reflection=textureLod(mirrorTex,uv,blur).rgb;
    reflection+=textureLod(mirrorTex,uv+vec2(0.,.012),blur+1.).rgb*.32;
    reflection+=textureLod(mirrorTex,uv-vec2(0.,.012),blur+1.).rgb*.32;
    reflection/=1.64;
    // Broken thermoplastic paint, two crosswalks and a double amber line.
    float zebra=band(fract((q.x+.19)*1.22)-.5,.28)*band(x,4.48)*max(band(q.y-.34,1.05),band(q.y+21.,1.55));
    float white=max(zebra,band(x-4.55,.053));
    white=max(white,band(q.y+1.37,.114)*band(x,4.55));
    float amber=band(x-.105,.044)*step(q.y,-1.5)*step(1.6,abs(q.y+21.));
    float worn=smoothstep(.36,.62,stone*.65+rough.b*.25+large.x*.1);
    vec3 ground=vec3(.042,.063,.085)*(stone+.35+sidewalk*.56);
    ground+=worn*(vec3(.24,.29,.32)*white+vec3(.54,.33,.09)*amber);
    float reflectivity=.29+wet*.45+.17*smoothstep(4.,15.,dist);
    vec3 c=ground+reflection*reflectivity*(stone+.45);
    c*=1.-seam*.77;
    c*=1.-.8*smoothstep(6.,8.4,x);
    c*=1.-.88*(1.-smoothstep(.65,1.52,length((q-vec2(-2.64,-4.1))*vec2(.95,.5))));
    c*=1.-.87*(1.-smoothstep(.08,.53,length((q-vec2(3.69,-.48))*vec2(.95,1.14))));
    c+=vec3(.2,.004,.014)*exp(-length((q-vec2(-2.64,-1.7))*vec2(.95,1.8)))*(stone+.3);
    gl_FragColor=vec4(haze(c,p),1.);
  }`,
    { mirrorTex: { value: mirror.texture }, reflected: mirrorMatrix, grain: noise },
  )
  const ground = plane(0, 0, -112, 350, 320, 0, floor)
  ground.rotation.x = -Math.PI / 2
  ground.layers.set(1)
  const sky = new T.Mesh(
    new T.SphereGeometry(390, 20, 12),
    shader(
      /*glsl*/ `
    uniform sampler2D grain;
    void main(){
      vec3 d=normalize(p-cameraPosition);
      vec2 uv=d.xy*vec2(.08,.14);
      float clouds=texture2D(grain,uv).x*.04+texture2D(grain,uv*3.).x*.016;
      vec3 c=mix(vec3(.108,.464,.58),vec3(.034,.08,.143),smoothstep(.36,.99,d.y));
      gl_FragColor=vec4(c+clouds,1.);
    }`,
      { grain: noise },
      { side: T.BackSide },
    ),
  )
  scene.add(sky)
}

export function weather() {
  const count = 8500
  const g = new T.BufferGeometry(),
    points = new Float32Array(count * 6)
  for (let i = 0; i < count; i++) {
    const x = rand(-13, 13),
      y = rand(0, 21),
      z = rand(-32, 7)
    points.set([x, y, z, x, y, z], 6 * i)
  }
  g.setAttribute('position', new T.BufferAttribute(points, 3))
  const drops = new T.LineSegments(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time: clock },
      vertexShader: /*glsl*/ `
    uniform float time;
    varying float alpha;
    void main(){
      float end=mod(float(gl_VertexID),2.);
      vec3 pos=position;
      float k=fract(pos.x*81.319);
      pos.y=mod(pos.y-time*(9.+k*6.),21.)+end*(.073+k*.134);
      pos.x+=.076*pos.y;
      float dist=distance(pos,cameraPosition);
      alpha=(end*.146+.008)*(.4+k)*smoothstep(.9,4.,dist)*(1.-smoothstep(9.,32.,dist));
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,
      fragmentShader: 'varying float alpha; void main(){gl_FragColor=vec4(.65,.84,1.,alpha);}',
    }),
  )
  drops.frustumCulled = false
  drops.layers.set(1)
  scene.add(drops)
}
