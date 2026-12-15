import { advanceCompanion, createCompanion } from './companion.ts'
import { passPier } from './pier.ts'
import { flyReturn, releaseReturn } from './homeward.ts'
import {
  harbourOrigin,
  approach as offshoreEntry,
  startPass,
  releasePass,
  flyPass,
  townFloor,
  type Approach,
} from './bench.ts'
import { east, south, liftAt, windStart } from './breeze.ts'
import { islet, kiteX, kiteY, kiteZ } from './chimes.ts'
import type { Lighting } from './daylight.ts'
import { alignGate, archPoint, approachPoint, depth, flyGate, gate, inbound, lateral } from './arch.ts'
import { archReef, reefAt, spacing } from './waters.ts'
// Metres, seconds, heading clockwise from -Z. Passes above the cloud deck
// do not trigger letters on the ground.
export const route = [
  { name: '白帆浅滩', x: -4, z: -47, radius: 15, height: 6, memory: '白帆下，海鸟正顺着浪尖回家。' },
  { name: '风车岛', x: 63, z: -92, radius: 25, height: 22, memory: '风车转过一圈，远处的灯塔在等你。' },
  {
    name: '归航灯塔',
    ...harbourOrigin,
    radius: 31,
    height: 33,
    memory: '灯亮了。灯塔下有一封给你的信。',
  },
] as const
export const excursions = {
  islet,
  arch: gate,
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
    benchRun: '' as '' | 'approach' | 'pass',
    returning: false,
    returnTime: 0,
    returnMix: 0,
    bellAge: -1,
    bellArmed: true,
    sawPier: false,
    mailAge: -1,
    deliveredMail: false,
    benchTime: 0,
    benchMix: 0,
    benchIn: null as Approach | null,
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
    departed: false,
    shores: 0,
    skyApproach: 'direct' as 'direct' | 'return' | 'align',
    archApproach: false,
    passage: 0,
    inside: false,
    reachedArch: false,
    passed: false,
    wind: 0,
    current: 0,
    momentum: 0,
    weatherOffset: 0,
    rising: false,
    gained: 0,
    soared: false,
    swimOffset: -23.7,
    company: 0,
    breach: -1,
    sawLeap: false,
    sunsetSeconds: 0,
    sawSunset: false,
    leftHarbour: false,
    nightReturn: false,
    companion: createCompanion(),
    island: false,
    nearIsland: false,
    ringing: -1,
    driftX: 0,
    driftZ: 0,
    kiteSeen: false,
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
  f.departed = true
  f.mode = skip ? 'manual' : 'intro'
  if (skip) {
    f.clock = introDuration
    f.speed = 7
    f.heading += bearing(f, route[0])
  }
}
export function launchNear(
  f: Flight,
  course: 'arch' | 'ocean' | 'islet' | 'wind' | 'town' | 'quay' | 'cat',
) {
  enterFlight(f, true)
  if (course === 'cat') startPass(f, true)
  else if (course === 'town' || course === 'quay') {
    const pier = course === 'quay'
    const x = route[2].x + (pier ? 42 : 20),
      z = route[2].z + (pier ? 6 : 22)
    Object.assign(f, {
      x,
      z,
      y: Math.max(clearance(x, z) + 2.6, pier ? 9 : 22),
      heading: Math.atan2(route[0].x - x, z - route[0].z),
    })
  } else if (course === 'wind') Object.assign(f, windStart)
  else if (course === 'arch') Object.assign(f, archPoint(57), { y: 12, heading: inbound })
  else if (course === 'islet') Object.assign(f, { x: islet.x + 10, y: 17, z: islet.z + 90, heading: 0 })
  else Object.assign(f, { x: excursions.ocean.x, y: 13, z: excursions.ocean.z + 78, heading: 0 })
  f.departed = false
  f.bank = 0
  f.clock = 8
  f.swimOffset = 10
  if (course === 'arch' || course === 'ocean') navigate(f, course)
  f.archApproach = false
}

