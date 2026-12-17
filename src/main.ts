import { closingHour, closingTime } from './world/epilogue.ts'
import { cinema } from './ui/summer.ts'
import { preludeHour, preludeSeconds } from './world/prelude.ts'
import { watchSequence } from './world/keeper.ts'
import './ui/keeper.css'
import { beforeOpening } from './world/bakery.ts'
import { clockLabel } from './world/daylight.ts'
import { travelTime, unsent } from './world/unsent.ts'
import { unsentUI } from './ui/unsent.ts'
import { pierBell } from './world/pier.ts'
import { releaseReturn, returnHour, startReturn } from './world/homeward.ts'
import { nearBench, requestPass, releasePass } from './world/bench.ts'
import { timePanel } from './ui/time.ts'
import { lighting, type Clock } from './world/daylight.ts'
import './ui/style.css'
import { createBay } from './world/bay.ts'
import {
  destinations,
  catView,
  townView,
  quayView,
  windView,
  isletView,
  shotNames as regularShots,
} from './world/views.ts'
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
  guideTarget,
  destination,
  navigate,
  type Course,
} from './world/flight.ts'
import { exerciseBook } from './ui/wednesday.ts'
import { previousPage, withReply } from './world/wednesday.ts'
import { returnLetter, parseLetter, type Letter } from './world/letters.ts'
import { journalUI } from './ui/journal.ts'
import { bayHint, bookmark, sightseeing, welcomeFlight } from './world/welcome.ts'
import './ui/welcome.css'
import { pilotInput } from './ui/pilot.ts'
import { toyLayout, isToy } from './ui/toy.ts'
import { textSubmission } from './ui/inputSafety.ts'
import './ui/toy.css'
import { createSound } from './audio/surf.ts'

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const world = get('world'),
  canvas = get<HTMLCanvasElement>('bay')
const painting = get<HTMLImageElement>('painting')
const postcard = get<HTMLDialogElement>('postcard')
const locationView = new URLSearchParams(location.search).get('view')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const events = new AbortController()
const on = events.signal
const screenButton = get<HTMLButtonElement>('full')
screenButton.hidden = !document.fullscreenEnabled
let toggleOrientation: (() => void) | undefined
const mobileToy = toyLayout(world, on, {
  notice,
  render(wide, busy, toggle) {
    toggleOrientation = toggle
    screenButton.hidden = false
    screenButton.disabled = busy
    screenButton.classList.add('orientation')
    screenButton.textContent = wide ? '竖屏' : '横屏'
    screenButton.setAttribute('aria-busy', String(busy))
    button('full', wide, wide ? '返回竖屏' : '横屏飞行', 'F')
  },
})
const sound = createSound(mobileToy, (why) => {
  notice('媒体播放失败（' + why + '），已切回网页音效')
})
let soundChosen = false
let filmMuted = false
const film = cinema(sound.film, request)
const flight = createFlight()
const pilot = pilotInput(get('stick'))
const flying = () => flight.mode !== 'ready'
const journal = journalUI(canvas, on)
const story = unsentUI()
const essay = exerciseBook()
const mail = unsent({
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
})
const logbook = get<HTMLDialogElement>('logbook')
const watch = watchSequence()
let byWindow = locationView === 'keeper'
let noticed = false
let arrivedAt = 0
function refreshWindow() {
  const here = byWindow && !flying()
  get('keeper').hidden =
    watch.active || !(here || (flying() ? noticed : shot === 0 || shot === quayView))
  get('keeperLabel').textContent = here ? '翻值夜簿' : noticed && flying() ? '停飞看窗' : '灯塔的窗'
  get('keeper').setAttribute('aria-haspopup', here ? 'dialog' : 'false')
  get('keeper').title = here
    ? '翻值夜簿 · K'
    : flying()
      ? '结束本次飞行，去灯塔 · K'
      : '守夜人的窗 · K'
  bay?.showWindow(here, arrivedAt)
}
function leaveWindow() {
  byWindow = false
  watch.stop()
  bay?.showWindow(false, 0)
}
function visitWindow() {
  if (reading() || watch.active) return
  time.close()
  clearControls()
  if (flying()) back()
  if (paused && bay?.rig.active) actions.pause()
  if (world.classList.contains('quiet')) hide()
  if (lighting(time.clock.hour).night < 0.7) time.set(22, false)
  doorstep = false
  shot = quayView
  byWindow = true
  arrivedAt = paused ? elapsed - 6 : elapsed
  updateShot(0)
  last = 0
}
function readLog() {
  if (!byWindow || flying() || reading() || watch.active) return
  time.close()
  clearControls()
  get('logReply').hidden = !journal.answered()
  get('knock').textContent = journal.answered() ? '再敲两下' : '轻轻敲两下'
  logbook.showModal()
  logbook.scrollTop = 0
  last = 0
}
let foundNote = false
const shots = [...regularShots, excursions.islet.name]
let previousTime: Clock | undefined
const time = timePanel(on, () => {
  previousTime = undefined
  if (flight.returning) {
    releaseReturn(flight)
    refreshFlight()
  }
  bay?.setHour(time.clock.hour)
  request()
})
const reading = () =>
  logbook.open || postcard.open || journal.dialog.open || story.dialog.open || essay.dialog.open
