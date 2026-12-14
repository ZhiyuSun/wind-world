import './ui/style.css'
import { createBay } from './world/bay.ts'
import { views, outlook } from './world/views.ts'
import { advanceFlight, bearing, createFlight, enterFlight, route, toggleGuide } from './world/flight.ts'
import { pilotInput } from './ui/pilot.ts'
import { createSound } from './audio/surf.ts'

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const world = get('world'),
  canvas = get<HTMLCanvasElement>('bay')
const painting = get<HTMLImageElement>('painting')
const postcard = get<HTMLDialogElement>('postcard')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const sound = createSound()
const flight = createFlight()
const pilot = pilotInput(get('stick'))
const shots = [outlook, ...views.map((v) => v.name)]
const events = new AbortController()
const on = events.signal
const flying = () => flight.mode !== 'ready'
const pausedNow = () => paused || postcard.open
let bay: ReturnType<typeof createBay> | undefined
let paused = motion.matches,
  shot = 0,
  elapsed = 0,
  last = 0,
  raf = 0,
  timer = 0,
  settle = 0
let lost = false,
  delivered = false
const letterKey = 'wind-world.bay.letter.v1'
const handoff = get('handoff')
const compass = get('compass'),
  range = get('range')
const guide = get('guide'),
  hint = get('hint')
const pointers = new Map<number, PointerEvent>()
let distance = 0

