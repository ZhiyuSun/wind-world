// Six minutes of unpaused play per circuit. The horizon crossings get a
// wider colour transition than the solar disc so there is time to linger.
export const daySeconds = 360
export const stops = [
  { key: 'dawn', title: '晨曦', hour: 6 + 23 / 60 },
  { key: 'day', title: '晴昼', hour: 12 },
  { key: 'sunset', title: '日落', hour: 17 + 40 / 60 },
  { key: 'night', title: '星夜', hour: 22 },
] as const
export const wrapHour = (h: number) => ((h % 24) + 24) % 24
export function createClock(key: string | null) {
  if (key === 'morning') return { hour: 7, running: false }
  const start = stops.find((s) => s.key === key)
  return { hour: start?.hour ?? 8.6, running: !start }
}
export type Clock = ReturnType<typeof createClock>
export function tickClock(clock: Clock, dt: number) {
  if (clock.running) clock.hour = wrapHour(clock.hour + (24 * dt) / daySeconds)
}
export const minuteOfDay = (hour: number) => Math.floor(wrapHour(hour) * 60 + 1e-8) % 1440
export function clockLabel(hour: number) {
  const minutes = minuteOfDay(hour)
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
}
const smooth = (min: number, max: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)))
  return t * t * (3 - 2 * t)
}
export function lighting(hour: number) {
  const h = wrapHour(hour)
  const altitude = 6 - Math.abs(h - 12)
  const evening = h > 12
  const night = 1 - smooth(-1.68, 0.03, altitude)
  const gold = 1 - smooth(0.34, 2.83, altitude)
  const sunY = 0.172 * altitude
  const sunAz = evening ? 0.15 + (h - 18) * 0.066 : -0.18 + (h - 6) * 0.058
  const moonPhase = (h + 6) % 24
  const moonY = 0.06 + 0.18 * Math.sin((moonPhase / 12) * Math.PI)
  const moonAz = 0.12 - 0.042 * (moonPhase - 4)
  return {
    hour: h,
    evening,
    night,
    gold,
    sunY,
    sunAz,
    moonAz,
    moonY,
    lamps: 1 - smooth(-0.4, 0.68, altitude),
  }
}
export type Lighting = ReturnType<typeof lighting>
