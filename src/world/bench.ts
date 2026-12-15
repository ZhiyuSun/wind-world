import type { Flight } from './flight.ts'

// Local coordinates shared by the town model, camera and flight path.
export const seat = { x: 15.74, z: 18.36, y: 5.74 }
export const harbourOrigin = { x: -51, z: -18 }
export const bench = { x: harbourOrigin.x + seat.x, z: harbourOrigin.z + seat.z }
export const approach = { x: bench.x - 3, z: bench.z + 24, height: 10, name: '面包店外海' }
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
export const nearBench = (f: Flight) =>
  f.mode !== 'ready' && f.y < 48 && !f.passage && Math.hypot(f.x - bench.x, f.z - bench.z) < 68

// Cut a low channel on the seaward side only. Rise before the shop, tree,
// stair rail and western house. The other islands still use their own floors.
export function townFloor(x: number, z: number) {
  const a = x - harbourOrigin.x,
    b = z - harbourOrigin.z
  const r = Math.hypot(a, b)
  const island = Math.max(33 - Math.max(0, r - 7) * 0.72, 24 - Math.max(0, r - 22) * 0.75)
  const side = x - bench.x,
    sea = z - bench.z
  if (sea < -12 || island <= 5.52) return island
  const slope = Math.max(0, 2.48 - sea) * 2.0
  const west = Math.max(0, -side - 3.45 - Math.max(0, sea - 3) * 0.64) * 1.99
  // The neighbour's gable to the left of the path overhangs the slope.
  const roof = 12.65 - 2.08 * Math.max(0, a - 10.1) - 1.55 * Math.max(0, b - 21.6)
  const east = Math.max(0, side - 10 - Math.max(0, sea - 3) * 0.62) * 1.25
  return Math.min(island, Math.max(roof, 5.52 + slope + west + east))
}

export type Approach = { x: number; y: number; z: number; dx: number; dz: number; duration: number }
export function requestPass(f: Flight) {
  if (!nearBench(f) || f.benchRun) return
  f.benchRun = 'approach'
  f.mode = 'guide'
  f.course = 'bay'
  f.archApproach = false
  f.benchIn = null
}
export function releasePass(f: Flight) {
  if (!f.benchRun) return
  f.benchRun = ''
  f.mode = 'manual'
  f.benchIn = null
}

const startX = -2.16,
  height = seat.y + 0.32
export const passOffset = 3.12
export function startPass(f: Flight, direct = false) {
  f.benchRun = 'pass'
  f.mode = 'guide'
  f.benchTime = 0
  if (direct) {
    f.benchIn = null
    f.benchMix = 1
    f.x = bench.x + startX
    f.y = height
    f.z = bench.z + passOffset
    f.speed = 0.79
    f.heading = Math.PI / 2
  } else {
    // Match the arriving velocity, then turn onto a tangent along the steps.
    const duration = Math.max(5.6, (f.y - height) / 3.2)
    const tangent = Math.min(11, (duration * f.speed) / 3)
    f.benchIn = {
      x: f.x,
      y: f.y,
      z: f.z,
      dx: Math.max(bench.x - 5 - f.x, tangent * Math.sin(f.heading)),
      dz: -tangent * Math.cos(f.heading),
      duration,
    }
  }
}
function cubic(a: number, b: number, c: number, d: number, t: number) {
  const u = 1 - t
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
}
export function flyPass(f: Flight, dt: number, slow: boolean) {
  const entry = f.benchIn
  const oldX = f.x,
    oldY = f.y,
    oldZ = f.z
  const pace = slow ? 0.48 : 1
  f.benchTime += dt * pace
  const t = f.benchTime - (entry?.duration ?? 0)
  if (entry && t < 0) {
    const u = f.benchTime / entry.duration
    f.x = cubic(
      entry.x,
      entry.x + entry.dx,
      bench.x + startX - Math.min(1.45, (entry.duration * 0.79) / 3),
      bench.x + startX,
      u,
    )
    f.z = cubic(
      entry.z,
      Math.max(bench.z + 13, entry.z + entry.dz),
      bench.z + passOffset,
      bench.z + passOffset,
      u,
    )
    f.y = cubic(entry.y, entry.y, height, height, u)
    f.y = Math.max(f.y, townFloor(f.x, f.z) + 0.18)
    f.benchMix = clamp((u - 0.24) / 0.68, 0, 1)
    f.benchMix = f.benchMix * f.benchMix * (3 - 2 * f.benchMix)
  } else {
    // Reach the front of the bench in four seconds. Coast past the cat,
    // then climb gently to the sea, returning the controls to the pilot.
    const exit = Math.max(0, t - 6)
    f.x = bench.x + startX + 0.51 * t + 0.56 * (1 - Math.exp(-t * 0.5)) + 0.45 * exit * exit
    f.z = bench.z + passOffset + 0.255 * exit * exit
    f.y = height + 0.135 * exit * exit
    const back = clamp(exit / 3.4, 0, 1)
    f.benchMix = 1 - back * back * (3 - 2 * back)
  }
  const h = Math.atan2(f.x - oldX, oldZ - f.z)
  const delta = h - f.heading
  const turn = clamp(Math.atan2(Math.sin(delta), Math.cos(delta)) / dt, -1, 1)
  const blend = 1 - Math.exp(-dt * 5)
  f.turn += (turn - f.turn) * blend
  f.bank += (-0.42 * f.turn - f.bank) * blend
  f.heading = h
  f.speed = Math.hypot(f.x - oldX, f.z - oldZ) / dt
  f.pitch += (Math.atan2(f.y - oldY, f.speed * dt) - f.pitch) * blend
  f.momentum = 0
  f.current = 0
  f.rising = false
  if (t >= 10 - 1e-8) releasePass(f)
}