export function destination(f: Flight) {
  if (f.benchRun === 'approach') return offshoreEntry
  if (f.course === 'arch' && f.archApproach) return approachPoint
  if (f.course !== 'bay') return excursions[f.course]
  return route[f.visited] ?? (f.away ? route[2] : undefined)
}

// The fleet lies beyond the discovery radius. From the strait, crossing
// that radius on the way home would leave the ship behind the pilot.
// Return below the moorings, then climb on the same line as a bay launch.
const skyEntry = { x: 0, z: -88, height: 56 }
function needsSkyEntry(f: Flight) {
  const { sky } = excursions
  // Allow enough runway to clear 105 m at the normal climb gradient.
  const ahead = f.z - sky.z
  const line = Math.atan2(sky.x - f.x, ahead)
  return (
    ahead < 145 ||
    (ahead - sky.radius) * 0.65 < 105 - f.y ||
    line < 0.14 ||
    line > 0.26 ||
    Math.abs(bearing(f, sky)) > 1.2
  )
}

export function guideTarget(f: Flight) {
  if (f.mode === 'guide' && f.course === 'sky' && f.skyApproach === 'return') return skyEntry
  return destination(f)
}

export function navigate(f: Flight, course: Course) {
  if (f.mode === 'ready') return
  releaseReturn(f)
  releasePass(f)
  f.course = course
  f.skyApproach = course !== 'sky' ? 'direct' : needsSkyEntry(f) ? 'return' : 'align'
  f.archApproach =
    course === 'arch' &&
    !f.passage &&
    Math.hypot(f.x - approachPoint.x, f.z - approachPoint.z) > approachPoint.radius
  f.mode = destination(f) ? 'guide' : 'manual'
}
export function toggleGuide(f: Flight) {
  if (f.returning) return releaseReturn(f)
  if (f.benchRun) return releasePass(f)
  if (f.mode === 'ready' || !destination(f)) return
  if (f.mode !== 'guide' && f.course === 'sky') return navigate(f, 'sky')
  f.mode = f.mode === 'guide' ? 'manual' : 'guide'
}