const pausedNow = () => paused || reading()
let bay: ReturnType<typeof createBay> | undefined
let doorstep = locationView === 'bakery'
let paused = motion.matches,
  shot = byWindow
    ? quayView
    : doorstep
      ? townView
      : (destinations.find((view) => view.key === locationView)?.id ?? 0),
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
const jumpReply = get('jumpReply')
const hosted = isToy()
const replySubmission = textSubmission(postcard, reply, get('replyResult'), 'reply', on)
const undoReply = get('undoReply')
function checkReplyPosition() {
  if (!postcard.open) return
  jumpReply.hidden = true
  if (replyBox.hidden) return
  const fold = postcard.getBoundingClientRect().bottom
  const top = replyBox.getBoundingClientRect().top + postcard.scrollTop
  jumpReply.hidden = top + 48 <= fold
}
let letter: Letter | undefined
let temporaryLetter = false
function syncLetter() {
  if (temporaryLetter) return
  try {
    const current = parseLetter(localStorage.getItem(letterKey))
    if (current) {
      letter = current
      setLetter()
    }
  } catch {
    // Keep a working in-memory copy if the browser disables storage mid-flight.
  }
}
function updatePaper() {
  get('summer').hidden = flying() || shot !== 0
  const stage = bookmark(letter, journal.unfolded())
  get('unfold').hidden = flying() || shot !== 0 || !stage || stage === 'reply'
  get('unfold').classList.toggle('waiting', stage === 'front')
  get('letter').classList.toggle('waiting', stage === 'reply')
  get('letter').title = stage === 'reply' ? '读信，给小时候的我回一句' : '读信'
  bay?.showSquares(journal.unfolded())
}
function updateReply() {
  undoReply.hidden = !hosted || !letter || reply.value.trim() === letter.reply
  const canReturn = !!reply.value.trim() || (!!letter && !letter.reply && !!previousPage(letter))
  get('toPost').hidden = !canReturn
  get('putLetter').textContent = canReturn && flying() ? '收好，继续飞' : '收好这封信'
}
function openEssay(back = false) {
  if (reading() || !letter) return
  const page = previousPage(letter)
  if (!page) return
  time.close()
  clearControls()
  sound.paper()
  get('paperFlight').textContent = flying() ? '折好，继续飞' : '折好，去海边飞'
  essay.open(page, back)
  last = 0
}
function returnToPost() {
  time.close()
  if (world.classList.contains('quiet')) hide()
  visit(0)
  bay?.draw(elapsed, 0, flight, true)
  last = 0
  request()
}
function storeLetter() {
  try {
    localStorage.setItem(letterKey, JSON.stringify(letter))
    temporaryLetter = false
  } catch {
    temporaryLetter = true
    get('privacy').textContent = '当前无法保存到本机，关闭网页后将丢失。'
    notice('本次回信只在页面打开期间保留。')
  }
}
let firstFlight = false
const handoff = get('handoff')
function showHandoff(visible: boolean) {
  if (visible === handoff.classList.contains('show')) return
  handoff.classList.toggle('show', visible)
  handoff.setAttribute('aria-hidden', String(!visible))
}
const compass = document.querySelector<SVGSVGElement>('#compass')!
const range = get('range')
const guide = get('guide'),
  hint = get('hint')
const pointers = new Map<number, PointerEvent>()
let tap: PointerEvent | undefined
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

function refreshSlow() {
  get('slow').setAttribute('aria-pressed', String(pilot.slow()))
}
function clearControls() {
  pilot.clear()
  bay?.rig.clear()
  pointers.clear()
  tap = undefined
  distance = 0
  refreshSlow()
}
function refreshOrbit() {
  const auto = !!bay?.rig.auto
  button('orbit', auto, auto ? '停止环绕' : '环绕取景', 'O')
  get('framing').querySelector('strong')!.textContent = auto ? '环绕取景' : '自由取景'
}
function refreshPause() {
  const framing = !!bay?.rig.active
  world.classList.toggle('framing', framing)
  get('framing').hidden = !framing
  describeCanvas()
  refreshOrbit()
  button('pause', paused, paused ? '继续播放' : '暂停取景', '空格')
}

