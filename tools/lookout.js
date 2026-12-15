import { createBay } from '../src/world/bay.ts'
import { whaleView } from '../src/world/views.ts'
import { locate, scenes, lengthSeconds, scoutFlight } from '../src/world/lookout.ts'
import { prepareLookout, soundtrack } from '../src/audio/lookoutPlayer.ts'

const get = (id) => document.getElementById(id)
const canvas = document.querySelector('canvas')
const panel = get('panel'),
  notice = get('notice'),
  play = get('play'),
  sound = get('sound'),
  slider = get('time')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const stamp = (t) => '00:' + String(Math.floor(t)).padStart(2, '0')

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
    take,
    current = -1
  let scrubbing = false,
    resume = false,
    lost = false
  // Keep pictures on the sample clock, including right after a slow frame.
  // A browser can deny resume() or interrupt it indefinitely. If that happens
  // let the silent cut continue from the last frame and leave M available.
  function clock() {
    const wall = performance.now()
    if (audible && audio) {
      const seconds = audio.time()
      if (seconds !== undefined && (seconds > time || wall - epoch - time * 1000 < 750)) {
        if (seconds > time) epoch = wall - seconds * 1000
        return Math.min(lengthSeconds, seconds)
      }
      audible = false
      audio.stop()
      updateSound()
      epoch = wall - time * 1000
    }
    return Math.min(lengthSeconds, (wall - epoch) / 1000)
  }
  function updateSound() {
    sound.setAttribute('aria-pressed', String(audible))
    sound.setAttribute('aria-label', audible ? '关闭原声' : '开启原声')
    sound.querySelector('span').textContent = audible ? '原声' : '静音'
  }
  function draw() {
    const { key, index, pilot, worldTime, film, hour, shot } = scout(time, reduced.matches)
    if (current !== index) {
      current = index
      bay.setView(key === 'whale' ? whaleView : 0)
      get('counter').textContent = String(index + 1).padStart(2, '0')
      get('scene').textContent = scenes[index].title
      buttons.forEach((button, i) => button.setAttribute('aria-current', String(i === index)))
    }
    bay.setHour(hour)
    bay.draw(worldTime, 0, pilot, true, film, undefined, shot)
    get('now').textContent = stamp(time)
    slider.value = String(time)
    slider.style.setProperty('--progress', (time / lengthSeconds) * 100 + '%')
    slider.setAttribute('aria-valuetext', stamp(time) + ' ' + scenes[index].title)
  }
  function tick() {
    time = clock()
    if (time >= lengthSeconds) {
      const cleanFinish = panel.hidden
      seek(lengthSeconds, false)
      if (cleanFinish && !reduced.matches) panel.classList.add('finished')
      return
    }
    draw()
    handle = requestAnimationFrame(tick)
  }
  function seek(to, run) {
    cancelAnimationFrame(handle)
    panel.classList.remove('finished')
    time = locate(to).time
    running = run && time < lengthSeconds && !document.hidden && !lost
    if (running && audible) {
      try {
        audio ??= soundtrack((take ??= prepareLookout()))
        audio.start(time)
      } catch (error) {
        audio?.stop()
        console.warn('原声暂不可用', error)
        audible = false
      }
    } else audio?.stop()
    epoch = performance.now() - time * 1000
    updateSound()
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
    const at = running ? clock() : time
    audible = !audible
    seek(at, running)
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
    panel.classList.remove('finished')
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
  // Let the first frame paint before warming the take. If someone starts
  // immediately, seek() prepares the same buffer synchronously instead.
  window.requestIdleCallback?.(() => {
    if (!take && !running && audible && !document.hidden && typeof AudioBuffer !== 'undefined') {
      try {
        take = prepareLookout()
      } catch {
        /* Fall back to on-demand preparation. */
      }
    }
  })
}
init().catch((error) => {
  notice.textContent = '海湾没能打开，请在支持 WebGL 2 的浏览器中刷新重试。'
  notice.hidden = false
  console.error(error)
})
