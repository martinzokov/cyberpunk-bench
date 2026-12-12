import * as T from 'three'
import { vehicles, reflectCars } from './vehicles'
import { pedestrians, vapor } from './people'
import { patrol } from './patrol'
import { resize, draw, clock, updates } from './engine'
import { street, weather } from './street'
import { city } from './city'
import { controls } from './controls'

const ready = new Promise((resolve) => {
  T.DefaultLoadingManager.onLoad = resolve
})
const face = new FontFace('District Signs', 'url(' + import.meta.env.BASE_URL + 'fonts/signs.woff2)', {
  weight: '900',
})
async function start() {
  try {
    document.fonts.add(await face.load())
  } catch {
    /* system CJK fallback */
  }
  street()
  city()
  weather()
  vehicles()
  pedestrians()
  vapor()
  patrol()
  resize()
  await ready
  reflectCars()
  const view = controls()
  let last = performance.now()
  function animate(now) {
    const delta = Math.max(0, Math.min((now - last) * 0.001, 0.06))
    last = now
    if (!view.paused) clock.value += delta
    if (view.move(delta) || !view.paused) {
      for (const update of updates) update(clock.value)
      draw()
    }
    requestAnimationFrame(animate)
  }
  animate(last)
  document.querySelector('#loading').style.opacity = 0
}
start()
