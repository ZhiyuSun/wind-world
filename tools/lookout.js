import { createBay } from '../src/world/bay.ts'
import { whaleView } from '../src/world/views.ts'
import { locate, scenes, lengthSeconds, scoutFlight } from '../src/world/lookout.ts'
import { preludeSeconds } from '../src/world/prelude.ts'
import { renderSummer, scoreRate } from '../src/audio/summer.ts'
import { landing } from '../src/audio/landing.ts'
import { mixer } from '../src/audio/mix.ts'

const get = (id) => document.getElementById(id)
const canvas = document.querySelector('canvas')
const panel = get('panel'),
  notice = get('notice'),
  play = get('play'),
  sound = get('sound'),
  slider = get('time')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const stamp = (t) => '00:' + String(Math.floor(t)).padStart(2, '0')

// Start both musical phrases on one audio clock. No synthesis or allocation
// at the cut. The pilot's actual airspeed and altitude drive the wind.
function soundtrack() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const noise = ctx.createBuffer(2, ctx.sampleRate * 6, ctx.sampleRate)
  for (let i = 0; i < 2; i++) {
    const data = noise.getChannelData(i)
    for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1
  }
  const mix = mixer(ctx, master, noise)
  const buffer = ctx.createBuffer(2, scoreRate * lengthSeconds, scoreRate)
  for (const ending of [false, true]) {
    const song = renderSummer(ending)
    song.forEach((channel, i) =>
      buffer.copyToChannel(channel, i, ending ? scoreRate * preludeSeconds : 0),
    )
  }
  landing(buffer.getChannelData(0), buffer.getChannelData(1), scoreRate)
  let source
  let timer
  return {
    start(at) {
      clearTimeout(timer)
      source?.stop()
      source = ctx.createBufferSource()
      source.buffer = buffer
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0, ctx.currentTime)
      gain.gain.linearRampToValueAtTime(0.605, ctx.currentTime + 0.035)
      source.connect(gain).connect(master)
      master.gain.setTargetAtTime(0.65, ctx.currentTime, 0.06)
      source.start(0, at)
      void ctx.resume().catch(() => {})
    },
    frame(time, pilot, key) {
      if (key === 'dusk') mix.film(time - preludeSeconds, true)
      else if (pilot.mode !== 'ready') mix.bay(pilot, false, false)
      else mix.film(time % preludeSeconds, false)
    },
    stop() {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.025)
      source?.stop(ctx.currentTime + 0.15)
      clearTimeout(timer)
      timer = setTimeout(() => void ctx.suspend(), 200)
    },
    dispose() {
      clearTimeout(timer)
      void ctx.close()
    },
  }
}

