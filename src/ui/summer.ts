import { closingLine, departure } from '../world/epilogue.ts'
import type { Essay } from '../world/wednesday.ts'
import { preludeClock, preludeSeconds, shotSeconds } from '../world/prelude.ts'
import './summer.css'

const get = (id: string) => document.getElementById(id)!
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const fade = (x: number) => {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}

export function cinema(
  mix: (seconds: number, playing: boolean, audible: boolean, ending: boolean) => void,
  request: () => void,
) {
  const overlay = get('cinema'),
    world = get('world')
  const matte = get('matte'),
    title = get('summerTitle'),
    dedication = get('dedication')
  const hold = get('holdFilm'),
    mute = get('muteFilm'),
    progress = get('filmProgress')
  const clock = preludeClock()
  const echo = get('echo'),
    after = get('afterSchool')
  let page: Essay | undefined
  let label = '序章'
  let paused = false,
    muted = false
  function sync(initial = false) {
    if (overlay.hidden) return
    const run = !paused && !document.hidden
    const now = performance.now()
    if (initial) clock.reset(now)
    clock.set(now, run)
    try {
      mix(clock.time(now), run, !muted && run, !!page)
    } catch {
      muted = true
      mix(clock.time(now), false, false, !!page)
    }
    // Preparing the first audio buffer can take a fraction of a beat.
    if (run && initial) clock.reset(performance.now())
    hold.setAttribute('aria-pressed', String(paused))
    hold.setAttribute('aria-label', (paused ? '继续' : '暂停') + label)
    mute.setAttribute('aria-pressed', String(muted))
    mute.setAttribute('aria-label', muted ? '打开' + label + '声音' : '静音')
    request()
  }
  return {
    get active() {
      return !overlay.hidden
    },
    get running() {
      return clock.running
    },
    sync,
    get page() {
      return page
    },
    start(essay?: Essay, airborne = false) {
      page = essay
      label = page ? '尾声' : '序章'
      title.hidden = dedication.hidden = !!page
      get('lastPage').hidden = !page
      get('echoLine').textContent = page?.line ?? ''
      get('promise').textContent = page ? closingLine(page.scene) : ''
      get('leaveFilm').title = page ? '回到作文背面 · Esc' : '回海风邮局 · Esc'
      get('leaveFilm').textContent = page ? '回作文' : '退出'
      get('flyLabel').textContent = airborne ? '继续飞行' : '乘风起飞'
      get('flyNow').title = airborne ? '继续飞行 · Enter' : '立即起飞 · Enter'
      overlay.setAttribute(
        'aria-label',
        page ? '下个星期三 · 有声尾声' : '把星期三折成飞机 · 有声序章',
      )
      paused = muted = false
      overlay.hidden = false
      world.classList.add('showing')
      matte.getAnimations().forEach((animation) => animation.cancel())
      sync(true)
      get('flyNow').focus({ preventScroll: true })
    },
    hold() {
      paused = !paused
      sync()
    },
    mute() {
      muted = !muted
      sync()
    },
    stop(completed: boolean) {
      clock.set(performance.now(), false)
      matte.style.opacity = '0'
      if (completed)
        matte.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, easing: 'ease-out' })
      overlay.hidden = true
      world.classList.remove('showing')
      mix(-1, false, false, !!page)
      page = undefined
      get('echoLine').textContent = ''
    },
    frame(now: number) {
      const t = clock.time(now)
      const cut =
        page && t > departure
          ? t - departure
          : Math.abs(t - Math.round(t / shotSeconds) * shotSeconds)
      const end = preludeSeconds - t
      matte.style.opacity = String(
        Math.max(1 - fade(t / 0.94), 1 - fade(cut / 0.28), 1 - fade(end / 0.58)),
      )
      if (page) {
        echo.style.opacity = String(fade((t - 0.48) / 0.74) * fade((5.94 - t) / 0.54))
        after.style.opacity = String(fade((t - 17.98) / 1.08) * fade((end - 0.37) / 0.86))
      } else {
        title.style.opacity = String(fade((t - 0.82) / 0.87) * fade((5.85 - t) / 0.84))
        dedication.style.opacity = String(fade((t - 19.18) / 1.07) * fade((end - 0.35) / 0.96))
      }
      progress.style.transform = 'scaleX(' + t / preludeSeconds + ')'
      return t
    },
  }
}
