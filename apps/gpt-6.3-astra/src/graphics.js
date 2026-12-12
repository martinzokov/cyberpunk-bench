import * as T from 'three'
import { shader, plane, box, rand, pick, color } from './engine'

export const cyan = '#38eeff',
  red = '#ff1439',
  pink = '#ff1372',
  gold = '#ff8e26',
  white = '#cefaff'
const loader = new T.TextureLoader()
const image = (path) => {
  const map = loader.load(import.meta.env.BASE_URL + 'art/' + path)
  map.anisotropy = 4
  return map
}
export const art = image('mirai.jpg'),
  stores = image('shops.jpg')
export function canvas(w, h, paint) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'), w, h)
  const texture = new T.CanvasTexture(c)
  texture.anisotropy = 4
  return texture
}
export function print(map, k = 1, led = false, tint = '#ffffff', crop = [1, 0]) {
  return shader(
    /*glsl*/ `
    uniform sampler2D picture;
    uniform vec3 gain; uniform vec2 crop;
    uniform bool led;
    void main(){
      vec2 uv=vec2(vUv.x,vUv.y*crop.x+crop.y);
      float flicker=1.;
      if(led){
        float sync=fract(time*.19-uv.y);
        flicker=.94+.14*sin(uv.y*1890.)+.19*exp(-sync*46.);
        if(fract(time*.265)<.018 && abs(sync-.72)<.035) uv.x+=.026;
      }
      vec3 col=texture2D(picture,uv).rgb*gain*flicker;
      gl_FragColor=vec4(haze(col,p),1.);
    }`,
    { crop: { value: crop }, picture: { value: map }, gain: { value: color(tint, k) }, led: { value: led } },
  )
}
const signs = new Map()
export function label(text, tint, ratio, style = 'tube', gain = 1.55) {
  const key = [text, tint, ratio.toFixed(2), style, gain].join('/')
  if (signs.has(key)) return signs.get(key)
  const w = Math.round(1024 * Math.min(1, ratio)),
    h = Math.round(1024 * Math.min(1, 1 / ratio))
  const tex = canvas(w, h, (ctx) => {
    const pos = style === 'panel',
      line = style === 'tube',
      vertical = h > w * 1.35
    const size = Math.min(w, h)
    ctx.fillStyle = pos ? tint : '#04080f'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = tint
    ctx.shadowColor = tint
    ctx.shadowBlur = pos || !line ? 0 : size * 0.046
    ctx.lineWidth = size * 0.014
    if (line) {
      ctx.beginPath()
      ctx.roundRect(size * 0.055, size * 0.055, w - size * 0.11, h - size * 0.11, size * 0.08)
      ctx.stroke()
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = pos ? '#0c1018' : tint
    const font =
      ' Arial, "District Signs", "Hiragino Kaku Gothic ProN","Yu Gothic","Noto Sans CJK JP",Arial,sans-serif'
    if (text === 'AXIOM') {
      ctx.fillStyle = tint
      ctx.beginPath()
      for (const [x, y] of [
        [0.5, 0.06],
        [0.89, 0.71],
        [0.72, 0.71],
        [0.5, 0.34],
        [0.28, 0.71],
        [0.11, 0.71],
      ])
        ctx.lineTo(x * w, y * h)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(0.5 * w, 0.49 * h)
      ctx.lineTo(0.63 * w, 0.71 * h)
      ctx.lineTo(0.37 * w, 0.71 * h)
      ctx.fill()
      ctx.font = '900 ' + w * 0.138 + 'px Arial'
      ctx.fillText('A X I O M', w / 2, h * 0.87, w * 0.85)
    } else if (vertical) {
      const step = (h * 0.88) / text.length
      const fs = Math.min(w * 0.79, step * 0.93)
      ctx.font = '900 ' + fs + 'px' + font
      for (let i = 0; i < text.length; i++) {
        const x = w * 0.5,
          y = h * 0.06 + step * (i + 0.56)
        ctx.fillText(text[i], x, y)
        if (!pos && line) {
          ctx.shadowBlur = 0
          ctx.strokeStyle = '#ffffffb0'
          ctx.lineWidth = fs * 0.009
          ctx.strokeText(text[i], x, y)
          ctx.shadowBlur = size * 0.054
        }
      }
    } else {
      ctx.font = '900 ' + h * 0.69 + 'px' + font
      ctx.fillText(text, w / 2, h * 0.55, w * 0.9)
    }
    if (!pos) {
      ctx.fillStyle = '#0003'
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1)
    }
  })
  const material = print(tex, gain)
  signs.set(key, material)
  return material
}
export function sign(x, y, z, w, h, angle, text, tint, style, gain) {
  const m = label(text, tint, w / h, style, gain)
  box(x, y, z, w + 0.11, h + 0.11, 0.19, 0x1c2535, 0, angle)
  const offset = text === 'AXIOM' ? 0.29 : 0.124
  return plane(x + Math.sin(angle) * offset, y, z + Math.cos(angle) * offset, w, h, angle, m)
}