async function init() {
  const sky = get('painting')
  await sky.decode()
  const bay = createBay(canvas, sky, reduced)
  const scout = scoutFlight()
  const buttons = scenes.map(({ title, start }) => {
    const button = document.createElement('button')
    button.textContent = title
    button.title = stamp(start) + '　' + title
    button.onclick = () => seek(start, running)
    document.querySelector('nav').append(button)
    return button
  })
  const params = new URLSearchParams(location.search)
  let time = locate(Number(params.get('t'))).time
  let running = false,
    audible = true,
    epoch = 0,
    handle = 0,
    audio,
    current = -1
  let scrubbing = false,
    resume = false,
    lost = false
  const clock = () => Math.min(lengthSeconds, (performance.now() - epoch) / 1000)
  function draw() {
    const { key, index, pilot, worldTime, film, hour, heading } = scout(time, reduced.matches)
    if (current !== index) {
      current = index
      bay.setView(key === 'whale' ? whaleView : 0)
      get('counter').textContent = String(index + 1).padStart(2, '0')
      get('scene').textContent = scenes[index].title
      buttons.forEach((button, i) => button.setAttribute('aria-current', String(i === index)))
    }
    bay.setHour(hour)
    bay.draw(worldTime, 0, pilot, true, film, undefined, heading)
    if (running && audible) audio?.frame(time, pilot, key)
    get('now').textContent = stamp(time)
    slider.value = String(time)
    slider.style.setProperty('--progress', (time / lengthSeconds) * 100 + '%')
    slider.setAttribute('aria-valuetext', stamp(time) + ' ' + scenes[index].title)
  }
  function tick() {
    time = clock()
    if (time >= lengthSeconds) return seek(lengthSeconds, false)
    draw()
    handle = requestAnimationFrame(tick)
  }
  function seek(to, run) {
    cancelAnimationFrame(handle)
    time = locate(to).time
    running = run && time < lengthSeconds && !document.hidden && !lost
    if (running && audible) {
      try {
        audio ??= soundtrack()
        audio.start(time)
      } catch (error) {
        console.warn('原声暂不可用', error)
        audible = false
      }
    } else audio?.stop()
    epoch = performance.now() - time * 1000
    sound.setAttribute('aria-pressed', String(audible))
    sound.setAttribute('aria-label', audible ? '关闭原声' : '开启原声')
    sound.querySelector('span').textContent = audible ? '原声' : '静音'
    play.classList.toggle('playing', running)
    play.querySelector('span').textContent = running
      ? '暂停'
      : time >= lengthSeconds
        ? '重播'
        : time === 0
          ? '播放'
          : '继续'
    if (!running && !scrubbing && !lost) panel.hidden = false
    if (!lost) draw()
    if (running) handle = requestAnimationFrame(tick)
  }
  function toggle() {
    if (running) seek(clock(), false)
    else seek(time >= lengthSeconds ? 0 : time, true)
  }
  function mute() {
    audible = !audible
    seek(running ? clock() : time, running)
  }
  function resize() {
    if (lost) return
    bay.resize()
    draw()
  }
  function show() {
    panel.hidden = false
  }
  function clean() {
    panel.hidden = true
  }
  function endScrub() {
    if (!scrubbing) return
    scrubbing = false
    seek(Number(slider.value), resume)
  }
  play.onclick = () => {
    toggle()
    if (running) clean()
  }
  sound.onclick = mute
  get('hide').onclick = clean
  canvas.onclick = () => (panel.hidden ? show() : play.click())
  slider.onpointerdown = (e) => {
    slider.setPointerCapture(e.pointerId)
    scrubbing = true
    resume = running
    if (running) seek(time, false)
  }
  slider.oninput = () => seek(Number(slider.value), running)
  slider.onlostpointercapture = endScrub
  slider.onpointercancel = endScrub
  window.addEventListener('pointerup', endScrub)
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey || lost || e.repeat) return
    const code = e.code
    if (code === 'Space') toggle()
    else if (code === 'KeyM') mute()
    else if (code === 'Escape') show()
    else if (code === 'KeyH') panel.hidden ? show() : clean()
    else if (code === 'ArrowLeft' || code === 'ArrowRight') {
      const next = Math.min(
        scenes.length - 1,
        Math.max(0, current + (code === 'ArrowRight' ? 1 : -1)),
      )
      seek(scenes[next].start, running)
    } else return
    e.preventDefault()
  })
  function pause() {
    scrubbing = false
    if (running) seek(clock(), false)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  window.addEventListener('resize', resize)
  reduced.addEventListener('change', resize)
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    lost = true
    pause()
    panel.hidden = true
    notice.textContent = '画面暂时中断，正在恢复…'
    notice.hidden = false
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    resize()
    notice.hidden = true
    show()
  })
  window.addEventListener('pagehide', (e) => {
    pause()
    if (!e.persisted) {
      audio?.dispose()
      bay.dispose()
    }
  })
  slider.max = String(lengthSeconds)
  get('duration').textContent = stamp(lengthSeconds)
  bay.resize()
  seek(time, false)
  notice.hidden = true
  sky.hidden = true
}
init().catch((error) => {
  notice.textContent = '海湾没能打开，请在支持 WebGL 2 的浏览器中刷新重试。'
  notice.hidden = false
  console.error(error)
})