function morningLabel() {
  const together = mail.place === 'boat'
  get('morning').hidden = flying() || (shot !== townView && !(shot === catView && together))
  get('morningLabel').textContent = shot === catView ? '第二天清晨' : '等开门'
  get('doorClock').hidden = !doorstep
  if (doorstep) get('chapterTag').textContent = together ? 'THE NEXT MORNING' : 'THE BAKERY'
  get('morningClock').textContent = clockLabel(beforeOpening(together))
}
function refreshStory() {
  updatePaper()
  refreshWindow()
  morningLabel()
  bay?.setLetterPlace(mail.place)
  story.update(mail.place, !flying() && shot === catView, foundNote, !flying() && shot === 0)
  if (flight.mailAge >= 0 && mail.place === 'wing') story.trigger.hidden = true
}
function visit(id: number) {
  leaveWindow()
  story.dialog.close()
  shot = id
  doorstep = false
  if (flying()) back()
  else updateShot(0)
}
function openStory() {
  if (reading() || story.trigger.hidden) return
  time.close()
  clearControls()
  mail.load()
  refreshStory()
  if (mail.place === 'bench' && !foundNote && shot !== catView) {
    visit(catView)
    return
  }
  if (world.classList.contains('quiet')) hide()
  story.read(mail.place)
  last = 0
}
function acceptMail() {
  if (mail.place === 'bench') {
    mail.take()
    refreshStory()
    story.read(mail.place)
    if (mail.temporary) get('marginNote').textContent += ' 当前无法保存，关闭页面后进度会丢失。'
    request()
  } else if (mail.place === 'wing') {
    visit(quayView)
    launch(true)
  } else if (story.reverse) visit(catView)
  else story.read(mail.place)
}
function observeStory(dt: number) {
  if (!bay) return
  if (mail.place === 'bench' && !foundNote && bay.seesSeat(flight)) {
    foundNote = true
    refreshStory()
  } else if (mail.place === 'wing') {
    if (flight.mailAge < 0) {
      if (!bay.meetsBoat(flight)) return
      flight.mailAge = motion.matches ? travelTime : 0
      bay.releaseMail()
      refreshStory()
    } else flight.mailAge += dt
    if (flight.mailAge < travelTime) return
    const sent = mail.deliver()
    refreshStory()
    if (!sent) return
    flight.deliveredMail = true
    sound.chime(3)
    if (!world.classList.contains('quiet'))
      notice(
        mail.temporary
          ? '信已送到。当前无法保存，进度仅本次有效。'
          : '阿川接到了信。翻过来，背面有字。',
      )
  }
}

function setLetter() {
  delivered = true
  get('letter').hidden = false
  world.classList.add('hasLetter')
  bay?.light(true)
  updatePaper()
}

function readLetter(atReply = false) {
  if (!delivered || reading()) return
  syncLetter()
  time.close()
  clearControls()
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
  replySubmission.reset()
  get('replyPrivacy').hidden = !hosted || !letter
  replyBox.hidden = !letter
  replyBox.open = !!letter
  get('legacyHint').hidden = !!letter
  updateReply()
  sound.paper()
  postcard.showModal()
  checkReplyPosition()
  postcard.scrollTop = atReply ? postcard.scrollHeight : 0
  last = 0
}

