import { createBay as rc2 } from './rc2.js'
import { createBay as rc3 } from '../src/world/bay.ts'
import { createFlight } from '../src/world/flight.ts'
import { stops, clockLabel } from '../src/world/daylight.ts'
import { townView, quayView, catView, whaleView } from '../src/world/views.ts'
import { scenes, scoutFlight } from '../src/world/lookout.ts'

const el = (id) => document.getElementById(id)
const split = el('split'),
  scene = el('scene'),
  notice = document.querySelector('aside')
const cuts = [...document.querySelectorAll('[data-cut]')]
const homes = {
  town: townView,
  quay: quayView,
  bakery: townView,
  cat: catView,
  roofs: 0,
  panorama: 0,
}
const stamp = (t) => '00:' + String(t).padStart(2, '0')
// These are the same pilot and camera clocks as the real-time preview.
// No animation loop or access to the player's journal is needed.
const frames = [2, 6, 10, 14, 18, 23, 31, 37, 46]
scenes.forEach(({ title }, i) =>
  el('film').append(new Option(stamp(frames[i]) + '　' + title, String(i))),
)
const params = new URLSearchParams(location.search)
if ([...scene.options].some((o) => o.value === params.get('view'))) scene.value = params.get('view')
let hour = stops.find((s) => s.key === params.get('time'))?.hour ?? stops[2].hour
const times = stops.map(({ title, hour: h }) => {
  const b = document.createElement('button')
  b.textContent = title
  b.title = clockLabel(h)
  b.onclick = () => {
    hour = h
    draw()
  }
  el('hours').append(b)
  return b
})
function wipe() {
  const x = Number(split.value)
  document.documentElement.style.setProperty('--seam', x + '%')
  el('old').hidden = x < 17
  el('new').hidden = x > 83
  el('bar').hidden = x === 0 || x === 100
  split.setAttribute('aria-valuetext', '原版 ' + x + '%，新版 ' + (100 - x) + '%')
  cuts.forEach((b) =>
    b.setAttribute('aria-pressed', String(+b.dataset.cut === (x === 0 || x === 100 ? x : 50))),
  )
}
cuts.forEach(
  (b) =>
    (b.onclick = () => {
      split.value = b.dataset.cut
      wipe()
    }),
)
split.oninput = wipe
wipe()
const bays = []
const scout = scoutFlight()
const flight = createFlight()
function draw() {
  const id = scene.value
  const movie = frames[Number(id)]
  const shot = movie === undefined ? undefined : scout(movie)
  el('hours').hidden = !!shot
  el('stamp').hidden = !shot
  if (shot) el('stamp').textContent = '宣传片定帧　·　海湾时间 ' + clockLabel(shot.hour)
  times.forEach((b, i) => b.setAttribute('aria-pressed', String(stops[i].hour === hour)))
  for (const bay of bays) {
    if (shot) {
      bay.setView(shot.key === 'whale' ? whaleView : 0)
      bay.setHour(shot.hour)
      bay.draw(shot.worldTime, 0, shot.pilot, true, shot.film, undefined, shot.shot)
    } else {
      bay.setView(homes[id], id === 'bakery')
      bay.setHour(hour)
      const camera =
        id === 'panorama' ? { nightAge: 2.5, heading: 0, lift: 1, trails: 1 } : undefined
      bay.draw(3, 0, flight, true, id === 'roofs' ? 14.6 : -1, undefined, camera)
    }
  }
}
scene.onchange = draw
for (const [key, step] of [
  ['prev', -1],
  ['next', 1],
])
  el(key).onclick = () => {
    const length = scene.options.length
    scene.selectedIndex = (scene.selectedIndex + step + length) % length
    draw()
  }
async function load() {
  if (!rc2) {
    notice.textContent = '请运行 npm run compare，再打开 dist/BayLight.html 查看光影对比。'
    return
  }
  const sky = el('sky')
  let lost = false
  await sky.decode()
  for (const [id, make] of [
    ['before', rc2],
    ['after', rc3],
  ]) {
    const canvas = el(id)
    canvas.addEventListener('webglcontextlost', () => {
      lost = true
      notice.hidden = false
      notice.textContent = '绘图已中断，请刷新页面。'
    })
    bays.push(make(canvas, sky, { matches: false }))
  }
  new ResizeObserver(() => {
    if (lost) return
    bays.forEach((bay) => bay.resize())
    draw()
    notice.hidden = true
  }).observe(document.querySelector('main'))
}
load().catch((error) => {
  console.error(error)
  notice.textContent = '无法绘制海湾。请在支持 WebGL 2 的浏览器中打开。'
})