// Clearance ramps extend beyond the silhouettes, including the follow camera.
const obstacles = [
  [islet.x, islet.z, 11, 21, 0.59],
  [islet.x - 4, islet.z - 2, 19, 12, 0.59],
  [63, -92, 26, 12, 0.78],
  [63, -92, 15, 23, 0.76],
  [4.1, -6, 8.8, 3, 0.78],
  [-13.3, -23, 5, 2, 0.75],
  [-4, -47, 5, 2, 0.75],
  [17, -53, 5, 2, 0.75],
  [28, -36, 7, 3, 0.75],
  [-39, -68, 7, 3, 0.75],
]
export function clearance(x: number, z: number, passage = 0) {
  let floor = Math.max(1.35, townFloor(x, z))
  for (const [cx, cz, top, radius, slope] of obstacles) {
    const d = Math.hypot(x - cx, z - cz)
    floor = Math.max(floor, top - Math.max(0, d - radius) * slope)
  }
  if (Math.abs(x) > 100 || Math.abs(z) > 100) {
    const reef = reefAt(Math.round(x / spacing), Math.round(z / spacing))
    if (reef.present && !(passage && reef === archReef))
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

function step(f: Flight, dt: number, steer: number, lift: number, slow: boolean) {
  f.clock += dt
  if (steer || lift) {
    releaseReturn(f)
    releasePass(f)
    f.mode = 'manual'
  }
  if (f.returning) return flyReturn(f, dt, slow)
  f.returnMix = Math.max(0, f.returnMix - dt * 0.85)
  const toEntry =
    f.benchRun === 'approach' ? Math.hypot(f.x - offshoreEntry.x, f.z - offshoreEntry.z) : Infinity
  if (toEntry < 5) startPass(f)
  if (f.benchRun === 'pass') {
    flyPass(f, dt, slow)
    if (Math.hypot(f.x - route[2].x, f.z - route[2].z) < route[2].radius) f.shores |= 4
    return
  }
  f.benchMix = Math.max(0, f.benchMix - dt * 1.25)
  if (f.mode === 'intro' && f.clock >= introDuration) f.mode = 'manual'
  const distance = Math.hypot(f.x, f.z + 34)
  const offshore = clamp((distance - 105) / 140, 0, 1)
  const high = clamp((f.y - 15) / 55, 0, 1)
  const waypoint = route[f.visited]
  const archRange = Math.hypot(f.x - gate.x, f.z - gate.z)
  // Make a second pass if a high or sideways arrival missed the channel.
  if (f.course === 'arch' && f.mode === 'guide' && !f.passage) {
    if (archRange < 27) f.archApproach = true
    if (f.y < 22 && Math.hypot(f.x - approachPoint.x, f.z - approachPoint.z) < approachPoint.radius)
      f.archApproach = false
  }
  if (!f.passage && archRange < 65 && (f.mode === 'manual' || f.course === 'arch')) alignGate(f)
  f.wind = Math.max(0, f.wind - dt)
  if (f.breach >= 0) f.breach += dt
  if (f.breach >= 2.22) f.sawLeap = true
  const islandRange = Math.hypot(f.x - islet.x, f.z - islet.z)
  f.nearIsland = islandRange < 78 && f.y < 45 && (islandRange < 30 || Math.abs(bearing(f, islet)) < 1.4)
  if (f.ringing >= 0) f.ringing += dt
  if (islandRange < 155 && islandRange > 95 && f.y < 39 && Math.abs(bearing(f, islet)) < 0.42)
    f.kiteSeen = true
  if (
    islandRange < islet.radius &&
    f.y < 44 &&
    (Math.abs(bearing(f, islet)) < 0.7 || islandRange < 30)
  ) {
    f.island = true
    if (f.course === 'islet') {
      f.course = 'bay'
      f.mode = 'manual'
    }
  }
  if (
    islandRange < 30 &&
    f.ringing < 0 &&
    Math.hypot(f.x - islet.x - kiteX(f.clock), f.z - islet.z - kiteZ, f.y - kiteY(f.clock)) < 8.5
  ) {
    f.ringing = 0
    const c = Math.cos(f.heading),
      s = Math.sin(f.heading)
    const side = (islet.x + kiteX(f.clock) - f.x) * c + (islet.z + kiteZ - f.z) * s
    const swing = (side < 0 ? -1 : 1) * Math.max(0, 5.6 - Math.abs(side))
    f.driftX = c * swing
    f.driftZ = s * swing
  }
  if (
    f.course === 'sky' &&
    f.skyApproach === 'return' &&
    f.mode === 'guide' &&
    f.y >= 48 &&
    Math.hypot(f.x - skyEntry.x, f.z - skyEntry.z) < 23
  )
    f.skyApproach = 'align'
  const target = guideTarget(f)
  const guided = f.mode !== 'manual'
  if (guided && target) {
    let angle = bearing(f, target)
    if (f.course === 'sky' && f.skyApproach === 'align') {
      // Intercept the lane gradually, then glide between the gondola
      // and the nearer balloon even if the player leaves the stick alone.
      const ahead = f.z - target.z
      // Look 23 m along a line that passes 1.7 m east of the waypoint
      // and continues at a slope of 0.214 m east per metre north.
      const lead = clamp(ahead, 1, 23)
      const across = target.x + 1.7 - f.x - 0.214 * (ahead - lead)
      const blend = clamp((140 - ahead) / 26, 0, 1)
      angle += blend * wrap(Math.atan2(across, lead) - f.heading - angle)
    }
    steer = clamp(angle * 1.65, -1, 1)
    if (f.mode === 'intro') steer = clamp(steer, -0.32, 0.32)
    const maxLift = f.course === 'sky' ? 1 : 0.72
    const dive = f.y > 37 || f.course === 'arch' ? -0.98 : -0.42
    lift = clamp((target.height - f.y) * 0.12, dive, maxLift)
  }
  if (f.passage) {
    const d = depth(f) * f.passage
    const assist = clamp((46 - Math.abs(d)) / 26, 0, 1)
    const line = inbound + (f.passage < 0 ? Math.PI : 0)
    const correction = Math.atan2(-lateral(f) * f.passage, Math.max(8, d * 0.57))
    const aim = clamp(wrap(line + correction - f.heading) * 2.6, -1, 1)
    steer = steer * (1 - assist) + aim * assist
    if (d > -6)
      lift = lift * (1 - assist) + clamp((gate.height - f.y) * 0.27 + 0.04, -0.85, 0.5) * assist
  }
  if (f.wind > 0 && lift >= 0 && !guided)
    lift = Math.max(lift, 0.84 * Math.sin((Math.PI * f.wind) / 5.5))
  f.turn = approach(f.turn, steer * 1.02, 4.4, dt)
  f.heading = wrap(f.heading + f.turn * dt)
  f.bank = approach(f.bank, -f.turn * 0.57, 5, dt)
  // Trading altitude for airspeed makes diving and pulling up feel distinct.
  const openWater = Math.max(high, offshore)
  const { sky, ocean } = excursions
  const seaRange = Math.hypot(f.x - ocean.x, f.z - ocean.z, f.y - ocean.height)
  const mailRange = Math.hypot(f.x - sky.x, f.z - sky.z + 47, f.y - sky.height)
  const sightseeing = clamp(
    (Math.min(
      seaRange,
      mailRange,
      f.y < 47 ? islandRange - 13 : Infinity,
      f.course === 'arch' || f.passage ? archRange - 20 : Infinity,
    ) -
      42) /
      90,
    0,
    1,
  )
  // Upwind passes trade a little ground speed for lift. The pilot keeps the
  // heading. Diving through a column always wins over the rising air.
  const free = !guided && !f.passage && !f.wind
  const air = liftAt(f.x, f.y, f.z, f.clock + f.weatherOffset)
  f.current = approach(f.current, air, 3.6, dt)
  const flow = free ? f.current : 0
  const tail = east * Math.sin(f.heading) - south * Math.cos(f.heading)
  f.rising = flow > (f.rising ? 0.1 : 0.19) && lift > -0.45
  // Only actual height loss earns speed. Pulling up spends it faster
  // than gliding level, with a cap on airspeed in long descents.
  const diving = free && lift < 0 && f.y > 2.1
  const dive = diving ? Math.max(0, -Math.sin(f.pitch)) * f.speed : 0
  f.momentum = approach(
    f.momentum,
    Math.min(6.4, dive * 0.69),
    dive > 0 ? 1.18 : guided ? 2.2 : 0.44 + Math.max(lift, 0) * 0.88,
    dt,
  )
  const cruise =
    7.5 +
    9.5 * openWater * sightseeing +
    f.momentum +
    flow * tail * 1.65 -
    (2.3 - high * 1.7) * lift -
    (0.48 + openWater * 2) * Math.abs(f.turn)
  const pace =
    f.benchRun === 'approach'
      ? Math.min(cruise, (slow ? 2.7 : 3.7) + toEntry * (slow ? 0.08 : 0.17))
      : slow && free && f.mode === 'manual'
        ? Math.max(2.45, cruise * 0.39)
        : cruise
  const leap = f.breach >= 0 && f.breach < 4
  const windSpeed = 6 * Math.sin((Math.PI * f.wind) / 5.5)
  f.speed = approach(
    f.speed,
    leap ? Math.min(pace, 4.3) : pace + windSpeed,
    f.clock < 2 ? 0.95 : 1.7,
    dt,
  )
  f.x += Math.sin(f.heading) * f.speed * dt
  f.z -= Math.cos(f.heading) * f.speed * dt
  const floor = Math.max(
    clearance(f.x, f.z, f.passage),
    leap ? Math.min(1 + f.breach * 5, 17) - Math.max(0, seaRange - 26) * 0.55 : 0,
  )
  const water = floor < 1.4
  const rise = clamp((floor + (water ? 0.42 : f.benchMix > 0 ? 0.46 : 2.6) - f.y) * 0.32, 0, 0.84)
  // Lift tapers gently in the thin air. No boundary steers the aircraft.
  const climb = lift > 0 ? lift * (0.68 + high * 0.09) * clamp((178 - f.y) / 24, 0, 1) : lift * 0.68
  const updraft = flow * (5.8 - tail * 2.45) * clamp(1 + lift * 2.2, 0, 1)
  const slope = Math.atan2(updraft, Math.max(f.speed, 5))
  const pitch = Math.max(
    Math.min(0.96, climb + slope * (1 - 0.68 * Math.max(lift, 0))) -
      0.028 +
      Math.sin(f.clock * 1.5) * 0.014,
    rise > 0 ? rise : -0.75,
  )
  f.pitch = approach(f.pitch, pitch, 3.8, dt)
  const before = f.y
  f.y = Math.max(floor, f.y + f.speed * Math.sin(f.pitch) * dt)
  if (f.rising && !f.soared) {
    f.gained += Math.max(0, Math.min(updraft * dt, f.y - before))
    if (f.gained >= 13) f.soared = true
  } else if (!f.soared) f.gained = 0
  if (f.passage) flyGate(f)
  if (archRange < 44 && f.y < 35) f.reachedArch = true
  if (f.shores !== 7)
    for (let i = 0; i < route.length; i++) {
      const p = route[i]
      if (f.y < 65 && Math.hypot(f.x - p.x, f.z - p.z) < p.radius) f.shores |= 1 << i
    }
  f.farthest = Math.max(f.farthest, distance)
  if (f.y >= 105) f.clouds = true
  // A voluntary low pass calls two gulls. Climb to invite them back later.
  f.escort = Math.max(0, f.escort - dt)
  if (!guided && water && !f.passage && f.y < 4.5) {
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
  const atSky =
    f.y >= 105 &&
    Math.hypot(f.x - sky.x, f.z - sky.z) < sky.radius &&
    !(f.mode === 'guide' && f.course === 'sky' && f.skyApproach === 'return')
  const atOcean = f.y < 52 && Math.hypot(f.x - ocean.x, f.z - ocean.z) < ocean.radius
  if (atSky && !f.balloons) {
    f.skyFirst = !f.whales
    f.balloons = true
  }
  if (atOcean && f.course !== 'arch') f.whales = true
  if (f.breach < 0) {
    if (atOcean && f.y < 27 && !f.passage && f.course !== 'arch') {
      f.company += dt
      if (f.company >= 3.1 && Math.abs(bearing(f, ocean)) < 1.35) f.breach = 0
    } else f.company = 0
  }
  if ((f.course === 'sky' && atSky) || (f.course === 'ocean' && atOcean)) {
    f.course = 'bay'
    f.mode = 'manual'
  }
  if (f.benchRun) return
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

export function advanceFlight(f: Flight, seconds: number, steer = 0, lift = 0, slow = false) {
  if (f.mode === 'ready' || seconds <= 0) return
  const n = Math.ceil(seconds * 90)
  for (let i = 0; i < n; i++) {
    step(f, seconds / n, clamp(steer, -1, 1), clamp(lift, -1, 1), slow)
    passPier(f, seconds / n)
    advanceCompanion(f, seconds / n, slow, clearance)
  }
}

// Count time spent flying toward the low sun. A night return must approach
// the tower from the water, not just change the clock over the village.
export function observeLight(f: Flight, light: Lighting, dt: number) {
  if (f.mode === 'ready' || dt <= 0 || f.speed < 2) return
  if (!f.sawSunset) {
    const facing = Math.abs(wrap(f.heading - light.sunAz)) < 0.25
    if (
      light.hour >= 17.15 &&
      light.hour < 18.04 &&
      facing &&
      Math.abs(f.pitch) < 0.32 &&
      (f.y < 53 || f.y > 108)
    ) {
      f.sunsetSeconds += dt
      if (f.sunsetSeconds >= 2.5) f.sawSunset = true
    } else f.sunsetSeconds = 0
  }
  const tower = route[2]
  const distance = Math.hypot(f.x - tower.x, f.z - tower.z)
  if (distance > 90) f.leftHarbour = true
  if (
    light.night > 0.7 &&
    f.leftHarbour &&
    distance < 62 &&
    distance > 32 &&
    f.y < 47 &&
    Math.abs(bearing(f, tower)) < 0.38
  )
    f.nightReturn = true
}
