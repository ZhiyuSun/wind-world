import { timePanel } from './ui/time.ts'
import { lighting } from './world/daylight.ts'
import './ui/style.css'
import { createBay } from './world/bay.ts'
import { windView, isletView, shotNames as regularShots, whaleView, reefView } from './world/views.ts'
import {
  excursions,
  advanceFlight,
  observeLight,
  bearing,
  createFlight,
  enterFlight,
  launchNear,
  route,
  toggleGuide,
  destination,
  navigate,
  type Course,
} from './world/flight.ts'
import { writeLetter, parseLetter, type Letter } from './world/letters.ts'
import { journalUI } from './ui/journal.ts'
import { pilotInput } from './ui/pilot.ts'
import { createSound } from './audio/surf.ts'

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const world = get('world'),
  canvas = get<HTMLCanvasElement>('bay')
const painting = get<HTMLImageElement>('painting')
const postcard = get<HTMLDialogElement>('postcard')
const locationView = new URLSearchParams(location.search).get('view')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const sound = createSound()
const flight = createFlight()
const pilot = pilotInput(get('stick'))
const events = new AbortController()
const on = events.signal
const flying = () => flight.mode !== 'ready'
const journal = journalUI(canvas, on)
const shots = [...regularShots, excursions.islet.name]
const time = timePanel(on, () => {
  bay?.setHour(time.clock.hour)
  request()
})
const pausedNow = () => paused || postcard.open || journal.dialog.open
let bay: ReturnType<typeof createBay> | undefined
let paused = motion.matches,
  shot =
    locationView === 'wind'
      ? windView
      : locationView === 'islet'
        ? isletView
        : locationView === 'whales'
          ? whaleView
          : locationView === 'reef'
            ? reefView
            : 0,
  elapsed = 0,
  last = 0,
  raf = 0,
  timer = 0,
  settle = 0
let lost = false,
  delivered = false
const letterKey = 'wind-world.bay.letter.v2'
const reply = get<HTMLTextAreaElement>('reply')
const replyBox = get<HTMLDetailsElement>('replyBox')
let letter: Letter | undefined
function storeLetter() {
  try {
    localStorage.setItem(letterKey, JSON.stringify(letter))
  } catch {
    get('privacy').textContent = '当前无法保存到本机，关闭网页后将丢失。'
    notice('本次回信只在页面打开期间保留。')
  }
}
const handoff = get('handoff')
const compass = document.querySelector<SVGSVGElement>('#compass')!
const range = get('range')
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
  time.close()
  pilot.clear()
  if (world.classList.contains('quiet')) hide()
  if (letter) {
    get('postTitle').textContent = '初晴海湾　·　星期三的下午'
    get('bodyText').replaceChildren(
      ...letter.paragraphs.map((text) => {
        const paragraph = document.createElement('p')
        paragraph.textContent = text
        return paragraph
      }),
    )
  }
  reply.value = letter?.reply ?? ''
  replyBox.hidden = !letter
  replyBox.open = false
  sound.wind(0, 0)
  postcard.showModal()
  postcard.scrollTop = 0
  last = 0
}

