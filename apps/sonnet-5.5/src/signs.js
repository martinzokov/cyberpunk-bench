import * as THREE from 'three';
import { mulberry32, pick, range } from './util.js';

const NEON = ['#19f0ff', '#ff2ec8', '#ff8a1f', '#9b5cff', '#ff2a4d', '#b6ff3b', '#ff6fa8', '#ffd27a'];
const WHITE = new THREE.Color('#ffffff');

const BLADE_TEXTS = [
  'サイバー', 'ラーメン', '電脳街', 'NEURO', 'OMNI', '夜の蝶', 'ヴォイド', 'HEXA',
  '人工', '薬局', 'BAR', 'DRAGON', '闇市場', 'SYNTH', 'バイオ', '24H',
];
const WIDE_TEXTS = [
  'HALCYON-VOSS', 'BIOGENIX', 'ZENITH ARMS', 'NOODLE DREAM', 'MEGACORP',
  'ニューロリンク', 'KIRIN DYNAMICS', 'SYNTHLIFE™', 'OMNICORE', 'ウォーターセキュリティ',
];
const FONT = '"Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Meiryo", "Arial Black", sans-serif';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function core(color) {
  return new THREE.Color(color).lerp(WHITE, 0.62).getStyle();
}

// A neon-tube glyph: wide coloured glow, thin white-hot centre.
function tube(g, draw, color, width) {
  g.lineJoin = 'round';
  g.shadowColor = color;
  g.shadowBlur = width * 2.4;
  g.strokeStyle = color;
  g.lineWidth = width;
  for (let i = 0; i < 2; i++) {
    draw(true);
  }
  g.shadowBlur = 0;
  g.strokeStyle = core(color);
  g.lineWidth = Math.max(2, width * 0.32);
  draw(true);
}

function bladeTexture(text, color, accent) {
  const w = 256;
  const h = 1024;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const chars = [...text];
  const pad = 70;
  const cell = Math.min(190, (h - pad * 2) / chars.length);
  const fontSize = cell * 0.82;
  g.font = `800 ${fontSize}px ${FONT}`;
  const y0 = h / 2 - ((chars.length - 1) * cell) / 2;

  // frame
  tube(g, () => {
    g.beginPath();
    g.roundRect(26, 26, w - 52, h - 52, 22);
    g.stroke();
  }, accent, 9);

  chars.forEach((ch, i) => {
    tube(g, () => g.strokeText(ch, w / 2, y0 + i * cell), color, 8);
    g.fillStyle = `${color}33`;
    g.fillText(ch, w / 2, y0 + i * cell);
  });
  return toTexture(c);
}

function wideTexture(text, color, accent) {
  const w = 1024;
  const h = 256;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 150;
  g.font = `800 ${size}px ${FONT}`;
  const maxW = w - 130;
  const measured = g.measureText(text).width;
  if (measured > maxW) {
    size *= maxW / measured;
    g.font = `800 ${size}px ${FONT}`;
  }
  tube(g, () => {
    g.beginPath();
    g.roundRect(20, 20, w - 40, h - 40, 30);
    g.stroke();
  }, accent, 9);
  tube(g, () => g.strokeText(text, w / 2, h / 2 + 6), color, 9);
  g.fillStyle = `${color}30`;
  g.fillText(text, w / 2, h / 2 + 6);
  return toTexture(c);
}

/* -------------------------------------------------------------------------- */
/*  Animated ad screens                                                        */
/* -------------------------------------------------------------------------- */

const SCREEN_W = 512;
const SCREEN_H = 288;

function drawScanlines(g) {
  g.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < SCREEN_H; y += 3) {
    g.fillRect(0, y, SCREEN_W, 1);
  }
}

