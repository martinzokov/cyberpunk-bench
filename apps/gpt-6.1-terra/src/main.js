import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const canvas=document.querySelector('#scene');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.15;
const scene=new THREE.Scene();
scene.background=new THREE.Color('#080c17');
scene.fog=new THREE.FogExp2('#101523',0.011);
const camera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,0.1,300);
camera.position.set(29,24,49);
const controls=new OrbitControls(camera,canvas);
controls.target.set(0,13,-5);controls.enableDamping=true;controls.dampingFactor=.055;controls.enablePan=false;controls.minDistance=25;controls.maxDistance=90;controls.minPolarAngle=.75;controls.maxPolarAngle=1.48;controls.autoRotate=true;controls.autoRotateSpeed=.12;
scene.add(new THREE.HemisphereLight(0x7eb6ce,0x100919,1.05));
const ambient=new THREE.DirectionalLight(0x6b88af,1.1);ambient.position.set(-20,35,20);scene.add(ambient);
const pink=new THREE.PointLight(0xff245d,240,65);pink.position.set(9,13,8);scene.add(pink);
const cyan=new THREE.PointLight(0x18d8f5,260,65);cyan.position.set(-14,12,-8);scene.add(cyan);
const mat=(color,emissive=0x000000,intensity=0)=>new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity:intensity,roughness:.68,metalness:.25});
const dark=mat(0x151b28), darker=mat(0x0a101b), steel=mat(0x263443), red=mat(0x9a153b,0xff1f54,2), blue=mat(0x176777,0x23d9ec,1.8), gold=mat(0x946e43,0xffb35c,1.3);
const box=(w,h,d,material,x,y,z,parent=scene)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);parent.add(m);return m};
const line=(points,color,opacity=1)=>{const geo=new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p)));const m=new THREE.Line(geo,new THREE.LineBasicMaterial({color,transparent:opacity<1,opacity}));scene.add(m);return m};
// The wet avenue gives the city its central vanishing point.
box(100,.3,150,darker,0,-.25,-20);
box(15,.08,130,mat(0x101c26),0,-.04,-25);
for(let z=-80;z<42;z+=5){box(.09,.025,2.3,gold,0,.02,z);}
for(const x of [-8,8]){box(.12,.06,130,blue,x,.02,-25);box(2,.25,130,steel,x+(x<0?-1:1),.05,-25);}
for(let i=0;i<65;i++){const z=-75+Math.random()*115;const x=(Math.random()-.5)*14;box(.04+Math.random()*.15,.016,.5+Math.random()*3,Math.random()>.5?red:blue,x,.03,z);}
let seed=48392;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const windowInstances=[[],[],[],[]];
const windowMats=[mat(0x324653,0x83c5d8,.45),mat(0x55394a,0xff6a83,.45),mat(0x514838,0xffc981,.35),mat(0x111a24)];
function tower(x,z,w,d,h,variant=0){
 const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
 box(w,h,d,variant===1?steel:dark,0,h/2,0,g);
 box(w+.3,.35,d+.3,darker,0,h+.1,0,g);
 box(w*.72,1.2,d*.72,darker,0,h+.75,0,g);
 if(h>19){box(.14,3,.14,steel,w*.2,h+2,0,g);box(.38,.38,.38,red,w*.2,h+3.4,0,g)}
 // Glowing windows on all visible façades, with recessed horizontal bands.
 const cols=Math.max(2,Math.floor(w/1.1)), rows=Math.floor(h/1.55);
 for(let row=1;row<rows;row++){
  const y=row*1.55;
  if(row%5===0)box(w+.06,.12,d+.06,darker,0,y,0,g);
  for(let col=0;col<cols;col++){
   if(rnd()<.23)continue;
   const xx=-w/2+(col+.5)*w/cols;
   windowInstances[Math.floor(rnd()*windowMats.length)].push([x+xx,y,z+d/2+.025,.48,.68,.035]);
  }
  const sideCols=Math.max(2,Math.floor(d/1.15));
  for(let col=0;col<sideCols;col++){
   if(rnd()<.28)continue;const zz=-d/2+(col+.5)*d/sideCols;
   windowInstances[Math.floor(rnd()*windowMats.length)].push([x+w/2+.025,y,z+zz,.035,.68,.48]);
  }
 }
 if(variant===1){for(let y=3;y<h;y+=5)box(w+.08,.08,.08,blue,0,y,d/2+.06,g)}
 return g;
}
// Receding blocks make a dense corporate skyline.
for(let side of [-1,1])for(let z=28;z>-75;z-=11){for(let row=0;row<3;row++){
 const x=side*(14+row*10+rnd()*3), zz=z+(rnd()-.5)*3, w=6+rnd()*3,d=7+rnd()*3;
 let h=12+rnd()*30+(z<0?8:0);if(row===2)h+=rnd()*12;
 tower(x,zz,w,d,h,rnd()>.8?1:0);
}}
// Monumental corporate tower on the horizon.
const corp=tower(3,-43,13,11,58,1);box(9,5,8,darker,0,60,0,corp);box(6,3,5,steel,0,64,0,corp);box(.3,8,.3,blue,0,69,0,corp);
function sign(text,sub,accent='#ff365c',background='#111625'){
 const c=document.createElement('canvas');c.width=1024;c.height=512;const ctx=c.getContext('2d');
 ctx.fillStyle=background;ctx.fillRect(0,0,1024,512);ctx.strokeStyle=accent;ctx.lineWidth=12;ctx.strokeRect(12,12,1000,488);
 ctx.fillStyle=accent;ctx.fillRect(35,36,140,8);ctx.font='bold 30px monospace';ctx.fillText('NIGHT CITY  /  2077',38,90);
 ctx.shadowColor=accent;ctx.shadowBlur=24;ctx.fillStyle=accent;ctx.font='bold 145px sans-serif';ctx.fillText(text,44,265);ctx.shadowBlur=0;
 ctx.fillStyle='#defcff';ctx.font='36px monospace';ctx.fillText(sub,50,340);ctx.fillStyle=accent;ctx.fillRect(50,390,520,5);ctx.font='25px monospace';ctx.fillText('YOUR FUTURE IS OUR BUSINESS',50,450);
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide});
}
function billboard(x,y,z,w,h,text,sub,color,rot=0){const group=new THREE.Group();group.position.set(x,y,z);group.rotation.y=rot;scene.add(group);box(w+.5,h+.5,.35,darker,0,0,0,group);box(w,h,.05,sign(text,sub,color),0,0,.2,group);box(.1,h+.4,.1,color==='#ff365c'?red:blue,-w/2-.15,0,.3,group);}
billboard(11,19,-10,11,5.5,'ARASAKA','BEYOND HUMAN','#ff365c',-.12);
billboard(-12,24,-23,9,4.5,'K I R O','LIVE FOREVER','#32e8f4',.2);
billboard(20,32,-38,8,4,'SYNTH','A NEW YOU','#ff365c',-.1);
for(let i=0;i<windowInstances.length;i++){const entries=windowInstances[i], mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),windowMats[i],entries.length), transform=new THREE.Object3D();entries.forEach((e,index)=>{transform.position.set(e[0],e[1],e[2]);transform.scale.set(e[3],e[4],e[5]);transform.updateMatrix();mesh.setMatrixAt(index,transform.matrix)});scene.add(mesh)}
// Street-level neon storefronts and a suspended gate.
for(let side of [-1,1])for(let z=17;z>-43;z-=13){const x=side*10;box(2.2,4,8,darker,x,2,z);box(2.3,.12,8,side===1?red:blue,x,4,z);box(.12,2.3,4,side===1?red:blue,x-side*1.18,2.1,z);}
for(let x of [-8.5,8.5])box(.4,11,.4,steel,x,5.5,-4);box(17.5,.45,.7,steel,0,11,-4);box(16,.12,.1,red,0,10.72,-3.6);
// Fine cables suspended above the avenue.
for(let z of [-15,-32,-50])line([[-12,18,z],[-6,16.5,z],[0,16,z],[6,16.5,z],[12,18,z]],0x455766,.6);
// A low hovering vehicle with its light reflected on the road.
const car=new THREE.Group();car.position.set(2.5,2,8);scene.add(car);box(2.7,.65,5,steel,0,0,0,car);box(2,.55,2.5,darker,0,.55,-.3,car);box(2.4,.12,.1,red,0,.05,2.55,car);box(2.2,.08,.1,blue,0,.05,-2.55,car);box(2.3,.05,3,blue,0,-.45,0,car);
// Rain streaks: an atmospheric particle field.
const rainCount=1600,positions=new Float32Array(rainCount*6);for(let i=0;i<rainCount;i++){let x=(rnd()-.5)*110,y=rnd()*70,z=(rnd()-.5)*130;positions.set([x,y,z,x-.08,y-.8,z],i*6)}
const rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute('position',new THREE.BufferAttribute(positions,3));const rain=new THREE.LineSegments(rainGeo,new THREE.LineBasicMaterial({color:0x8ab9d0,transparent:true,opacity:.22}));scene.add(rain);
// A soft moon behind the skyline.
const moon=new THREE.Mesh(new THREE.CircleGeometry(8,48),new THREE.MeshBasicMaterial({color:0x394c5e,transparent:true,opacity:.45,depthWrite:false}));moon.position.set(-24,44,-88);scene.add(moon);
let last=performance.now();function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;controls.update();car.position.y=2+Math.sin(now*.0018)*.2;const arr=rainGeo.attributes.position.array;for(let i=0;i<arr.length;i+=6){arr[i+1]-=dt*19;arr[i+4]-=dt*19;if(arr[i+1]<0){arr[i+1]+=70;arr[i+4]+=70}}rainGeo.attributes.position.needsUpdate=true;renderer.render(scene,camera)}requestAnimationFrame(animate);
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))});
setTimeout(()=>document.querySelector('#loading').classList.add('done'),900);
const clock=document.querySelector('#clock');function updateClock(){const d=new Date();clock.textContent=d.toLocaleTimeString('en-GB',{hour12:false})}updateClock();setInterval(updateClock,1000);