function refreshFlight() {
  const active = flying()
  get('chapter').hidden = active
  get('selector').hidden = active
  get('flight').hidden = !active
  get('back').hidden = !active
  guide.hidden = !active || !destination(flight)
  canvas.setAttribute(
    'aria-label',
    active
      ? '方向键或拖动控制飞行。G 切换领航，Esc 返回观景。'
      : '海湾三维场景。拖动环顾，滚轮缩放，左右方向键切换机位。',
  )
  handoff.classList.remove('show')
  if (!active) return
  const dest = destination(flight)
  const overIsland =
    flight.island && flight.nearIsland && flight.mode === 'manual' && flight.course === 'bay'
  const bayRoute = flight.course === 'bay'
  const riding =
    flight.mode === 'manual' &&
    bayRoute &&
    !overIsland &&
    (flight.rising || (shot === windView && flight.clock < 14))
  get('place').textContent = riding
    ? flight.rising
      ? '上升气流'
      : '风车草坡'
    : overIsland
      ? excursions.islet.name
      : (dest?.name ?? '自由飞行')
  get('progress').textContent = riding
    ? '风的形状　·　自由飞行'
    : overIsland
      ? '地图之外　·　自由探索'
      : !bayRoute
        ? '风的邀请　·　自由探索'
        : flight.visited < route.length
          ? '海风来信　0' + (flight.visited + 1) + ' / 03'
          : '海风来信　·　已送达'
  for (const id of ['sky', 'ocean', 'arch'])
    get(id).setAttribute('aria-pressed', String(flight.course === id))
  get('bayRoute').hidden = bayRoute && !dest
  guide.textContent = flight.mode === 'guide' ? '接管飞行' : '自动领航'
  button('guide', flight.mode === 'guide', guide.textContent, 'G')
  range.hidden = !dest || overIsland || riding
  compass.toggleAttribute('hidden', range.hidden)
  if (flight.rising && flight.mode === 'manual') hint.textContent = '松手乘风，持续向一侧转弯可盘旋'
  else if (riding) hint.textContent = '朝盘旋的海鸟飞，试着松开手'
  else if (flight.wind > 0) hint.textContent = '顺着这阵风，松开手也能爬升'
  else if (flight.passage) hint.textContent = '沿着风的方向，穿过石门'
  else if (overIsland)
    hint.textContent = flight.ringing < 0 ? '拉高一点，试着和黄风筝并肩飞' : '风铃还在响。去手记看看吧'
  else if (!dest) hint.textContent = '点击信封重读来信，或继续随风飞行'
  else if (flight.mode === 'guide') hint.textContent = '正在领航，拖动或按方向键随时接管'
  else if (flight.metGulls && flight.escort > 0) hint.textContent = '海鸥正在陪你飞'
  else if (!bayRoute)
    hint.textContent =
      flight.course === 'islet'
        ? '朝着风筝的方向飞'
        : flight.course === 'sky'
          ? '向上拉升，试着飞过云层'
          : flight.course === 'arch'
            ? '低飞，对准石门下的亮光'
            : '靠近海面，留意鲸的呼吸'
  else if (flight.balloons || flight.whales) hint.textContent = '继续随风飞，想回家时点「回海湾」'
  else if (flight.visited > 0 && !flight.metGulls) hint.textContent = '向下拖动，试试贴海滑翔两秒'
  else hint.textContent = '拖动或用方向键转向、升降'
  updateCompass()
}

function updateCompass() {
  if (range.hidden) return
  const current = destination(flight)
  if (!current) return
  compass.style.transform = 'rotate(' + bearing(flight, current) + 'rad)'
  const vertical = flight.course === 'bay' ? 0 : current.height - flight.y
  const value = Math.round(Math.hypot(current.x - flight.x, current.z - flight.z, vertical)) + ' m'
  if (range.textContent !== value) range.textContent = value
}

function tick(dt: number) {
  const {
    mode,
    visited,
    course,
    escort,
    wind,
    breach,
    passage,
    archApproach,
    away,
    homecoming,
    clouds,
    whales,
    balloons,
    island,
    ringing,
    kiteSeen,
    nearIsland,
    rising,
  } = flight
  advanceFlight(flight, dt, pilot.turn(), pilot.lift())
  observeLight(flight, lighting(time.clock.hour), dt)
  if (
    rising !== flight.rising ||
    (shot === windView && flight.clock >= 14 && flight.clock - dt < 14) ||
    nearIsland !== flight.nearIsland ||
    island !== flight.island ||
    (ringing < 0 && flight.ringing >= 0) ||
    mode !== flight.mode ||
    visited !== flight.visited ||
    course !== flight.course ||
    away !== flight.away ||
    !!wind !== !!flight.wind ||
    passage !== flight.passage ||
    archApproach !== flight.archApproach ||
    !!escort !== !!flight.escort
  )
    refreshFlight()
  else updateCompass()
  const visible = !world.classList.contains('quiet')
  if (!kiteSeen && flight.kiteSeen && !flight.island && visible && flight.mode === 'manual')
    notice('海那边，有只黄风筝。')
  if (!island && flight.island) {
    sound.chime(8)
    if (visible) notice('风铃屿　·　风从屋檐下穿过。')
  }
  if (ringing < 0 && flight.ringing >= 0) {
    sound.chime(9)
    if (visible) notice('叮——风筝借走了你的一阵风。')
  }
  if (!wind && flight.wind > 0) sound.chime(6)
  if (breach < 0 && flight.breach >= 0) sound.chime(7)
  if (!escort && flight.escort > 0) {
    sound.chime(1)
    if (visible) notice('看，海鸥追上来了。')
  }
  if (flight.clock > 4.05 && flight.clock < 7.2 && !motion.matches && flight.mode !== 'guide') {
    handoff.textContent = '现在，风交给你了。'
    handoff.classList.add('show')
  } else handoff.classList.remove('show')
  if (homecoming !== flight.homecoming) {
    sound.chime(3)
    letter = writeLetter(flight, letter?.reply)
    setLetter()
    storeLetter()
    if (visible && flight.course === 'bay') readLetter()
    else if (visible) notice('信已放进右上角的信封。')
  } else if (visited !== flight.visited && flight.course === 'bay') {
    sound.chime(flight.visited)
    if (visible) notice(route[visited].memory)
  }
  if ((!balloons && flight.balloons) || (!whales && flight.whales) || (!clouds && flight.clouds)) {
    sound.chime(flight.whales && !whales ? 4 : 5)
    if (visible)
      notice(
        !whales && flight.whales
          ? '鲸息海峡　·　看，它们换气了。'
          : !balloons && flight.balloons
            ? '云上邮船　·　信封就画在船身上。'
            : '穿过云层了。',
      )
  }
}

