import { clockLabel, createClock, minuteOfDay, stops, tickClock } from '../world/daylight.ts'
import './time.css'

export function timePanel(signal: AbortSignal, repaint: () => void) {
  const clock = createClock(new URLSearchParams(location.search).get('time'))
  const toggle = document.getElementById('timeButton')!
  const panel = document.getElementById('hours')!
  const readout = document.getElementById('readout')!
  const display = document.getElementById('watch')!
  const doorClock = document.getElementById('doorClock')!
  const dial = document.getElementById('dial') as HTMLInputElement
  const flow = document.getElementById('flow')!
  const presets = document.getElementById('presets')!
  const buttons = stops.map(({ hour, title }) => {
    const b = document.createElement('button')
    b.textContent = title
    b.addEventListener('click', () => pick(hour), { signal })
    return b
  })
  presets.replaceChildren(...buttons)
  let lastMinute = -1
  function sync() {
    const minute = minuteOfDay(clock.hour)
    if (lastMinute === minute) return
    lastMinute = minute
    const label = clockLabel(clock.hour)
    display.textContent = readout.textContent = doorClock.textContent = label
    toggle.title = '海湾时间 ' + label + ' · T 切换时段'
    dial.value = String(minute)
    dial.setAttribute('aria-valuetext', label)
    flow.setAttribute('aria-pressed', String(clock.running))
    buttons.forEach((b, i) =>
      b.setAttribute('aria-pressed', String(!clock.running && minuteOfDay(stops[i].hour) === minute)),
    )
  }
  function pick(hour: number) {
    clock.hour = hour
    clock.running = false
    lastMinute = -1
    sync()
    repaint()
  }
  function close() {
    panel.hidden = true
    toggle.setAttribute('aria-expanded', 'false')
  }
  function next() {
    const stop = stops.find((s) => s.hour > clock.hour + 0.02) ?? stops[0]
    pick(stop.hour)
    close()
  }
  toggle.addEventListener(
    'click',
    () => {
      if (!panel.hidden) return close()
      panel.hidden = false
      toggle.setAttribute('aria-expanded', 'true')
    },
    { signal },
  )
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!panel.hidden && !panel.contains(e.target as Node) && !toggle.contains(e.target as Node))
        close()
    },
    { signal },
  )
  dial.addEventListener('input', () => pick(dial.valueAsNumber / 60), { signal })
  flow.addEventListener(
    'click',
    () => {
      clock.running = !clock.running
      lastMinute = -1
      sync()
      repaint()
    },
    { signal },
  )
  sync()
  return {
    clock,
    set(hour: number, running: boolean) {
      if (clock.running !== running) lastMinute = -1
      clock.hour = hour
      clock.running = running
      sync()
    },
    tick(dt: number) {
      tickClock(clock, dt)
      sync()
    },
    close,
    next,
    handles(e: KeyboardEvent) {
      if (panel.hidden) return false
      if (e.code === 'Escape') {
        e.preventDefault()
        close()
        toggle.focus()
        return true
      }
      if (e.target === dial && (e.code.startsWith('Arrow') || e.code === 'Home' || e.code === 'End'))
        return true
      if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) close()
      return false
    },
  }
}
