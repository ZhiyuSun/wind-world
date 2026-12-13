import './ui/style.css'
import { createBay } from './world/bay.ts'
import { views, wrapView } from './world/views.ts'
import { createSound } from './audio/surf.ts'

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const world = get('world'),
  canvas = get<HTMLCanvasElement>('bay')
const painting = get<HTMLImageElement>('painting')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const sound = createSound()
let bay: ReturnType<typeof createBay> | undefined
let paused = motion.matches,
  shot = 0,
  elapsed = 0,
  last = 0,
  raf = 0,
  timer = 0,
  settle = 0
const events = new AbortController()
const on = events.signal

function notice(text: string, hold = false) {
  clearTimeout(timer)
  get('notice').textContent = text
  if (!hold) timer = window.setTimeout(() => (get('notice').textContent = ''), 2400)
}

function button(id: string, enabled: boolean, label: string, key: string) {
  const b = get(id)
  b.setAttribute('aria-pressed', String(enabled))
  b.setAttribute('aria-label', label)
  b.title = label + ' · ' + key
}

function refreshPause() {
  button('pause', paused, paused ? '播放' : '暂停', '空格')
}

function render(now: number) {
  raf = 0
  const dt = last ? Math.min(0.08, (now - last) / 1000) : 0
  last = now
  if (!paused) elapsed += dt
  const snap = paused && (motion.matches || now >= settle)
  bay?.draw(elapsed, dt, snap)
  if (!paused || !snap) request()
}

function request() {
  if (!raf && bay && !document.hidden) raf = requestAnimationFrame(render)
}

function move() {
  settle = performance.now() + 1550
  request()
}

function updateShot(delta: number) {
  shot = wrapView(shot + delta)
  get('shot').textContent = views[shot].name
  get('steps').replaceChildren(
    ...views.map((_, i) => {
      const dash = document.createElement('i')
      if (shot === i) dash.className = 'current'
      return dash
    }),
  )
  bay?.setView(shot)
  move()
}

function hide() {
  world.classList.toggle('quiet')
  if (world.classList.contains('quiet')) notice('轻点画面或按 H 恢复界面')
  else notice('')
}

async function full() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await world.requestFullscreen()
  } catch {
    notice('当前浏览器不支持全屏')
  }
}

async function photo() {
  if (!bay) return
  // A fresh frame and toBlob in the same task avoid preserveDrawingBuffer.
  bay.draw(elapsed, 0)
  canvas.toBlob((blob) => {
    if (!blob) return notice('未能生成照片，请重试')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = '初晴海湾-' + views[shot].name + '-' + Date.now() + '.png'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  })
}

const actions: Record<string, () => void> = {
  pause() {
    paused = !paused
    refreshPause()
    settle = 0
    last = 0
    request()
  },
  prev: () => updateShot(-1),
  next: () => updateShot(1),
  home: () => updateShot(0),
  hide,
  photo,
  full,
  async sound() {
    try {
      const active = await sound.toggle()
      button('sound', active, active ? '关闭海浪声' : '开启海浪声', 'M')
    } catch {
      notice('暂时无法播放声音')
    }
  },
}

function controls() {
  for (const [id, fn] of Object.entries(actions)) get(id).addEventListener('click', fn, { signal: on })
  if (!document.fullscreenEnabled) get('full').hidden = true
  document.addEventListener(
    'fullscreenchange',
    () => {
      const enabled = !!document.fullscreenElement
      button('full', enabled, enabled ? '退出全屏' : '全屏', 'F')
    },
    { signal: on },
  )
  const keys: Record<string, string> = {
    ArrowLeft: 'prev',
    ArrowRight: 'next',
    KeyM: 'sound',
    Space: 'pause',
    KeyP: 'photo',
    KeyF: 'full',
    KeyH: 'hide',
    KeyR: 'home',
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
      if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return
      if (e.key === 'Escape' && world.classList.contains('quiet')) hide()
      const action = keys[e.code]
      if (action && !get(action).hidden) {
        e.preventDefault()
        actions[action]()
      }
    },
    { signal: on },
  )

  const pointers = new Map<number, PointerEvent>()
  let distance = 0
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (world.classList.contains('quiet')) {
        hide()
        return
      }
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, e)
    },
    { signal: on },
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const last = pointers.get(e.pointerId)
      if (!last) return
      pointers.set(e.pointerId, e)
      if (pointers.size === 1) bay?.pan(e.clientX - last.clientX, e.clientY - last.clientY)
      else {
        const [a, b] = [...pointers.values()]
        const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
        if (distance && d > 0) bay?.magnify(d / distance)
        distance = d
      }
      move()
    },
    { signal: on },
  )
  canvas.addEventListener(
    'lostpointercapture',
    (e) => {
      pointers.delete(e.pointerId)
      distance = 0
    },
    { signal: on },
  )
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      bay?.magnify(Math.exp(-e.deltaY * 0.001))
      move()
    },
    { passive: false, signal: on },
  )
  window.addEventListener(
    'resize',
    () => {
      bay?.resize()
      move()
    },
    { signal: on },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      void sound.sync()
      last = 0
      if (!document.hidden) request()
    },
    { signal: on },
  )
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault()
      cancelAnimationFrame(raf)
      raf = 0
      notice('图形连接中断，正在等待恢复…', true)
    },
    { signal: on },
  )
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      last = 0
      request()
      notice('画面已恢复')
    },
    { signal: on },
  )
}

async function start() {
  try {
    await painting.decode()
    bay = createBay(canvas, painting)
    bay.resize()
    bay.draw(0, 0, true)
    controls()
    refreshPause()
    updateShot(0)
  } catch (error) {
    console.error(error)
    canvas.hidden = true
    document.querySelectorAll<HTMLElement>('.controls').forEach((el) => (el.hidden = true))
    notice('当前仅显示静态海景，请启用 WebGL 2 后重新打开。', true)
  }
}
void start()

if (import.meta.hot)
  import.meta.hot.dispose(() => {
    events.abort()
    cancelAnimationFrame(raf)
    clearTimeout(timer)
    sound.dispose()
    bay?.dispose()
  })
