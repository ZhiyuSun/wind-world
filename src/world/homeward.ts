import { MathUtils } from 'three'
import { harbourOrigin } from './bench.ts'
import { daySeconds, wrapHour } from './daylight.ts'
import type { Flight } from './flight.ts'

const smooth = MathUtils.smoothstep
export const returnStart = 17 + 4 / 60
export const returnDuration = 16
export const returnHour = (seconds: number) => returnStart + (seconds * 24) / daySeconds

export function passage(hour: number) {
  const h = wrapHour(hour)
  return smooth(h, 6.14, 7.25) * (1 - smooth(h, 16.51, 17.83))
}

// Bend parallel to the pier before tying up. The derivative provides the
// bow direction, including at rest where the time derivative vanishes.
export const hullX = (d: number) => harbourOrigin.x + 37 + d * (43 + 28 * Math.exp(-10 * d))
export const hullZ = (d: number) => harbourOrigin.z + 10.08 + 74 * d * (1 - Math.exp(-10 * d))
export function hullYaw(h: number, d: number) {
  const k = (1 - 10 * d) * Math.exp(-10 * d)
  const reverse = (1 - smooth(wrapHour(h), 11, 13)) * smooth(d, 0.09, 0.36)
  return Math.PI * (1 - reverse) - Math.atan2(74 * (1 - k), 43 + 28 * k)
}
export function wakeStrength(h: number) {
  return Math.min(1, Math.abs(passage(h + 0.001) - passage(h - 0.001)) / 0.00225)
}

// Start aft, follow the wake, then climb across the end of
// the pier. The clock and the flight use the same elapsed seconds.
function track(f: Flight, t: number) {
  const d = passage(returnHour(t))
  const turn = smooth(t, 1, 11)
  const exit = Math.max(0, t - 9)
  f.x = hullX(d) + 0.35 + 5.4 * turn + 0.095 * exit * exit
  f.z = hullZ(d) + 7.4 - 1.8 * turn - 0.39 * exit * exit
  f.y = 2.8 + 6.5 * smooth(t, 3.9, 10.7) + 0.18 * Math.cos(0.95 * t)
}

export function startReturn(f: Flight) {
  f.mode = 'guide'
  f.returning = true
  f.returnMix = 1
  f.returnTime = 0
  track(f, 0)
  f.heading = -0.52
  f.speed = 6.3
}

export function releaseReturn(f: Flight) {
  if (!f.returning) return
  f.returning = false
  f.mode = 'manual'
}

export function flyReturn(f: Flight, dt: number, slow: boolean) {
  const x = f.x,
    y = f.y,
    z = f.z
  const pace = slow ? 0.48 : 1
  const t = Math.min(returnDuration, f.returnTime + dt * pace)
  const step = (t - f.returnTime) / pace
  f.returnTime = t
  track(f, t)
  const heading = Math.atan2(f.x - x, z - f.z)
  const delta = heading - f.heading
  const turn = MathUtils.clamp(Math.atan2(Math.sin(delta), Math.cos(delta)) / dt, -1, 1)
  const blend = 1 - Math.exp(-dt * 4)
  f.turn += (turn - f.turn) * blend
  f.bank += (-0.48 * f.turn - f.bank) * blend
  f.heading = heading
  f.speed = Math.hypot(f.x - x, f.z - z) / step
  f.pitch += (Math.atan2(f.y - y, f.speed * dt) - f.pitch) * blend
  f.returnMix = 1 - smooth(t, 11.7, returnDuration)
  if (t >= returnDuration - 1e-8) releaseReturn(f)
}