// Tiled curtain walls with mechanical floors, blinds and independently lit rooms.
export function facade(theme) {
  const atlas = canvas(1024, 2048, (c, w, h) => {
    c.fillStyle = '#070e17'
    c.fillRect(0, 0, w, h)
    const cols = theme === 1 ? 8 : 12,
      rows = 16,
      dx = w / cols,
      dy = h / rows
    for (let j = 0; j < rows; j++) {
      const lit = rand(0.14, 0.73)
      for (let i = 0; i < cols; i++) {
        const x = i * dx,
          y = j * dy
        c.fillStyle = pick(['#0a101b', '#0a151e', '#0b1a24', '#0e1823'])
        c.fillRect(x + 2, y + 2, dx - 4, dy - 4)
        const height = theme === 1 ? 68 : rand(39, 62)
        const brightness = rand() > 0.94 ? 1.25 : rand(0.34, 0.86)
        let tint = pick(['#8ad6ec', '#85a3be', '#b0faff', '#55b8d4', '#5592bf'])
        if ((theme === 1 && rand() < 0.4) || rand() < 0.08) tint = pick(['#f8ac79', '#ffd294', '#ff7755'])
        if (rand() > lit || (theme === 2 && i % 5 === 0)) tint = '#163146'
        const gradient = c.createLinearGradient(x, y + 13, x, y + height + 15)
        gradient.addColorStop(0, tint)
        gradient.addColorStop(1, '#0f1b2a')
        c.globalAlpha = brightness
        c.fillStyle = gradient
        c.fillRect(x + 6, y + 13, dx - 12, height)
        if (rand() < 0.65) {
          c.fillStyle = tint
          c.fillRect(x + 10, y + 16, dx - 21, 3)
          c.fillStyle = '#0008'
          for (let k = 0; k < rand(0, 10); k++) c.fillRect(x + 6, y + 13 + k * 5, dx - 12, 2)
        }
        c.fillStyle = '#050b14'
        c.fillRect(x + dx * 0.48, y + 11, 4, height + 5)
        for (let k = 0; k < 4; k++) c.fillRect(x + rand(6, dx - 22), y + height - rand(0, 13), rand(2, 16), 23)
        c.globalAlpha = 1
        c.fillStyle = '#030b11'
        c.fillRect(x, y + height + 13, dx, 8)
        c.fillStyle = '#24313f'
        c.fillRect(x, y + height + 20, dx, 2)
        if (theme === 1 && rand() > 0.42) {
          c.fillStyle = '#192330'
          c.fillRect(x + 22, y + 91, 47, 27)
          c.fillStyle = '#0b1017'
          for (let l = 0; l < 6; l++) c.fillRect(x + 26, y + 94 + 4 * l, 39, 2)
        }
      }
    }
    for (let i = 0; i < 15000; i++) {
      c.fillStyle = pick(['#0002', '#477f900c'])
      c.fillRect(rand(0, w), rand(0, h), rand(0.3, 5), rand(2, 50))
    }
  })
  atlas.wrapS = atlas.wrapT = T.RepeatWrapping
  return shader(
    /*glsl*/ `
    uniform sampler2D pic;
    uniform vec2 span;
    void main(){
      vec2 uv=vec2(p.x*n.z-p.z*n.x,p.y)/span;
      vec3 wall=texture2D(pic,uv).rgb;
      wall*=.62+.38*smoothstep(2.,15.,p.y);
      gl_FragColor=vec4(haze(wall,p),1.);
    }`,
    { pic: { value: atlas }, span: { value: new T.Vector2(theme === 1 ? 19 : 24, theme === 2 ? 64 : 47) } },
  )
}
