import { reefAt, spacing } from './waters.ts'
// Metres, seconds, heading clockwise from -Z. Passes above the cloud deck
// do not trigger letters on the ground.
export const route = [
  { name: '白帆浅滩', x: -4, z: -47, radius: 15, height: 6, memory: '白帆下，海鸟正顺着浪尖回家。' },
  { name: '风车岛', x: 63, z: -92, radius: 25, height: 22, memory: '风车转过一圈，远处的灯塔在等你。' },
  { name: '归航灯塔', x: -51, z: -18, radius: 31, height: 33, memory: '灯亮了。灯塔下有一封给你的信。' },
] as const
export const excursions = {
  sky: { name: '云上邮船', x: 25, z: -224, height: 122, radius: 40 },
  ocean: { name: '鲸息海峡', x: 77, z: -446, height: 13, radius: 61 },
} as const
export type Course = 'bay' | keyof typeof excursions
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
    course: 'bay' as Course,
    clouds: false,
    balloons: false,
    skyFirst: false,
    whales: false,
    farthest: 0,
    homecoming: 0,
    away: false,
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

export function enterFlight(f: Flight, skip = false) {
  Object.assign(f, createFlight())
  f.mode = skip ? 'manual' : 'intro'
  if (skip) {
    f.clock = introDuration
    f.speed = 7
    f.heading += bearing(f, route[0])
  }
}
export function destination(f: Flight) {
  if (f.course !== 'bay') return excursions[f.course]
  return route[f.visited] ?? (f.away ? route[2] : undefined)
}
export function navigate(f: Flight, course: Course) {
  if (f.mode === 'ready') return
  f.course = course
  f.mode = destination(f) ? 'guide' : 'manual'
}
export function toggleGuide(f: Flight) {
  if (f.mode === 'ready' || !destination(f)) return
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
  if (Math.abs(x) > 100 || Math.abs(z) > 100) {
    const reef = reefAt(Math.round(x / spacing), Math.round(z / spacing))
    if (reef.present)
      floor = Math.max(
        floor,
        reef.scale * 17 - Math.max(0, Math.hypot(x - reef.x, z - reef.z) - reef.scale * 19) * 0.66,
      )
    floor = Math.max(
      floor,
      9.5 - Math.max(0, Math.hypot(x - excursions.ocean.x, z - excursions.ocean.z) - 35) * 0.55,
    )
  }
  return floor
}

function step(f: Flight, dt: number, steer: number, lift: number) {
  f.clock += dt
  if (steer || lift) f.mode = 'manual'
  if (f.mode === 'intro' && f.clock >= introDuration) f.mode = 'manual'
  const distance = Math.hypot(f.x, f.z + 34)
  const offshore = clamp((distance - 105) / 140, 0, 1)
  const high = clamp((f.y - 15) / 55, 0, 1)
  const waypoint = route[f.visited]
  const target = destination(f)
  const guided = f.mode !== 'manual'
  if (guided && target) {
    const angle = bearing(f, target)
    steer = clamp(angle * 1.65, -1, 1)
    if (f.mode === 'intro') steer = clamp(steer, -0.32, 0.32)
    const maxLift = f.course === 'sky' ? 1 : 0.72
    const dive = f.y > 37 ? -0.98 : -0.42
    lift = clamp((target.height - f.y) * 0.12, dive, maxLift)
  }
  f.turn = approach(f.turn, steer * 1.02, 4.4, dt)
  f.heading = wrap(f.heading + f.turn * dt)
  f.bank = approach(f.bank, -f.turn * 0.57, 5, dt)
  // Trading altitude for airspeed makes diving and pulling up feel distinct.
  const openWater = Math.max(high, offshore)
  const { sky, ocean } = excursions
  const seaRange = Math.hypot(f.x - ocean.x, f.z - ocean.z, f.y - ocean.height)
  const mailRange = Math.hypot(f.x - sky.x, f.z - sky.z + 47, f.y - sky.height)
  const sightseeing = clamp((Math.min(seaRange, mailRange) - 42) / 90, 0, 1)
  const cruise =
    7.5 +
    9.5 * openWater * sightseeing -
    (2.3 - high * 1.7) * lift -
    (0.48 + openWater * 2) * Math.abs(f.turn)
  f.speed = approach(f.speed, cruise, f.clock < 2 ? 0.95 : 1.7, dt)
  f.x += Math.sin(f.heading) * f.speed * dt
  f.z -= Math.cos(f.heading) * f.speed * dt
  const floor = clearance(f.x, f.z)
  const water = floor < 1.4
  const rise = clamp((floor + (water ? 0.42 : 2.6) - f.y) * 0.32, 0, 0.84)
  // Lift tapers gently in the thin air. No boundary steers the aircraft.
  const climb = lift > 0 ? lift * (0.68 + high * 0.09) * clamp((178 - f.y) / 24, 0, 1) : lift * 0.68
  const pitch = Math.max(climb - 0.028 + Math.sin(f.clock * 1.5) * 0.014, rise > 0 ? rise : -0.75)
  f.pitch = approach(f.pitch, pitch, 3.8, dt)
  f.y = Math.max(floor, f.y + f.speed * Math.sin(f.pitch) * dt)
  f.farthest = Math.max(f.farthest, distance)
  if (f.y >= 105) f.clouds = true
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
  // Discoveries are spatial, even when no guide was selected. A detour
  // never erases previous stops. Release the controls on arrival.
  const atSky = f.y >= 105 && Math.hypot(f.x - sky.x, f.z - sky.z) < sky.radius
  const atOcean = f.y < 52 && Math.hypot(f.x - ocean.x, f.z - ocean.z) < ocean.radius
  if (atSky && !f.balloons) {
    f.skyFirst = !f.whales
    f.balloons = true
  }
  if (atOcean) f.whales = true
  if ((f.course === 'sky' && atSky) || (f.course === 'ocean' && atOcean)) {
    f.course = 'bay'
    f.mode = 'manual'
  }
  if (waypoint && Math.hypot(f.x - waypoint.x, f.z - waypoint.z) < waypoint.radius && f.y < 65) {
    f.visited++
    if (f.visited === route.length) arrive(f)
  } else if (!waypoint) {
    const port = route[2]
    const d = Math.hypot(f.x - port.x, f.z - port.z)
    if (d > 95 || f.y >= 105) f.away = true
    if (f.away && d < port.radius && f.y < 65) arrive(f)
  }
}

function arrive(f: Flight) {
  f.away = false
  f.homecoming++
  if (f.course === 'bay') f.mode = 'manual'
}

export function advanceFlight(f: Flight, seconds: number, steer = 0, lift = 0) {
  if (f.mode === 'ready' || seconds <= 0) return
  const n = Math.ceil(seconds * 90)
  for (let i = 0; i < n; i++) step(f, seconds / n, clamp(steer, -1, 1), clamp(lift, -1, 1))
}
