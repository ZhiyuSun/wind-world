import type { Flight } from './flight.ts'

export function createCompanion() {
  return {
    phase: 'waiting' as 'waiting' | 'joining' | 'beside' | 'leaving' | 'gone',
    age: 0,
    exit: 0,
    holdFormation: false,
    slowTime: 0,
    answerAt: -1,
    visibleTime: 0,
    seen: false,
    sawWave: false,
    missedWave: false,
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    course: 0,
    speed: 0,
    pitch: 0,
    bank: 0,
  }
}

const damp = (a: number, b: number, rate: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-rate * dt))
const waveDuration = 1.86
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

// One crossing off the shoal per outing. Only the white plane is steered here.
export function advanceCompanion(
  f: Flight,
  dt: number,
  slow: boolean,
  floor: (x: number, z: number) => number,
) {
  const c = f.companion
  if (c.phase === 'gone') return
  const free =
    f.mode === 'manual' && !f.returning && !f.benchRun && !f.passage && !f.escort && !f.wind
  if (c.phase === 'waiting') {
    if (
      !free ||
      f.y < 6 ||
      f.y > 35 ||
      Math.abs(f.turn) > 0.32 ||
      Math.abs(f.pitch) > 0.32 ||
      Math.hypot(f.x + 4, f.z + 58) > 15
    )
      return
    c.phase = 'joining'
    c.heading = c.course = f.heading
    c.speed = f.speed
  }
  c.age += dt
  if (c.phase !== 'leaving') {
    const limit = c.answerAt < 0 ? 9.6 : Math.max(13, c.answerAt + 4)
    if (
      !free ||
      (c.age < 2.8 && Math.abs(f.turn) > 0.58) ||
      Math.abs(wrap(f.heading - c.course)) > 0.66 ||
      Math.abs(f.pitch) > 0.56 ||
      (!c.holdFormation && c.age >= limit)
    ) {
      c.phase = 'leaving'
      c.course = c.heading
    }
  }
  if (c.phase === 'leaving') {
    c.exit += dt
    const u = Math.min(1, c.exit / 2.3)
    const turn = u * u * (3 - 2 * u)
    c.heading = c.course + 0.92 * turn
    c.bank = damp(c.bank, -0.5 * Math.sin(Math.PI * turn), 4, dt)
    c.pitch = damp(c.pitch, 0.32, 2, dt)
    c.speed = damp(c.speed, 13, 1.5, dt)
    c.x += Math.sin(c.heading) * c.speed * dt
    c.z -= Math.cos(c.heading) * c.speed * dt
    c.y = Math.max(floor(c.x, c.z) + 0.6, c.y + Math.sin(c.pitch) * c.speed * dt)
    if (c.exit >= 5) c.phase = 'gone'
    return
  }
  if (c.age >= 2.8) {
    c.phase = 'beside'
    c.slowTime = slow ? c.slowTime + dt : 0
    if (c.answerAt < 0 && c.slowTime >= 0.45) c.answerAt = c.age
  }
  // Glide in from the right. Carry a little speed past the red wing as it brakes.
  const join = 1 - Math.min(1, c.age / 2.8)
  const s = Math.sin(f.heading),
    h = Math.cos(f.heading)
  c.speed = damp(c.speed, f.speed, 2.1, dt)
  const side = 3.18 + 0.24 * Math.sin(c.age * 1.47) + 8.2 * join ** 2
  const ahead = 1.15 + 0.68 * Math.cos(c.age * 1.16) + 3.2 * join ** 2 + 0.38 * (c.speed - f.speed)
  c.x = f.x + side * h + ahead * s
  c.z = f.z + side * s - ahead * h
  c.y = Math.max(
    floor(c.x, c.z) + 0.6,
    f.y + 0.46 + 0.32 * Math.sin(c.age * 1.92) + 3.3 * join ** 2,
  )
  c.heading +=
    wrap(f.heading - 0.77 * join + 0.052 * Math.cos(c.age * 1.47) - c.heading) *
    (1 - Math.exp(-6 * dt))
  c.pitch = damp(c.pitch, f.pitch - 0.34 * join + 0.075 * Math.cos(c.age * 1.92), 4, dt)
  const wave = c.answerAt < 0 ? 0 : Math.min(1, (c.age - c.answerAt) / waveDuration)
  const dip = 0.52 * Math.sin(4 * Math.PI * wave) * Math.sin(Math.PI * wave)
  c.bank = damp(c.bank, f.bank * 0.7 + 0.54 * join + 0.14 * Math.sin(c.age * 2.54) + dip, 10, dt)
}

// Seen through the live camera, never inferred from distance to the shoal.
export function observePair(f: Flight, framed: boolean, dt: number) {
  const c = f.companion
  if (c.phase !== 'beside' || dt <= 0) return
  c.visibleTime = framed ? c.visibleTime + dt : 0
  if (c.visibleTime >= 0.48) c.seen = true
  if (c.answerAt < 0 || c.sawWave) return
  if (!framed) c.missedWave = true
  if (!c.missedWave && c.age - c.answerAt >= waveDuration && c.seen) c.sawWave = true
}