function describeCanvas() {
  canvas.setAttribute(
    'aria-label',
    bay?.rig.active
      ? '暂停取景。拖动环绕，滚轮推拉，WASD 移动，Q 和 E 升降，R 复位，空格继续。'
      : flying()
        ? '方向键或拖动控制飞行。靠近小镇按 B 飞向长椅，Shift 慢飞，G 切换领航，Esc 返回观景。'
        : '海湾三维场景。拖动环顾，滚轮缩放，左右方向键切换机位。',
  )
}
function refreshFlight() {
  refreshStory()
  const active = flying()
  get('chapter').hidden = active
  get('selector').hidden = active
  get('flight').hidden = !active
  get('back').hidden = !active
  get('slow').hidden = !active
  const localRun = !!flight.benchRun || flight.returning
  get('bench').hidden = !nearBench(flight) || localRun
  const companion = flight.companion.phase
  get('bench').classList.toggle(
    'secondary',
    flight.mode === 'guide' ||
      (!letter && !flight.visited) ||
      companion === 'joining' ||
      companion === 'beside',
  )
  get('courses').hidden = localRun
  guide.hidden = !active || (!destination(flight) && !localRun)
  describeCanvas()
  if (!active || flight.mode === 'guide' || localRun) showHandoff(false)
  if (!active) return
  if (flight.returning) {
    get('progress').textContent = '归帆码头　·　黄昏'
    get('place').textContent = '伴船归港'
    range.hidden = true
    compass.toggleAttribute('hidden', true)
    hint.textContent = '沿着尾浪飞，转向即可接管'
    guide.textContent = '接管飞行'
    button('guide', true, '接管飞行', 'G')
    return
  }
  if (flight.benchRun) {
    const approaching = flight.benchRun === 'approach'
    get('progress').textContent = approaching ? '沿海绕行' : '面包店前　·　低飞'
    get('place').textContent = approaching ? '飞向长椅' : '午睡长椅'
    range.hidden = !approaching
    compass.toggleAttribute('hidden', range.hidden)
    hint.textContent = approaching ? '绕到海侧，顺着石阶低飞' : '慢飞多看一会儿，转向即可接管'
    guide.textContent = '接管飞行'
    button('guide', true, '接管飞行', 'G')
    updateCompass()
    return
  }
  const dest = destination(flight)
  const sight = sightseeing(flight)
  const turning =
    flight.mode === 'guide' && flight.course === 'sky' && flight.skyApproach === 'return'
  const overIsland =
    flight.island && flight.nearIsland && flight.mode === 'manual' && flight.course === 'bay'
  const bayRoute = flight.course === 'bay'
  const riding =
    flight.mode === 'manual' &&
    bayRoute &&
    !overIsland &&
    (flight.rising || (shot === windView && flight.clock < 14))
  let place: string = dest?.name ?? '自由飞行'
  let progress =
    flight.visited < route.length
      ? '海风来信　0' + (flight.visited + 1) + ' / 03'
      : '海风来信　·　已送达'
  if (sight) {
    place = excursions[sight].name
    progress = '已抵达　·　自由飞行'
  } else if (riding) {
    place = flight.rising ? '上升气流' : '风车草坡'
    progress = '风的形状　·　自由飞行'
  } else if (overIsland) {
    place = excursions.islet.name
    progress = '地图之外　·　自由探索'
  } else if (!bayRoute) {
    progress = turning ? '风的邀请　·　靠近云底' : '风的邀请　·　自由探索'
  }
  get('place').textContent = place
  get('progress').textContent = progress
  for (const id of ['sky', 'ocean', 'arch', 'bayRoute']) {
    const selected = id === 'bayRoute' ? bayRoute : flight.course === id
    get(id).setAttribute('aria-pressed', String(selected && flight.mode === 'guide'))
  }
  get('bayRoute').hidden = bayRoute && !dest
  get('routeLabel').textContent = letter ? '回海湾' : '去收信'
  get('bayRoute').title = letter ? '继续海湾航线 · 3' : '沿白帆、风车飞回灯塔收信 · 3'
  get('bayRoute').classList.toggle('waiting', !letter && flight.mode !== 'guide')
  const invitation = (!letter || companion === 'joining') && bayHint(flight)
  guide.textContent = flight.mode === 'guide' ? '接管飞行' : '自动领航'
  button('guide', flight.mode === 'guide', guide.textContent, 'G')
  range.hidden = !dest || overIsland || riding || !!sight
  compass.toggleAttribute('hidden', range.hidden)
  if (sight === 'sky') hint.textContent = '点「慢飞」，和邮船同行一会儿'
  else if (sight === 'ocean')
    hint.textContent = flight.sawLeap ? '慢飞一会儿，听听鲸的呼吸' : '在这里低飞一会儿，留意水面'
  else if (turning) hint.textContent = '先绕到云下，再迎着邮船爬升'
  else if (companion === 'beside')
    hint.textContent = flight.companion.sawWave
      ? '它朝你摇了两下翅膀。'
      : flight.companion.answerAt < 0
        ? '点「慢飞」或按住 Shift，等等它'
        : '它也慢了下来。留意它的翅膀。'
  else if (companion === 'joining' && invitation) hint.textContent = invitation
  else if (flight.rising && flight.mode === 'manual') hint.textContent = '松手乘风，持续向一侧转弯可盘旋'
  else if (riding) hint.textContent = '朝盘旋的海鸟飞，试着松开手'
  else if (flight.wind > 0) hint.textContent = '顺着这阵风，松开手也能爬升'
  else if (flight.passage) hint.textContent = '沿着风的方向，穿过石门'
  else if (overIsland)
    hint.textContent =
      flight.ringing < 0 ? '拉高一点，试着和黄风筝并肩飞' : '风铃还在响。去手记看看吧'
  else if (!dest) hint.textContent = '点击信封重读来信，或继续随风飞行'
  else if (flight.metGulls && flight.escort > 0) hint.textContent = '海鸥正在陪你飞'
  else if (invitation) hint.textContent = invitation
  else if (flight.mode === 'guide') hint.textContent = '正在领航，拖动或按方向键随时接管'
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
  const current = guideTarget(flight)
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
    skyApproach,
    sawLeap,
    away,
    homecoming,
    clouds,
    whales,
    balloons,
    island,
    ringing,
    kiteSeen,
    nearIsland,
    nightReturn,
    rising,
  } = flight
  const { phase, answerAt } = flight.companion
  const bellAge = flight.bellAge,
    returning = flight.returning,
    benchRun = flight.benchRun,
    sight = sightseeing(flight),
    near = nearBench(flight)
  advanceFlight(flight, dt, pilot.turn(), pilot.lift(), pilot.slow())
  if (flight.bellAge >= 0 && (bellAge < 0 || flight.bellAge < bellAge))
    sound.pier(
      (pierBell.x - flight.x) * Math.cos(flight.heading) +
        (pierBell.z - flight.z) * Math.sin(flight.heading),
    )
  if (returning) time.set(returnHour(flight.returnTime), true)
  observeLight(flight, lighting(time.clock.hour), dt)
  if (
    sight !== sightseeing(flight) ||
    skyApproach !== flight.skyApproach ||
    sawLeap !== flight.sawLeap ||
    phase !== flight.companion.phase ||
    answerAt !== flight.companion.answerAt ||
    benchRun !== flight.benchRun ||
    near !== nearBench(flight) ||
    rising !== flight.rising ||
    (shot === windView && flight.clock >= 14 && flight.clock - dt < 14) ||
    nearIsland !== flight.nearIsland ||
    nightReturn !== flight.nightReturn ||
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
  if (phase === 'joining' && flight.companion.phase === 'beside') sound.chime(10)
  if (answerAt < 0 && flight.companion.answerAt >= 0) sound.chime(11)
  if (!wind && flight.wind > 0) sound.chime(6)
  if (breach < 0 && flight.breach >= 0) sound.chime(7)
  if (!escort && flight.escort > 0) {
    sound.chime(1)
    if (visible) notice('看，海鸥追上来了。')
  }
  if (firstFlight) {
    showHandoff(visible && welcomeFlight(flight, firstFlight) && !get('notice').textContent)
    if (flight.clock >= 9 || flight.mode === 'guide' || flight.course !== 'bay') firstFlight = false
  }
  if (homecoming !== flight.homecoming) {
    sound.chime(3)
    syncLetter()
    letter = returnLetter(flight, letter)
    setLetter()
    storeLetter()
    refreshFlight()
    if (visible && flight.course === 'bay') readLetter()
    else if (visible) notice('信已放进右上角的信封。')
  } else if (visited !== flight.visited && flight.course === 'bay') {
    sound.chime(flight.visited)
    if (visible) notice(route[visited].memory)
  }
  if ((!balloons && flight.balloons) || (!whales && flight.whales) || (!clouds && flight.clouds)) {
    sound.chime(flight.whales && !whales ? 4 : flight.balloons && !balloons ? 5 : 0)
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
  clearControls()
  navigate(flight, course)
  refreshFlight()
  if (paused) actions.pause()
}

function startFilm() {
  if (film.active || flying() || reading() || shot !== 0 || !bay || bay.rig.active) return
  time.close()
  clearControls()
  notice('')
  if (world.classList.contains('quiet')) hide()
  film.start()
}

function startEnding() {
  const page = letter && previousPage(letter)
  if (!page || !essay.dialog.open || !bay || lost) return
  essay.dialog.close()
  clearControls()
  notice('')
  film.start(page, flying())
}

function finishFilm(exit: 'return' | 'fly' | 'complete' = 'return') {
  if (!film.active) return
  const page = film.page
  film.stop(exit === 'complete')
  last = 0
  bay?.setHour(time.clock.hour)
  if (!lost) bay?.draw(elapsed, 0, flight, true)
  if (page && exit === 'return' && !lost) {
    essay.open(page, true)
    get('ending').focus()
  } else if (exit === 'fly' && page) {
    if (!flying()) {
      returnToPost()
      launch()
    } else if (paused) actions.pause()
    else request()
  } else if (exit === 'fly') launch()
  else {
    get('summer').blur()
    request()
  }
}

function render(now: number) {
  raf = 0
  if (film.active) {
    const t = film.frame(now)
    if (t >= preludeSeconds) return finishFilm('complete')
    sound.filmFrame(t, !!film.page)
    if (film.page) {
      const take = closingTime(t, motion.matches)
      bay?.setHour(closingHour(take))
      bay?.draw(take, 0, flight, true, t, film.page.scene)
    } else {
      bay?.setHour(preludeHour(t, motion.matches))
      bay?.draw(motion.matches ? 0 : t, 0, flight, true, t)
    }
    if (film.running) request()
    return
  }
  const dt = last ? Math.min(0.08, (now - last) / 1000) : 0
  last = now
  const advancing = !pausedNow()
  if (advancing) {
    elapsed += dt
    if (!flight.returning) time.tick(dt)
    if (flying()) tick(dt)
  }
  sound.bay(flight, reading(), paused, time.clock.hour)
  const finished = byWindow && !flying() && advancing && watch.tick(dt, sound.knock)
  if (finished) refreshWindow()
  bay?.setWindow(journal.answered() || finished, watch.flash)
  const snap = pausedNow() && (motion.matches || now >= settle)
  bay?.setHour(time.clock.hour)
  const dialog = reading()
  bay?.draw(elapsed, dialog ? 0 : dt, flight, snap)
  if (finished) {
    const first = !journal.answered()
    journal.answer()
    if (!world.classList.contains('quiet'))
      notice(first ? '里面也敲了两下。值夜簿上多了一个勾。' : '这回，里面也敲了两下。')
  }
  if (bay && advancing) sound.bakery(dt, bay.kitchenVolume())
  if (flying() && advancing && bay) {
    if (!noticed && bay.seesWindow(flight)) {
      noticed = true
      refreshWindow()
    }
    const sawWave = flight.companion.sawWave
    bay.observePair(flight, dt)
    if (!sawWave && flight.companion.sawWave) refreshFlight()
    if (!flight.sawPier && bay.seesPier(flight)) flight.sawPier = true
    if (dt > 0 && !reading()) observeStory(dt)
    journal.record(flight)
  }
  if (!pausedNow() || !snap || (!dialog && bay?.rig.moving)) request()
}
function request() {
  if (!raf && bay && !document.hidden && !lost) raf = requestAnimationFrame(render)
}
function move() {
  settle = performance.now() + 1550
  request()
}
function updateShot(delta: number) {
  if (bay?.rig.active) actions.pause()
  if (delta || shot !== townView) doorstep = false
  if (delta || shot !== quayView) leaveWindow()
  const count =
    journal.foundIsland() || locationView === 'islet' ? shots.length : regularShots.length
  shot = (shot + delta + count) % count
  get('homeward').hidden = byWindow || shot !== quayView
  get('shot').textContent = shots[shot]
  get('launchText').textContent =
    shot === catView ? '掠过长椅' : shot >= windView ? '从这里起飞' : '乘风起飞'
  get('launch').title = get('launchText').textContent + ' · Enter'
  get('chapterName').textContent = doorstep
    ? '面包店门口'
    : shot >= windView
      ? shots[shot]
      : '初晴海湾'
  get('chapterTag').textContent =
    destinations.find((view) => view.id === shot)?.label ?? 'BAY OF FIRST LIGHT'
  if (byWindow) {
    get('chapterName').textContent = '守夜人的窗'
    get('chapterTag').textContent = 'THE NIGHT WATCH'
    get('shot').textContent = '归航灯塔'
    get('launchText').textContent = '从码头起飞'
    get('launch').title = '从码头起飞 · Enter'
  }
  get('steps').replaceChildren(
    ...shots.slice(0, count).map((_, i) => {
      const dash = document.createElement('i')
      if (shot === i) dash.className = 'current'
      return dash
    }),
  )
  refreshStory()
  bay?.setView(shot, doorstep)
  move()
}
function hide() {
  time.close()
  world.classList.toggle('quiet')
  if (world.classList.contains('quiet')) notice('轻点画面或按 H 恢复界面')
  else notice('')
}
function launch(withBoat = false) {
  if (flying()) return
  clearControls()
  noticed = false
  watch.stop()
  if (byWindow) arrivedAt = elapsed - 6
  const local = destinations.find((view) => view.id === shot)
  if (local) launchNear(flight, local.start)
  else enterFlight(flight, motion.matches)
  firstFlight = !local && shot === 0 && !delivered && !journal.departed() && !motion.matches
  if (withBoat && shot === quayView) {
    previousTime = { ...time.clock }
    time.close()
    time.set(returnHour(0), true)
    startReturn(flight)
  }
  flight.weatherOffset = elapsed - flight.clock
  bay?.rig.end()
  paused = false
  last = 0
  refreshPause()
  refreshFlight()
  // Start playback in this tap, without waiting on the SDK.
  const starting = mobileToy && !soundChosen && !filmMuted
  if (starting) void toggleSound(true)
  sound.phrase('takeoff', starting)
  request()
}
function back() {
  if (previousTime) {
    time.set(previousTime.hour, previousTime.running)
    bay?.setHour(previousTime.hour)
    previousTime = undefined
  }
  clearControls()
  Object.assign(flight, createFlight())
  notice('')
  refreshFlight()
  updateShot(0)
  bay?.draw(elapsed, 0, flight, true)
}

async function full() {
  if (toggleOrientation) {
    clearControls()
    return toggleOrientation()
  }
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
  summer: startFilm,
  ending: startEnding,
  holdFilm: film.hold,
  muteFilm() {
    film.mute()
    filmMuted = get('muteFilm').getAttribute('aria-pressed') === 'true'
  },
  leaveFilm: () => finishFilm(),
  flyNow: () => finishFilm('fly'),
  launch: () => launch(),
  homeward: () => launch(true),
  morning() {
    if (flying()) return
    time.close()
    time.set(beforeOpening(mail.place === 'boat'), true)
    if (paused) actions.pause()
    shot = townView
    doorstep = true
    updateShot(0)
    last = 0
  },
  back,
  hide,
  full,
  photo,
  book() {
    clearControls()
    notice('')
    time.close()
    get('revisit').textContent = flying()
      ? flight.nearIsland
        ? '继续飞行'
        : '领航回岛'
      : '去岛边观景'
    syncLetter()
    journal.open(letter)
    last = 0
  },
  bookLetter() {
    if (!journal.mayLeave()) return
    const stage = bookmark(letter, journal.unfolded())
    if (!stage) return
    journal.dialog.close()
    if (stage === 'reply') readLetter(true)
    else openEssay(stage === 'back')
  },
  revisit() {
    if (!journal.mayLeave()) return
    if (journal.atPost()) {
      journal.dialog.close()
      if (letter && previousPage(letter)) openEssay()
      else notice('在灯塔的信里留下一句回信，就能再展开作文。')
      return
    }
    if (journal.atWindow()) {
      journal.dialog.close()
      visitWindow()
      return
    }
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
  keeper() {
    if (byWindow && !flying()) readLog()
    else visitWindow()
  },
  leaveLog: () => logbook.close(),
  knock() {
    if (!logbook.open || !byWindow || watch.active) return
    logbook.close()
    if (paused) actions.pause()
    if (lighting(time.clock.hour).night < 0.7) time.set(22, false)
    arrivedAt = elapsed - 6
    watch.start()
    refreshWindow()
    updateShot(0)
    last = 0
    request()
  },
  story: openStory,
  accept: acceptMail,
  fold: () => story.dialog.close(),
  later() {
    if (story.reverse) story.read(mail.place, true)
    else story.dialog.close()
  },
  letter: readLetter,
  unfold: openEssay,
  closeEssay: () => essay.dialog.close(),
  turnPage() {
    sound.paper()
    if (!essay.turn() || journal.unfolded()) return
    bay?.showSquares(true)
    bay?.draw(elapsed, 0, flight, true)
    journal.answer('wednesday')
    updatePaper()
  },
  paperFlight() {
    essay.dialog.close()
    sound.paper()
    if (flying()) return
    returnToPost()
    launch()
  },
  arch: () => choose('arch'),
  sky: () => choose('sky'),
  ocean: () => choose('ocean'),
  bayRoute: () => choose('bay'),
  bench() {
    if (!nearBench(flight) || flight.benchRun || flight.returning || paused) return
    clearControls()
    requestPass(flight)
    refreshFlight()
  },
  guide() {
    toggleGuide(flight)
    clearControls()
    refreshFlight()
    if (paused) actions.pause()
  },
  slow() {
    pilot.toggleSlow()
    if (pilot.slow() && !flight.benchRun && !flight.returning) flight.mode = 'manual'
    refreshSlow()
    refreshFlight()
  },
  orbit() {
    if (!bay) return
    if (!paused) actions.pause()
    if (!bay.rig.active) {
      bay.framePhoto(flight)
      refreshPause()
    }
    bay.rig.toggle()
    refreshOrbit()
    last = 0
    request()
  },
  pause() {
    paused = !paused
    if (paused) bay?.framePhoto(flight)
    else bay?.rig.end()
    clearControls()
    refreshPause()
    settle = 0
    last = 0
    request()
  },
  prev: () => updateShot(-1),
  next: () => updateShot(1),
  home: () => updateShot(0),
  sound: () => void toggleSound(false),
}
async function toggleSound(takeoff: boolean) {
  soundChosen = true
  try {
    const active = await sound.toggle(takeoff)
    button('sound', active, active ? '关闭声音' : '开启声音', 'M')
    if (active) sound.bay(flight, reading(), paused, time.clock.hour)
  } catch {
    button('sound', false, '开启声音', 'M')
    notice('声音未开启，请轻点喇叭重试')
  }
}

function controls() {
  // Some WebViews require a fresh gesture after switching apps or locking the screen.
  window.addEventListener('pointerup', (event) => {
    if (event.target instanceof Element && event.target.closest('#sound, #muteFilm')) return
    sound.retry()
  }, { signal: on, capture: true })
  for (const [id, fn] of Object.entries(actions))
    get(id).addEventListener(
      'click',
      (e) => {
        if (e.detail > 0) get(id).blur()
        fn()
      },
      { signal: on },
    )
  jumpReply.addEventListener(
    'click',
    () => {
      replyBox.open = true
      reply.focus({ preventScroll: true })
      postcard.scrollTop = postcard.scrollHeight
    },
    { signal: on },
  )
  undoReply.addEventListener('click', () => {
    replySubmission.reset()
    reply.value = letter?.reply ?? ''
    updateReply()
  }, { signal: on })
  reply.addEventListener('input', updateReply, { signal: on })
  get('mailForm').addEventListener(
    'submit',
    async (event) => {
      if (!letter) return
      event.preventDefault()
      const saved = letter.reply
      const text = reply.value.trim().slice(0, 60)
      const toPost = event.submitter === get('toPost')
      if (hosted && text !== saved && !(await replySubmission.approve(text))) return
      syncLetter()
      if (text !== saved && letter) {
        letter = withReply(letter, text, journal.answered())
        storeLetter()
        updatePaper()
        if (letter.reply) sound.phrase('reply')
        if (letter.reply && !flying() && shot === 0 && !toPost)
          bay?.liftWing(elapsed)
      }
      postcard.close()
      if (toPost) {
        returnToPost()
        bay?.liftWing(elapsed)
        sound.paper()
        notice(temporaryLetter ? '回信仅本次有效。点红纸飞机展开作文。' : '点一下红纸飞机，展开作文。')
      } else if (!temporaryLetter && text && text !== saved)
        notice('回信收好了。打开手记，就能展开作文。')
    },
    { signal: on },
  )
  window.addEventListener(
    'storage',
    (event) => {
      if (event.key === letterKey && !reading()) {
        syncLetter()
        request()
      }
      if (reading() || !mail.changed(event.key)) return
      mail.load()
      refreshStory()
      request()
    },
    { signal: on },
  )
  for (const dialog of [postcard, journal.dialog, story.dialog, logbook, essay.dialog]) {
    dialog.addEventListener('beforetoggle', () => request(), { signal: on })
    dialog.addEventListener(
      'close',
      () => {
        if (!reading()) syncLetter()
        mail.load()
        refreshStory()
        last = 0
        request()
      },
      { signal: on },
    )
  }
  document.addEventListener(
    'fullscreenchange',
    () => {
      if (toggleOrientation) return
      const enabled = !!document.fullscreenElement
      button('full', enabled, enabled ? '退出全屏' : '全屏', 'F')
    },
    { signal: on },
  )
  const keys: Record<string, string> = {
    ArrowLeft: 'prev',
    ArrowRight: 'next',
    KeyM: 'sound',
    KeyC: 'summer',
    Space: 'pause',
    KeyO: 'orbit',
    KeyP: 'photo',
    KeyF: 'full',
    KeyH: 'hide',
    KeyR: 'home',
    KeyG: 'guide',
    KeyB: 'bench',
    KeyV: 'homeward',
    KeyN: 'morning',
    KeyK: 'keeper',
    KeyE: 'unfold',
    Digit1: 'sky',
    Digit2: 'ocean',
    Digit3: 'bayRoute',
    Digit4: 'arch',
    KeyJ: 'book',
    KeyL: 'story',
    Escape: 'back',
    Enter: 'launch',
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || reading()) return
      if (film.active) {
        if (e.repeat) return
        if (e.code === 'Enter' && e.target instanceof HTMLButtonElement) return
        if (e.code === 'Escape') finishFilm()
        else if (e.code === 'Enter') finishFilm('fly')
        else if (e.code === 'Space') film.hold()
        else if (e.code === 'KeyM') actions.muteFilm()
        else return
        e.preventDefault()
        return
      }
      if (time.handles(e)) return
      if (e.code === 'KeyT' && !e.repeat) {
        e.preventDefault()
        time.next()
        return
      }
      if (bay?.rig.active) {
        if (bay.rig.key(e.code, true)) {
          e.preventDefault()
          request()
          return
        }
        if (!e.repeat && e.code === 'Escape' && !world.classList.contains('quiet')) {
          actions.pause()
          return
        }
        if (!e.repeat && e.code === 'KeyR') {
          bay.rig.end()
          bay.draw(elapsed, 0, flight, true)
          bay.framePhoto(flight)
          refreshOrbit()
          return
        }
        if (
          e.code.startsWith('Arrow') ||
          e.code.startsWith('Digit') ||
          e.code === 'KeyG' ||
          (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement))
        )
          return
      }
      if (!paused && flying() && pilot.key(e.code, true)) {
        if (e.code.startsWith('Shift')) refreshSlow()
        // A quick tap can begin and end between animation frames.
        if (
          flight.mode !== 'manual' &&
          !((flight.benchRun || flight.returning) && e.code.startsWith('Shift'))
        ) {
          releaseReturn(flight)
          releasePass(flight)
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
  window.addEventListener(
    'keyup',
    (e) => {
      bay?.rig.key(e.code, false)
      pilot.key(e.code, false)
      if (e.code.startsWith('Shift')) refreshSlow()
    },
    { signal: on },
  )
  window.addEventListener('blur', () => clearControls(), { signal: on })
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      tap = pointers.size === 0 ? e : undefined
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, e)
      if (flying() && !paused) pilot.start(e)
    },
    { signal: on },
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const prev = pointers.get(e.pointerId)
      if (!prev) return
      if (flying() && !paused) {
        pilot.move(e)
        return
      }
      pointers.set(e.pointerId, e)
      if (pointers.size === 1) {
        const auto = bay?.rig.auto
        bay?.pan(e.clientX - prev.clientX, e.clientY - prev.clientY)
        if (auto) refreshOrbit()
      } else {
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
      const down = tap
      tap = undefined
      if (
        down?.pointerId === e.pointerId &&
        Math.hypot(down.clientX - e.clientX, down.clientY - e.clientY) < 5
      ) {
        if (world.classList.contains('quiet')) hide()
        else if (!get('unfold').hidden && !bay?.rig.active && bay?.hitPaper(e.offsetX, e.offsetY))
          openEssay()
        else if (!flying() && byWindow && !bay?.rig.active && bay?.hitWindow(e.offsetX, e.offsetY))
          readLog()
        else if (
          !flying() &&
          shot === catView &&
          !bay?.rig.active &&
          bay?.hitMail(e.offsetX, e.offsetY)
        )
          openStory()
      }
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
      if (!flying() || paused) {
        bay?.magnify(Math.exp(-e.deltaY * 0.001))
        move()
      }
    },
    { passive: false, signal: on },
  )
  window.addEventListener(
    'resize',
    () => {
      if (mobileToy) clearControls()
      checkReplyPosition()
      bay?.resize()
      move()
    },
    { signal: on },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (film.active) film.sync()
      else void sound.sync().catch(() => notice('轻点画面恢复声音'))
      clearControls()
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
      if (film.active) finishFilm()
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
    if (byWindow && !new URLSearchParams(location.search).has('time')) time.set(22, false)
    if (byWindow && paused) arrivedAt = -6
    bay = createBay(canvas, painting, motion)
    bay.resize()
    refreshStory()
    try {
      letter = parseLetter(localStorage.getItem(letterKey))
      if (letter || localStorage.getItem('wind-world.bay.letter.v1')) setLetter()
    } catch {
      /* Storage is optional. */
    }
    bay.setHour(time.clock.hour)
    bay.setView(shot, doorstep)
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
