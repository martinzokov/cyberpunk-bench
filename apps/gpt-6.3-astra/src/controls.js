import { camera, clock, resize } from './engine'

const $ = (id) => document.getElementById(id)
const clamp = (n, r) => Math.min(r, Math.max(-r, n))

// A continuous stereo rain bed and a quiet, slowly detuning synth chord.
function ambience() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0.14
  master.connect(ctx.destination)
  const buffer = ctx.createBuffer(2, ctx.sampleRate * 6, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.loop = true
  const low = ctx.createBiquadFilter()
  low.frequency.value = 1820
  low.Q.value = -4
  src.connect(low).connect(master)
  src.start()
  for (const note of [55, 82.4, 110.17, 164.8, 220.6, 246.94]) {
    const oscillator = ctx.createOscillator(),
      volume = ctx.createGain()
    const lfo = ctx.createOscillator(),
      depth = ctx.createGain()
    oscillator.frequency.value = note
    volume.gain.value = depth.gain.value = 6 / note
    lfo.frequency.value = 0.024 + Math.random() * 0.063
    lfo.connect(depth).connect(volume.gain)
    oscillator.connect(volume).connect(master)
    lfo.start()
    oscillator.start()
  }
  return ctx
}
export function controls() {
  const canvas = document.querySelector('canvas')
  const motion = matchMedia('(prefers-reduced-motion: reduce)').matches
  const view = { paused: motion, move }
  let audio,
    enabled = false,
    dirty = true,
    idle
  const target = { yaw: 0, pitch: 0, x: 0, z: 0, zoom: 0 }
  const current = { ...target }
  const keys = new Set(),
    touches = new Map()
  camera.rotation.order = 'YXZ'
  function state(button, on, name) {
    button.setAttribute('aria-pressed', on)
    button.setAttribute('aria-label', name)
    button.title = name
  }
  function wake() {
    document.body.classList.remove('idle')
    clearTimeout(idle)
    idle = setTimeout(() => document.body.classList.add('idle'), 3500)
  }
  wake()
  window.addEventListener('pointermove', wake)
  window.addEventListener('pointerdown', wake)
  window.addEventListener('resize', () => {
    resize()
    dirty = true
  })
  function reset() {
    for (const key in target) target[key] = 0
    $('reset').hidden = true
    dirty = true
  }
  function sync() {
    state($('play'), view.paused, view.paused ? 'Resume (Space)' : 'Pause (Space)')
    state($('sound'), enabled, enabled ? 'Mute sound (M)' : 'Enable sound (M)')
    if (audio) enabled && !view.paused ? audio.resume() : audio.suspend()
    dirty = true
  }
  sync()
  $('sound').onclick = () => {
    audio ??= ambience()
    enabled = !enabled
    sync()
  }
  $('play').onclick = () => {
    view.paused = !view.paused
    sync()
  }
  $('reset').onclick = reset
  if (!document.fullscreenEnabled) $('full').hidden = true
  $('full').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
  document.addEventListener('fullscreenchange', () =>
    state(
      $('full'),
      !!document.fullscreenElement,
      document.fullscreenElement ? 'Exit fullscreen (F)' : 'Fullscreen (F)',
    ),
  )
  canvas.ondblclick = reset
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, e)
  }
  canvas.onlostpointercapture = (e) => touches.delete(e.pointerId)
  canvas.onpointermove = (e) => {
    const prev = touches.get(e.pointerId)
    if (!prev) return
    touches.set(e.pointerId, e)
    if (touches.size === 1) {
      target.yaw = clamp(target.yaw + (1.47 * (e.clientX - prev.clientX)) / innerHeight, 0.83)
      target.pitch = Math.max(
        -0.43,
        Math.min(0.96, target.pitch + (1.3 * (e.clientY - prev.clientY)) / innerHeight),
      )
    } else {
      const other = [...touches.values()].find((p) => p.pointerId !== e.pointerId)
      const gap = (p) => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY)
      target.zoom = clamp(target.zoom + (gap(e) - gap(prev)) * 0.09, 23)
    }
    $('reset').hidden = false
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    target.zoom = clamp(target.zoom - e.deltaY * 0.025, 23)
    $('reset').hidden = false
  }
  window.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    wake()
    const action = { Space: 'play', KeyM: 'sound', KeyF: 'full', KeyR: 'reset' }[e.code]
    if (e.code === 'Space' && e.target.tagName === 'BUTTON') return
    if (action && !e.repeat) {
      e.preventDefault()
      $(action).click()
    } else if (
      ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)
    ) {
      keys.add(e.code)
      $('reset').hidden = false
      e.preventDefault()
    }
  }
  window.onkeyup = (e) => keys.delete(e.code)
  window.onblur = () => keys.clear()
  function move(dt) {
    const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b))
    if (keys.size) {
      target.yaw = clamp(target.yaw + axis('ArrowLeft', 'ArrowRight') * dt, 0.83)
      target.pitch = Math.max(-0.43, Math.min(0.96, target.pitch + axis('ArrowUp', 'ArrowDown') * dt))
      target.x = clamp(target.x + axis('KeyD', 'KeyA') * dt * 3, 1.93)
      target.z = clamp(target.z + axis('KeyS', 'KeyW') * dt * 3, 2.91)
    }
    for (const k in target) {
      const difference = target[k] - current[k]
      if (Math.abs(difference) > 0.00002) {
        dirty = true
        current[k] += difference * (1 - Math.exp(-dt * 13))
      }
    }
    if (!dirty && view.paused) return false
    dirty = false
    const t = motion ? 0 : clock.value
    const drift = Math.sin(t * 0.225) * 0.24
    camera.position.set(
      current.x + drift - current.yaw * 0.75,
      1.68 + 0.028 * Math.sin(t * 0.44),
      6 + current.z - 0.19 * Math.sin(t * 0.29),
    )
    camera.rotation.set(0.135 + current.pitch + 0.004 * Math.sin(t * 0.29), current.yaw + drift * 0.029, 0, 'YXZ')
    camera.fov = 64 + Math.max(0, Math.min(28, 31 * (1.54 - camera.aspect))) - current.zoom
    camera.updateProjectionMatrix()
    return true
  }
  return view
}