function notice(text: string, hold = false) {
  clearTimeout(timer)
  get('notice').textContent = text
  if (!hold) timer = window.setTimeout(() => (get('notice').textContent = ''), 2450)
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

function setLetter() {
  delivered = true
  get('letter').hidden = false
  world.classList.add('hasLetter')
  bay?.light(true)
}

function readLetter() {
  if (!delivered || postcard.open) return
  pilot.clear()
  if (world.classList.contains('quiet')) hide()
  postcard.showModal()
  last = 0
}

function refreshFlight() {
  const active = flying()
  get('chapter').hidden = active
  get('selector').hidden = active
  get('flight').hidden = !active
  get('back').hidden = !active
  guide.hidden = !active || flight.visited === route.length
  canvas.setAttribute(
    'aria-label',
    active
      ? '方向键或拖动控制飞行。G 切换领航，Esc 返回观景。'
      : '海湾三维场景。拖动环顾，滚轮缩放，左右方向键切换机位。',
  )
  handoff.classList.remove('show')
  if (!active) return
  const dest = route[flight.visited]
  get('place').textContent = dest?.name ?? '自由飞行'
  get('progress').textContent = dest
    ? '海风来信　0' + (flight.visited + 1) + ' / 03'
    : '海风来信　·　已送达'
  guide.textContent = flight.mode === 'guide' ? '接管飞行' : '自动领航'
  button('guide', flight.mode === 'guide', guide.textContent, 'G')
  compass.hidden = !dest
  range.hidden = !dest
  if (flight.returning) hint.textContent = '海风正带你飞回湾内'
  else if (!dest) hint.textContent = '点击信封重读来信，或继续随风飞行'
  else if (flight.mode === 'guide') hint.textContent = '正在领航，拖动或按方向键随时接管'
  else if (flight.metGulls && flight.escort > 0) hint.textContent = '海鸥正在陪你飞'
  else if (flight.visited > 0 && !flight.metGulls) hint.textContent = '向下拖动，试试贴海滑翔两秒'
  else hint.textContent = '拖动或用方向键转向、升降'
}

function tick(dt: number) {
  const { mode, visited, returning, escort } = flight
  advanceFlight(flight, dt, pilot.turn(), pilot.lift())
  const current = route[flight.visited]
  if (
    mode !== flight.mode ||
    visited !== flight.visited ||
    returning !== flight.returning ||
    !!escort !== !!flight.escort
  )
    refreshFlight()
  if (!escort && flight.escort > 0) {
    sound.chime(1)
    if (!world.classList.contains('quiet')) notice('看，海鸥追上来了。')
  }
  if (current) {
    compass.style.transform = 'rotate(' + bearing(flight, current) + 'rad)'
    const value = Math.round(Math.hypot(current.x - flight.x, current.z - flight.z)) + ' m'
    if (range.textContent !== value) range.textContent = value
  }
  if (flight.clock > 4.05 && flight.clock < 7.2 && !motion.matches && flight.mode !== 'guide') {
    handoff.textContent = '现在，风交给你了。'
    handoff.classList.add('show')
  } else handoff.classList.remove('show')
  if (visited !== flight.visited) {
    sound.chime(flight.visited)
    if (current) {
      if (!world.classList.contains('quiet')) notice(route[visited].memory)
    } else {
      setLetter()
      try {
        localStorage.setItem(letterKey, 'received')
      } catch {
        /* Local files may disallow storage. */
      }
      if (!world.classList.contains('quiet')) readLetter()
    }
  }
}

function render(now: number) {
  raf = 0
  const dt = last ? Math.min(0.08, (now - last) / 1000) : 0
  last = now
  if (!pausedNow()) {
    elapsed += dt
    if (flying()) tick(dt)
  }
  const snap = pausedNow() && (motion.matches || now >= settle)
  bay?.draw(elapsed, dt, flight, snap)
  if (!pausedNow() || !snap) request()
}
function request() {
  if (!raf && bay && !document.hidden && !lost) raf = requestAnimationFrame(render)
}
function move() {
  settle = performance.now() + 1550
  request()
}
function updateShot(delta: number) {
  shot = (shot + delta + shots.length) % shots.length
  get('shot').textContent = shots[shot]
  get('steps').replaceChildren(
    ...shots.map((_, i) => {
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
function launch() {
  if (flying()) return
  pilot.clear()
  enterFlight(flight, motion.matches)
  paused = false
  last = 0
  refreshPause()
  refreshFlight()
  sound.chime(0)
  request()
}
function back() {
  pilot.clear()
  Object.assign(flight, createFlight())
  notice('')
  refreshFlight()
  updateShot(0)
  bay?.draw(elapsed, 0, flight, true)
}

async function full() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await world.requestFullscreen()
  } catch {
    notice('当前浏览器不支持全屏')
  }
}
function photo() {
  if (!bay) return
  bay.draw(elapsed, 0, flight)
  canvas.toBlob((blob) => {
    if (!blob) return notice('未能生成照片，请重试')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = '初晴海湾-' + (flying() ? '纸飞机' : shots[shot]) + '-' + Date.now() + '.png'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  })
}
const actions: Record<string, () => void> = {
  launch,
  back,
  hide,
  full,
  photo,
  letter: readLetter,
  guide() {
    toggleGuide(flight)
    pilot.clear()
    refreshFlight()
    if (paused) actions.pause()
  },
  pause() {
    paused = !paused
    pilot.clear()
    refreshPause()
    settle = 0
    last = 0
    request()
  },
  prev: () => updateShot(-1),
  next: () => updateShot(1),
  home: () => updateShot(0),
  async sound() {
    try {
      const active = await sound.toggle()
      button('sound', active, active ? '关闭声音' : '开启声音', 'M')
      if (active) sound.chime(0)
    } catch {
      notice('暂时无法播放声音')
    }
  },
}

function controls() {
  for (const [id, fn] of Object.entries(actions))
    get(id).addEventListener(
      'click',
      (e) => {
        if (e.detail > 0) get(id).blur()
        fn()
      },
      { signal: on },
    )
  postcard.addEventListener(
    'close',
    () => {
      last = 0
      request()
    },
    { signal: on },
  )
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
    KeyG: 'guide',
    Escape: 'back',
    Enter: 'launch',
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || postcard.open) return
      if (flying() && pilot.key(e.code, true)) {
        e.preventDefault()
        return
      }
      if (
        e.repeat ||
        ((e.code === 'Space' || e.code === 'Enter') && e.target instanceof HTMLButtonElement)
      )
        return
      if (e.key === 'Escape' && world.classList.contains('quiet')) {
        hide()
        return
      }
      if (flying() && (e.code === 'KeyR' || e.code === 'Enter')) return
      const action = keys[e.code]
      if (action && !get(action).hidden) {
        e.preventDefault()
        actions[action]()
      }
    },
    { signal: on },
  )
  window.addEventListener('keyup', (e) => pilot.key(e.code, false), { signal: on })
  window.addEventListener('blur', () => pilot.clear(), { signal: on })
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (world.classList.contains('quiet') && !flying()) {
        hide()
        return
      }
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, e)
      if (flying()) pilot.start(e)
    },
    { signal: on },
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const prev = pointers.get(e.pointerId)
      if (!prev) return
      if (flying()) {
        pilot.move(e)
        return
      }
      pointers.set(e.pointerId, e)
      if (pointers.size === 1) bay?.pan(e.clientX - prev.clientX, e.clientY - prev.clientY)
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
    'pointerup',
    (e) => {
      const down = pointers.get(e.pointerId)
      if (
        flying() &&
        down &&
        world.classList.contains('quiet') &&
        Math.hypot(down.clientX - e.clientX, down.clientY - e.clientY) < 5
      )
        hide()
    },
    { signal: on },
  )
  canvas.addEventListener(
    'lostpointercapture',
    (e) => {
      pointers.delete(e.pointerId)
      pilot.end(e.pointerId)
      distance = 0
    },
    { signal: on },
  )
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      if (!flying()) {
        bay?.magnify(Math.exp(-e.deltaY * 0.001))
        move()
      }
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
      pilot.clear()
      last = 0
      if (!document.hidden) request()
    },
    { signal: on },
  )
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault()
      lost = true
      cancelAnimationFrame(raf)
      raf = 0
      notice('图形连接中断，正在等待恢复…', true)
    },
    { signal: on },
  )
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      lost = false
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
    if (on.aborted) return
    bay = createBay(canvas, painting)
    bay.resize()
    try {
      if (localStorage.getItem(letterKey)) setLetter()
    } catch {
      /* Storage is optional. */
    }
    bay.draw(0, 0, flight, true)
    controls()
    get<HTMLButtonElement>('launch').disabled = false
    refreshPause()
    refreshFlight()
    updateShot(0)
  } catch (error) {
    console.error(error)
    canvas.hidden = true
    document.querySelectorAll<HTMLElement>('.controls,#launch').forEach((el) => (el.hidden = true))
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
