// Metres, seconds, heading clockwise from -Z. Only horizontal distance is
// required for a visit, so a pilot may take the high route over the roofs.
export const route = [
  { name: '白帆浅滩', x: -4, z: -47, radius: 15, height: 6, memory: '白帆下，海鸟正顺着浪尖回家。' },
  { name: '风车岛', x: 63, z: -92, radius: 25, height: 22, memory: '风车转过一圈，远处的灯塔在等你。' },
  { name: '归航灯塔', x: -51, z: -18, radius: 31, height: 33, memory: '灯亮了。灯塔下有一封给你的信。' },
] as const
export const launch = { x: -24.4, y: 17.6, z: 27.4, heading: 1.04 }
export const introDuration = 6
export type Mode = 'ready' | 'intro' | 'manual' | 'guide'
export function createFlight() {
  return {
    ...launch,
    mode: 'ready' as Mode,
    clock: 0,
    speed: 0,
    bank: -0.19,
    pitch: 0,
    turn: 0,
    visited: 0,
    returning: false,
    skim: 0,
    escort: 0,
    metGulls: false,
  }
}
export type Flight = ReturnType<typeof createFlight>
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
const approach = (current: number, target: number, k: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-k * dt))
export function bearing(f: Flight, point: { x: number; z: number }) {
  return wrap(Math.atan2(point.x - f.x, f.z - point.z) - f.heading)
}
const home = { x: 0, z: -34 }
export function enterFlight(f: Flight, skip = false) {
  Object.assign(f, createFlight())
  f.mode = skip ? 'manual' : 'intro'
  if (skip) {
    f.clock = introDuration
    f.speed = 7
    f.heading += bearing(f, route[0])
  }
}
export function toggleGuide(f: Flight) {
  if (f.mode === 'ready' || f.visited === route.length) return
  f.mode = f.mode === 'guide' ? 'manual' : 'guide'
}

// Clearance ramps extend beyond the silhouettes, including the follow camera.
const obstacles = [
  [-51, -18, 33, 7, 0.72],
  [-51, -18, 24, 22, 0.75],
  [63, -92, 26, 12, 0.78],
  [63, -92, 15, 23, 0.76],
  [4.1, -6, 8.8, 3, 0.78],
  [-13.3, -23, 5, 2, 0.75],
  [-4, -47, 5, 2, 0.75],
  [17, -53, 5, 2, 0.75],
  [28, -36, 7, 3, 0.75],
  [-39, -68, 7, 3, 0.75],
]
export function clearance(x: number, z: number) {
  let floor = 1.35
  for (const [cx, cz, top, radius, slope] of obstacles) {
    const d = Math.hypot(x - cx, z - cz)
    floor = Math.max(floor, top - Math.max(0, d - radius) * slope)
  }
  return floor
}

function step(f: Flight, dt: number, steer: number, lift: number) {
  f.clock += dt
  if (steer || lift) f.mode = 'manual'
  if (f.mode === 'intro' && f.clock >= introDuration) f.mode = 'manual'
  const distance = Math.hypot(f.x - home.x, f.z - home.z)
  if (distance > 174) f.returning = true
  if (distance < 146) f.returning = false

  const waypoint = route[f.visited]
  const target = f.returning ? home : waypoint
  const guided = f.returning || f.mode !== 'manual'
  if (guided && target) {
    const angle = bearing(f, target)
    steer = clamp(angle * 1.65, -1, 1)
    if (f.mode === 'intro') steer = clamp(steer, -0.32, 0.32)
    const h = f.returning ? 14 : waypoint.height
    lift = clamp((h - f.y) * 0.12, -0.42, 0.72)
  }
  f.turn = approach(f.turn, steer * (f.returning ? 1.2 : 1.02), 4.4, dt)
  f.heading = wrap(f.heading + f.turn * dt)
  f.bank = approach(f.bank, -f.turn * 0.57, 5, dt)
  // Trading altitude for airspeed makes diving and pulling up feel distinct.
  const cruise = 7.5 - 2.3 * lift - 0.48 * Math.abs(f.turn)
  f.speed = approach(f.speed, cruise, f.clock < 2 ? 0.95 : 1.7, dt)
  f.x += Math.sin(f.heading) * f.speed * dt
  f.z -= Math.cos(f.heading) * f.speed * dt
  const floor = clearance(f.x, f.z)
  const water = floor < 1.4
  const rise = clamp((floor + (water ? 0.42 : 2.6) - f.y) * 0.32, 0, 0.84)
  const pitch = Math.max(lift * 0.58 - 0.028 + Math.sin(f.clock * 1.5) * 0.014, rise > 0 ? rise : -0.68)
  f.pitch = approach(f.pitch, pitch, 3.8, dt)
  f.y = clamp(f.y + f.speed * Math.sin(f.pitch) * dt, floor, 55)
  // A voluntary low pass calls two gulls. Climb to invite them back later.
  f.escort = Math.max(0, f.escort - dt)
  if (!guided && water && f.y < 4.5) {
    if (f.skim < 2) {
      f.skim += dt
      if (f.skim >= 2 && !f.escort) {
        f.escort = 12
        f.metGulls = true
      }
    }
  } else if (f.y > 6 || guided || !water || f.skim < 2) f.skim = 0
  if (waypoint && Math.hypot(f.x - waypoint.x, f.z - waypoint.z) < waypoint.radius) {
    f.visited++
    if (f.visited === route.length) f.mode = 'manual'
  }
}

export function advanceFlight(f: Flight, seconds: number, steer = 0, lift = 0) {
  if (f.mode === 'ready' || seconds <= 0) return
  const n = Math.ceil(seconds * 90)
  for (let i = 0; i < n; i++) step(f, seconds / n, clamp(steer, -1, 1), clamp(lift, -1, 1))
}