function choose(course: Course) {
  if (!flying()) return
  pilot.clear()
  navigate(flight, course)
  refreshFlight()
  if (paused) actions.pause()
}

function render(now: number) {
  raf = 0
  const dt = last ? Math.min(0.08, (now - last) / 1000) : 0
  last = now
  const advancing = !pausedNow()
  if (advancing) {
    elapsed += dt
    time.tick(dt)
    sound.evening(time.clock.hour)
    if (flying()) tick(dt)
  }
  if (flying() && !pausedNow())
    sound.wind(flight.speed, flight.current + Math.sin((Math.PI * flight.wind) / 5.5))
  else sound.wind(0, 0)
  const snap = pausedNow() && (motion.matches || now >= settle)
  bay?.setHour(time.clock.hour)
  bay?.draw(elapsed, dt, flight, snap)
  if (flying() && advancing) journal.record(flight)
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
  const count = journal.foundIsland() || locationView === 'islet' ? shots.length : regularShots.length
  shot = (shot + delta + count) % count
  get('shot').textContent = shots[shot]
  get('launchText').textContent = shot >= windView ? '从这里起飞' : '乘风起飞'
  get('launch').title = get('launchText').textContent + ' · Enter'
  get('chapterName').textContent = shot >= windView ? shots[shot] : '初晴海湾'
  get('chapterTag').textContent =
    shot === windView
      ? 'WINDMILL MEADOW'
      : shot === isletView
        ? 'WIND CHIME ISLE'
        : shot === reefView
          ? 'ECHO ARCH'
          : shot === whaleView
            ? 'WHALE SOUND'
            : 'BAY OF FIRST LIGHT'
  get('steps').replaceChildren(
    ...shots.slice(0, count).map((_, i) => {
      const dash = document.createElement('i')
      if (shot === i) dash.className = 'current'
      return dash
    }),
  )
  bay?.setView(shot)
  move()
}
function hide() {
  time.close()
  world.classList.toggle('quiet')
  if (world.classList.contains('quiet')) notice('轻点画面或按 H 恢复界面')
  else notice('')
}
function launch() {
  if (flying()) return
  pilot.clear()
  if (shot >= windView)
    launchNear(
      flight,
      shot === windView ? 'wind' : shot === isletView ? 'islet' : shot === reefView ? 'arch' : 'ocean',
    )
  else enterFlight(flight, motion.matches)
  flight.weatherOffset = elapsed - flight.clock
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
  book() {
    pilot.clear()
    notice('')
    time.close()
    get('revisit').textContent = flying() ? (flight.nearIsland ? '继续飞行' : '领航回岛') : '去岛边观景'
    sound.wind(0, 0)
    journal.open()
    last = 0
  },
  revisit() {
    if (!journal.foundIsland()) return
    journal.dialog.close()
    if (flying() && flight.nearIsland) {
      if (paused) actions.pause()
      return
    }
    if (flying()) choose('islet')
    else {
      shot = isletView
      updateShot(0)
    }
  },
  letter: readLetter,
  arch: () => choose('arch'),
  sky: () => choose('sky'),
  ocean: () => choose('ocean'),
  bayRoute: () => choose('bay'),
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
  get('mailForm').addEventListener(
    'submit',
    () => {
      if (!letter) return
      letter.reply = reply.value.trim()
      storeLetter()
    },
    { signal: on },
  )
  for (const dialog of [postcard, journal.dialog])
    dialog.addEventListener(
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
    Digit1: 'sky',
    Digit2: 'ocean',
    Digit3: 'bayRoute',
    Digit4: 'arch',
    KeyJ: 'book',
    Escape: 'back',
    Enter: 'launch',
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        postcard.open ||
        journal.dialog.open
      )
        return
      if (time.handles(e)) return
      if (e.code === 'KeyT' && !e.repeat) {
        e.preventDefault()
        time.next()
        return
      }
      if (flying() && pilot.key(e.code, true)) {
        // A quick tap can begin and end between animation frames.
        if (flight.mode !== 'manual' && !paused) {
          flight.mode = 'manual'
          refreshFlight()
        }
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
      letter = parseLetter(localStorage.getItem(letterKey))
      if (letter || localStorage.getItem('wind-world.bay.letter.v1')) setLetter()
    } catch {
      /* Storage is optional. */
    }
    bay.setHour(time.clock.hour)
    bay.setView(shot)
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