function drawAd(g, t, palette) {
  const [a, b] = palette;
  const grad = g.createLinearGradient(0, 0, SCREEN_W, SCREEN_H);
  grad.addColorStop(0, a);
  grad.addColorStop(1, b);
  g.fillStyle = '#06020c';
  g.fillRect(0, 0, SCREEN_W, SCREEN_H);
  g.globalAlpha = 0.85;
  g.fillStyle = grad;
  // sweeping bars
  for (let i = 0; i < 9; i++) {
    const x = ((i * 90 + t * 60) % (SCREEN_W + 120)) - 60;
    g.fillRect(x, 0, 34, SCREEN_H);
  }
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(6,2,12,0.72)';
  g.fillRect(28, 88, SCREEN_W - 56, 112);
  const glitch = Math.sin(t * 13) > 0.94 ? (Math.random() - 0.5) * 18 : 0;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 64px ${FONT}`;
  g.fillStyle = a;
  g.fillText('SYNTHLIFE™', SCREEN_W / 2 + glitch - 3, 122);
  g.fillStyle = '#fff';
  g.fillText('SYNTHLIFE™', SCREEN_W / 2 + glitch, 120);
  g.font = `700 24px ${FONT}`;
  g.fillStyle = b;
  g.fillText('BE MORE. FEEL LESS.', SCREEN_W / 2, 176);
  drawScanlines(g);
}

function drawData(g, t) {
  g.fillStyle = '#020a10';
  g.fillRect(0, 0, SCREEN_W, SCREEN_H);
  g.font = '700 16px ui-monospace, Menlo, monospace';
  g.textAlign = 'left';
  for (let row = 0; row < 15; row++) {
    const y = 14 + row * 19;
    const seed = Math.floor(t * 2 + row * 3.7);
    const val = ((seed * 9301 + 49297) % 233280) / 233280;
    g.fillStyle = row % 5 === 0 ? '#ff2ec8' : '#19f0ff';
    g.fillText(`SEC-${String(12 + (row % 7)).padStart(2, '0')}  ${(val * 999).toFixed(2).padStart(7, ' ')}  ${'█'.repeat(1 + Math.floor(val * 22))}`, 16, y);
  }
  g.fillStyle = 'rgba(255,42,77,0.9)';
  g.fillRect(0, (t * 70) % SCREEN_H, SCREEN_W, 2);
  drawScanlines(g);
}

function drawWarning(g, t) {
  g.fillStyle = '#12020a';
  g.fillRect(0, 0, SCREEN_W, SCREEN_H);
  g.save();
  g.translate(SCREEN_W / 2, SCREEN_H / 2);
  const on = Math.sin(t * 5) > -0.4;
  g.strokeStyle = on ? '#ff2a4d' : '#661020';
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(0, -92);
  g.lineTo(96, 76);
  g.lineTo(-96, 76);
  g.closePath();
  g.stroke();
  g.fillStyle = g.strokeStyle;
  g.font = `900 92px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('!', 0, 24);
  g.restore();
  g.font = `800 26px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = '#ffb3c0';
  g.fillText('CURFEW ACTIVE — REMAIN INDOORS', SCREEN_W / 2, SCREEN_H - 26);
  drawScanlines(g);
}

class Screen {
  constructor(draw, palette) {
    this.canvas = makeCanvas(SCREEN_W, SCREEN_H);
    this.g = this.canvas.getContext('2d');
    this.draw = draw;
    this.palette = palette;
    this.texture = toTexture(this.canvas);
    this.acc = 0;
    this.render(0);
  }

  render(t) {
    this.draw(this.g, t, this.palette);
    this.texture.needsUpdate = true;
  }

  update(t, dt) {
    this.acc += dt;
    if (this.acc > 0.1) {
      this.acc = 0;
      this.render(t);
    }
  }
}

export function createScreens() {
  return [
    new Screen(drawAd, ['#ff2ec8', '#19f0ff']),
    new Screen(drawData),
    new Screen(drawAd, ['#ff8a1f', '#9b5cff']),
    new Screen(drawWarning),
  ];
}

/* -------------------------------------------------------------------------- */
/*  Placement                                                                  */
/* -------------------------------------------------------------------------- */

export function createSigns(anchors, screens) {
  const rng = mulberry32(4242);
  const group = new THREE.Group();
  const flickers = [];

  const plane = new THREE.PlaneGeometry(1, 1);
  const backing = [];
  const buckets = new Map();

  const bladeTex = BLADE_TEXTS.map((t, i) => bladeTexture(t, NEON[i % NEON.length], NEON[(i + 3) % NEON.length]));
  const wideTex = WIDE_TEXTS.map((t, i) => wideTexture(t, NEON[(i + 1) % NEON.length], NEON[(i + 4) % NEON.length]));

  const bucket = (tex) => {
    if (!buckets.has(tex)) {
      buckets.set(tex, []);
    }
    return buckets.get(tex);
  };

  for (const a of anchors.blade) {
    const count = rng() < 0.75 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const w = range(rng, 3.4, 4.6);
      const h = range(rng, 15, 32);
      const room = a.hMax - 9 - h - 3;
      if (room < 0) {
        continue;
      }
      const y = 9 + h / 2 + rng() * room;
      const z = a.z0 + 2 + rng() * Math.max(0.1, a.z1 - a.z0 - 4);
      const x = a.faceX - a.s * (w / 2 + 0.15);
      bucket(pick(rng, bladeTex)).push({ x, y, z, w, h });
      backing.push({ x, y, z: z - 0.06, w: w + 0.4, h: h + 0.4 });
    }
  }

  const usedScreens = new Set();
  const screenPlacements = [];
  anchors.front
    .filter((a) => a.hMax > 40)
    .forEach((a, i) => {
      // every 3rd face carries a large animated screen, the rest wide neon signs
      const w = Math.min(a.w - 3, 34);
      if (w < 12) {
        return;
      }
      const cx = a.x0 + a.w / 2;
      if (i % 3 === 0 && usedScreens.size < screens.length) {
        const sh = w * (9 / 16);
        if (a.hMax < sh + 22) {
          return;
        }
        const y = 16 + sh / 2 + rng() * (a.hMax - sh - 22);
        screenPlacements.push({ x: cx, y, z: a.zFace + 0.2, w, h: sh, idx: usedScreens.size });
        usedScreens.add(usedScreens.size);
        backing.push({ x: cx, y, z: a.zFace + 0.1, w: w + 1, h: sh + 1 });
      } else {
        const h = w / 4;
        if (a.hMax < h + 20) {
          return;
        }
        const y = 12 + h / 2 + rng() * (a.hMax - h - 18);
        bucket(pick(rng, wideTex)).push({ x: cx, y, z: a.zFace + 0.2, w, h });
        backing.push({ x: cx, y, z: a.zFace + 0.1, w: w + 0.8, h: h + 0.8 });
      }
    });

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const place = (mesh, list) => {
    list.forEach((it, i) => {
      p.set(it.x, it.y, it.z);
      s.set(it.w, it.h, 1);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
  };

  for (const [tex, list] of buckets) {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    mat.color.setScalar(2.1);
    const mesh = new THREE.InstancedMesh(plane, mat, list.length);
    place(mesh, list);
    mesh.renderOrder = 3;
    group.add(mesh);
    if (rng() < 0.4) {
      flickers.push({ mat, base: 2.1, phase: rng() * 100, rate: range(rng, 2, 9), broken: rng() < 0.4 });
    }
  }

  const backMat = new THREE.MeshBasicMaterial({ color: 0x050308, transparent: true, opacity: 0.9, depthWrite: false });
  const back = new THREE.InstancedMesh(plane, backMat, backing.length);
  place(back, backing);
  back.renderOrder = 2;
  group.add(back);

  const screenMeshes = screenPlacements.map((sp) => {
    const mat = new THREE.MeshBasicMaterial({ map: screens[sp.idx].texture, toneMapped: false });
    mat.color.setScalar(1.7);
    const mesh = new THREE.Mesh(plane, mat);
    mesh.position.set(sp.x, sp.y, sp.z);
    mesh.scale.set(sp.w, sp.h, 1);
    group.add(mesh);
    return mesh;
  });

  return {
    group,
    screenMeshes,
    update(t) {
      for (const f of flickers) {
        // a few dying tubes stutter; the rest breathe gently
        const n = Math.sin(t * f.rate + f.phase) * Math.sin(t * f.rate * 2.7 + f.phase * 1.3);
        const stutter = f.broken ? (n > 0.55 ? 0.15 : 1) : 0.9 + 0.1 * n;
        f.mat.color.setScalar(f.base * stutter);
      }
    },
  };
}

export { NEON };
