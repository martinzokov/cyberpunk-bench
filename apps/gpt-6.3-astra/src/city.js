import * as T from 'three'
import { box, plane, pole, V, sphere, pick, rand, scene, flush, updates } from './engine'
import { sign, label, facade, print, art, stores, red, cyan, gold, pink, white } from './graphics'

const metal = 0x192637,
  black = 0x101423,
  steel = 0x394355,
  half = Math.PI / 2
const walls = [facade(0), facade(1), facade(2)]
const shopMats = [
  print(stores, 1.1, false, '#fff4ee', [0.498, 0.501]),
  print(stores, 1.18, false, '#b5f3ff', [0.498, 0.001]),
]
export function tower(x, z, w, d, h, style = 0, accent = null) {
  const s = Math.sign(x),
    front = z + d / 2,
    edge = x - (s * w) / 2
  box(x, h / 2, z, w, h, d, black)
  plane(x, h / 2, front + 0.012, w - 0.25, h, 0, walls[style])
  plane(edge - s * 0.012, h / 2, z, d - 0.25, h, -s * half, walls[style])
  for (let i = 0; i < 3; i++) {
    const b = i / 2 - 0.5
    box(x + w * b, h / 2, front + 0.09, 0.3, h, 0.28, metal)
    box(edge - s * 0.09, h / 2, z + d * b, 0.25, h, 0.34, metal)
  }
  for (let y = h; y > 4; y -= rand(9, 18)) {
    box(x, y, z, w + 0.48, 0.62, d + 0.45, metal)
    box(x, y - 0.45, z, w + 0.22, 0.27, d + 0.23, black)
    if (accent && rand() < 0.6) box(x, y + 0.05, z, w + 0.52, 0.092, d + 0.47, accent, 1.22)
  }
  for (let i = 0; i < 4; i++) {
    const px = x + rand(-0.38, 0.38) * w,
      pz = z + rand(-0.38, 0.38) * d,
      a = rand(1.6, 11)
    box(px, h + 0.85, pz, w * 0.2, 1.7, d * 0.2, metal)
    box(px, h + a / 2, pz, 0.14, a, 0.14, steel)
    if (a > 6) sphere(px, h + a, pz, 0.15, 0.15, 0.15, red, 4.8)
  }
  if (accent) {
    box(edge, h * 0.7, front, 0.74, h * 0.6, 0.78, black)
    box(edge, h * 0.72, front + 0.42, 0.155, h * 0.5, 0.07, accent, 1.86)
  }
}
function skyline() {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 38; i++) {
      const x = s * rand(9, 112),
        z = rand(-245, -138)
      tower(x, z, rand(9, 26), rand(7, 18), rand(48, 155), pick([0, 2]), pick([red, cyan, null, null]))
    }
    for (let i = 0; i < 13; i++) {
      tower(
        s * rand(35, 63),
        -i * 10 - 12,
        rand(12, 22),
        rand(8, 14),
        rand(26, 91),
        pick([0, 2]),
        pick([red, cyan, null]),
      )
    }
    for (let i = 0; i < 6; i++) {
      tower(
        s * rand(18, 24),
        -36 - i * 17,
        rand(10, 16),
        14,
        rand(15, 52),
        pick([1, 0, 2]),
        pick([red, cyan, null]),
      )
    }
  }
  tower(21, -69, 13, 14, 64, 2, cyan)
  tower(-25, -82, 14, 15, 73, 0, red)
  tower(12, -122, 11, 18, 56, 0, null)
  // The headquarters. A stepped silhouette crowned with antenna clusters.
  const x = -1.2,
    z = -107
  tower(x, z, 19, 17, 70, 2)
  for (const s of [-1, 1]) {
    tower(x + s * 10, z + 2, 4, 15, 54, 2)
    box(x + s * 7, 33, z + 9, 1.5, 66, 1.4, metal)
    box(x + s * 6.6, 43, z + 9.8, 0.21, 45, 0.12, red, 2.7)
    for (let j = 0; j < 10; j++) box(x + s * 10, 52 - j * 3, z + 9.7, 4, 0.11, 0.25, white, 1.48)
    for (let j = 0; j < 4; j++) {
      const y = rand(72, 83)
      box(x + s * (4 + j), y / 2, z, 0.16, y, 0.16, steel)
      sphere(x + s * (4 + j), y, z, 0.21, 0.2, 0.21, red, 5)
    }
  }
  box(x, 48, z + 9, 10.8, 37, 1.9, black)
  for (let i = -2; i <= 2; i++)
    box(x + i * 1.8, 34, z + 10, 0.17, 31, 0.13, i === 0 ? red : steel, i === 0 ? 2.4 : 0.52)
  for (let j = 0; j < 11; j++) {
    box(x, 68 + j * 0.54, z + 2, 18 - 0.88 * j, 0.32, 12 - 0.37 * j, metal)
    if (j % 4 === 0) box(x, 68 + j * 0.54, z + 8, 17 - 0.88 * j, 0.074, 0.26, cyan, 1.8)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const y = 72 + Math.cos(i) * 6
      box(x + side * (2 + i * 0.67), y - 3, z + 2, 0.1, 9, 0.1, steel)
      if (i % 3 === 0) sphere(x + side * (2 + i * 0.67), y + 1.5, z + 2, 0.17, 0.17, 0.17, red, 4.4)
    }
    box(x + side * 8, 37, z + 9.7, 1.03, 51, 0.65, black)
    for (let i = 0; i < 20; i++) box(x + side * 8, 61 - i * 2.36, z + 10.1, 0.54, 1.91, 0.06, steel)
  }
  sign(x, 57.5, z + 11.1, 13.8, 14, 0, 'AXIOM', '#ff1c20', 'plain', 2.35)
}
function store(s, z, type) {
  const a = -s * half
  plane(8.17 * s, 1.65, z, 7.86, 3, a, shopMats[type])
  box(8.32 * s, 1.6, z, 0.25, 3.2, 8, black)
  for (const dz of [-3.9, 3.9]) {
    box(s * 7.95, 1.6, z + dz, 0.45, 3.2, 0.28, metal)
    box(s * 7.69, 1.6, z + dz, 0.08, 2.9, 0.1, steel)
  }
  const neon = type ? cyan : red
  box(7.66 * s, 3.24, z, 1.57, 0.24, 7.95, black)
  box(6.86 * s, 3.23, z, 0.07, 0.1, 7.88, neon, 1.84)
  box(7.58 * s, 3.8, z, 1, 1, 8, metal)
  const words = type
    ? pick(['義体改造   /   CYBERNETICS', '電 脳 医 療   +   CLINIC', 'NEURO LINK'])
    : pick(['一番  ラーメン', '夜 市   •   居 酒 屋', '中 華 そ ば'])
  sign(7 * s, 3.8, z, 7.64, 0.89, a, words, type ? cyan : pick([gold, red]), 'plain', 1.39)
  if (!type) {
    for (let i = -3; i <= 3; i++) {
      pole(V(s * 7.08, 3.18, z + i), V(s * 7.08, 2.75, z + i), 0.03, black)
      sphere(7.08 * s, 2.73, z + i, 0.19, 0.315, 0.19, '#ff3510', 1.66)
      for (let j = -1; j <= 1; j += 2) box(7.08 * s, 2.73 + j * 0.286, z + i, 0.23, 0.073, 0.23, black)
    }
    box(7.72 * s, 0.96, z, 0.62, 0.09, 5, 0x683834)
    for (let i = -2; i <= 2; i++) {
      pole(V(7.27 * s, 0, z + i), V(7.27 * s, 0.62, z + i), 0.067, black)
      pole(V(7.27 * s, 0.58, z + i), V(7.27 * s, 0.69, z + i), 0.22, 0x981c22)
    }
  } else {
    for (const i of [-1, 1]) box(8.08 * s, 1.67, z + i * 1.2, 0.08, 2.82, 0.042, cyan, 1.7)
  }
}
function buildings() {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = 1.5 - i * 8
      const near = i < 4,
        offset = near ? 8.5 : 9.3
      tower((offset + 5) * s, z, 10, 7.92, near ? rand(13, 32) : rand(10, 17), 1)
      store(s, z, (i + (s > 0 ? 1 : 0)) % 2)
      for (let k = 0; k < 4; k++) {
        const setback = s === 1 && i === 1 ? 2.6 : 0
        const y = 5 + k * 3.08
        box(s * (8.08 + setback), y, z, 0.96, 0.22, 8, black)
        box(s * (7.52 + setback), y, z, 0.16, 0.09, 8, steel)
        for (let j = 0; j < 3; j++) {
          const dz = z + rand(-3.5, 3.5)
          box(s * (7.92 + setback), y + 0.38, dz, 0.61, 0.62, 1.04, metal)
          for (let l = 0; l < 5; l++) box(s * (7.6 + setback), y + 0.18 + l * 0.095, dz, 0.03, 0.047, 0.91, black)
        }
      }
      for (let j = 0; j < 3; j++) {
        const dz = z + 3.92 - j * 0.22
        pole(
          V(s * (s === 1 && i === 1 ? 9.99 : 7.9), 0, dz),
          V(s * (s === 1 && i === 1 ? 9.99 : 7.9), 18, dz),
          0.092,
          steel,
        )
        for (let k = 0; k < 10; k++)
          box(s * (s === 1 && i === 1 ? 9.99 : 7.9), k * 1.84, dz, 0.25, 0.1, 0.25, metal)
      }
    }
    for (let i = 0; i < 42; i++) {
      const z = 6 - i * 1.55
      box(s * 5, 0.068, z, 0.22, 0.136, 1.52, steel)
      if (i % 4 === 0) box(s * 4.88, 0.079, z, 0.03, 0.052, 0.41, gold, 1.2)
    }
  }
}
function ads() {
  const a = -0.56
  box(6.31, 8.86, -8.52, 5.63, 8.43, 0.56, black, 0, a)
  plane(6.12, 8.86, -8.26, 5.45, 8.22, a, print(art, 1.13, true))
  for (const dy of [-4.18, 4.18]) box(6.11, 8.86 + dy, -8.24, 5.68, 0.06, 0.12, red, 1.62, a)
  for (const dy of [-4.36, 4.36]) box(6.28, 8.86 + dy, -8.5, 5.92, 0.25, 0.86, metal, 0, a)
  function blade(x, y, z, w, h, text, c, style = 'tube', gain) {
    const s = Math.sign(x)
    for (const i of [-1, 1]) {
      box((x + s * 8.6) / 2, y + h * 0.38 * i, z - 0.3, 8.6 - Math.abs(x), 0.13, 0.15, steel)
      box(x, y + h * 0.38 * i, z - 0.365, w + 0.24, 0.13, 0.4, black)
    }
    sign(x, y, z, w, h, -s * 0.18, text, c, style, gain)
  }
  blade(-6.4, 6.68, -4.45, 1.47, 6.3, '電脳都市', pink, 'tube', 1.95)
  blade(-6.21, 9.73, -10.7, 1.86, 8.6, '新世界', cyan, 'plain', 1.83)
  blade(-5.85, 4.59, -9.12, 1.08, 2.76, '酒場', gold, 'panel', 1.28)
  blade(-6.44, 6.26, -15.9, 1.32, 5.8, 'ホテル', red)
  blade(-5.44, 3.57, -15.5, 1.02, 1.48, '24', cyan, 'panel')
  blade(-5.76, 9.8, -19.5, 1.12, 6.13, 'KARMA', white, 'plain')
  blade(-6.36, 5.66, -23.3, 1.43, 4.17, '電影館', cyan, 'panel', 1.17)
  blade(6.48, 5.73, -1.61, 1.05, 4.44, 'サイバー', cyan, 'tube', 1.8)
  blade(6.35, 6.47, -14.82, 1.19, 5.86, '不夜城', red, 'panel', 1.13)
  blade(5.84, 6.13, -18.1, 1.08, 4.48, '両替', white, 'plain')
  blade(6.58, 10.7, -23.5, 1.64, 6.53, '天国', pink)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      blade(
        s * rand(5.75, 6.8),
        rand(4, 9),
        -26 - i * 4,
        rand(1, 1.7),
        rand(3, 6),
        pick(['薬局', '銀行', '極楽', 'カラオケ', '電気', '九龍']),
        pick([red, cyan, white, gold, pink]),
        pick(['tube', 'panel']),
      )
    }
  }
}
function bridge() {
  const z = -32
  box(0, 7.38, z, 30, 1.23, 4.4, black)
  box(0, 8.05, z, 31, 0.15, 4.6, steel)
  box(0, 6.74, z, 30, 0.15, 4.6, metal)
  for (let i = -12; i <= 12; i++) {
    box(i, 7.45, z + 2.21, 0.06, 1.17, 0.2, steel)
    box(i, 8.52, z + 2, 0.06, 0.87, 0.06, metal)
    if (i % 3 === 0) box(i, 6.61, z + 2, 0.93, 0.077, 0.29, cyan, 2.8)
  }
  for (let i = 0; i < 3; i++) box(0, 8.36 + i * 0.19, z + 2, 26, 0.055, 0.055, steel)
  for (const s of [-1, 1]) {
    box(s * 6.1, 3.62, z, 1, 7, 2.6, metal)
    box(s * 5.56, 3.6, z, 0.09, 6.56, 0.12, cyan, 1.93)
  }
  const ticker = sign(
    0,
    7.45,
    z + 2.48,
    10.8,
    0.94,
    0,
    '◈   AXIOM    /    YOUR SAFETY IS OUR BUSINESS',
    white,
    'plain',
    1.04,
  )
  const notices = [
    ticker.material,
    label('CURFEW IN EFFECT    /    DISTRICT 09', red, 10.8 / 0.94, 'plain', 1.95),
    label('REPORT UNLICENSED AUGMENTS', gold, 10.8 / 0.94, 'plain', 1.51),
  ]
  updates.push((t) => (ticker.material = notices[Math.floor(t / 6) % notices.length]))
  // An elevated passenger car travels across the avenue.
  flush()
  const rail = new T.Group()
  scene.add(rail)
  for (let j = 0; j < 3; j++) {
    const x = j * 11
    box(x, 9.33, z, 10.8, 2.48, 2.66, steel)
    box(x, 9.53, z + 1.34, 10.8, 1.16, 0.08, black)
    for (let i = -4; i <= 4; i++)
      box(x + i * 1.13, 9.51, z + 1.39, 0.93, 0.75, 0.03, pick([cyan, white]), rand(0.6, 1.32))
    box(x, 8.62, z + 1.38, 10.7, 0.083, 0.06, red, 2.23)
    box(x, 10.67, z, 9, 0.21, 2, black)
  }
  flush(rail)
  updates.push((t) => (rail.position.x = 34 - ((t * 6.2 + 2) % 131)))
}
function cables() {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = (s === 1 ? -11.98 : -5.62) - i * 9.1,
        x = s * 5.19
      pole(V(x, 0, z), V(x, 11, z), 0.093, metal)
      for (const y of [2, 4.46, 6.55, 7.42, 8.87, 10.52]) {
        pole(V(x, y - 0.09, z), V(x, y + 0.09, z), 0.125, steel)
        if (y > 6) box(x, y, z, 1.55, 0.09, 0.14, metal)
      }
      if (i < 5) {
        box(x, 2.38, z, 0.39, 0.71, 0.27, metal)
        box(x, 2.52, z + 0.14, 0.24, 0.04, 0.03, red, 1.95)
        pole(V(x, 4.42, z), V(s * 3.86, 5.04, z), 0.053, steel)
        box(s * 3.61, 5.04, z, 0.94, 0.13, 0.48, black)
        box(s * 3.61, 4.954, z, 0.81, 0.06, 0.38, white, 2.6)
      }
      if (i === 6) continue
      for (let j = 0; j < 6; j++) {
        const sag = rand(0.44, 1.42),
          y = pick([7.42, 8.87, 10.52]),
          xx = x + rand(-0.73, 0.73)
        const path = (t) => V(xx, y - sag * 4 * t * (1 - t), z - 9.1 * t)
        wire(path, rand(0.012, 0.042))
      }
      if (s > 0 && i > 0) {
        for (let j = 0; j < 4; j++) {
          const sag = rand(0.74, 1.81),
            y = rand(7, 10),
            endZ = z + rand(-5, 5)
          wire((t) => V(x - 2 * t * x, y - sag * 4 * t * (1 - t), z + (endZ - z) * t), rand(0.015, 0.044))
        }
      }
    }
    for (let i = 0; i < 19; i++) {
      const z = 2 - i * 2.84
      pole(V(s * 5.27, 0, z), V(s * 5.27, 0.8, z), 0.077, black)
      pole(V(s * 5.27, 0.58, z), V(s * 5.27, 0.68, z), 0.081, s > 0 ? cyan : red, 1.52)
      pole(V(s * 5.27, 0, z), V(s * 5.27, 0.15, z), 0.15, metal)
    }
  }
  // Traffic signal
  box(-3.63, 5.89, -14.66, 3.58, 0.1, 0.11, steel)
  box(-2.77, 5.58, -14.66, 1.67, 0.57, 0.36, black)
  for (let i = -1; i <= 1; i++) {
    sphere(-2.77 + i * 0.51, 5.59, -14.46, 0.18, 0.18, 0.07, i === 1 ? red : metal, i === 1 ? 3 : 0)
    box(-2.77 + i * 0.51, 5.83, -14.31, 0.45, 0.044, 0.35, metal)
  }
}
function wire(path, width) {
  for (let i = 0; i < 12; i++) pole(path(i / 12), path((i + 1) / 12), width, black)
}
export function city() {
  skyline()
  buildings()
  ads()
  cables()
  bridge()
}
