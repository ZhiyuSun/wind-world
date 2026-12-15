import { moorings, vesselX } from './fleet.ts'
import { departure } from './epilogue.ts'
import { shotAt, shotTime, shotSeconds } from './prelude.ts'
import { azimuth, sill } from './keeper.ts'
import { pierBell } from './pier.ts'
import { hullX, hullZ, passage, returnHour } from './homeward.ts'
import { seat, bench, passOffset, harbourOrigin } from './bench.ts'
import type { Flight } from './flight.ts'
import { gust, islet, kiteX, kiteY, kiteZ } from './chimes.ts'
import { Vector3, MathUtils, type PerspectiveCamera } from 'three'
import { archReef } from './waters.ts'
import { whalePath } from './whales.ts'
import { route, excursions, launch } from './flight.ts'

// eye, point of interest and vertical field of view (metres / degrees).
export const views = [
  { name: '迎风望海', eye: [0, 4.4, 13.8], target: [0, 2.94, -6], fov: 43 },
  { name: '掠过浪尖', eye: [-4.2, 1.12, 8.4], target: [1.2, 2.2, -6], fov: 49 },
  { name: '云下俯瞰', eye: [9, 14.7, 18.5], target: [2.4, 1.1, -7], fov: 46 },
] as const

export function wrapView(i: number) {
  return ((i % views.length) + views.length) % views.length
}

export function framing(i: number, aspect: number) {
  const { eye, target, fov } = views[wrapView(i)]
  const narrow = Math.min(1, Math.max(0, (1.4 - aspect) / 0.9))
  // Back away on narrow screens, keeping the mast tip and keel in the frame.
  return {
    eye: [eye[0], eye[1] + narrow * 1.7, eye[2] + narrow * 6.6] as const,
    target: [target[0] + (4 - target[0]) * narrow, target[1] + narrow * 0.32, target[2]] as const,
    fov: fov + narrow * 5,
  }
}

export function pixelRatio(width: number, height: number, device: number) {
  return Math.min(device, 2, Math.sqrt(2_800_000 / Math.max(1, width * height)))
}

export const outlook = '海风邮局'
export function vista(aspect: number) {
  const narrow = Math.max(0, Math.min(1, (1.4 - aspect) / 0.94))
  const center = MathUtils.smoothstep(narrow, 0.48, 1)
  return {
    eye: [-27 + 1.2 * narrow, 21 + 2 * narrow, 38 + 6 * narrow] as const,
    target: [-26 - 3.4 * narrow + 4.65 * center, 14.2, -16] as const,
    fov: 49 + narrow * 9,
  }
}
// Keep the drift at the instant of takeoff. The chase camera takes over
// only after the paper starts moving, including on a narrow screen.
export function drift(eye: Vector3, t: number) {
  eye.x += 0.52 * Math.sin(t * 0.17)
  eye.y += 0.105 * Math.sin(t * 0.56)
}

export function takeoffFrame(
  f: Flight,
  aspect: number,
  eye: Vector3,
  target: Vector3,
  fov: number,
) {
  const mix = MathUtils.smoothstep(f.clock, 0, 2.9)
  if (mix === 1) return fov
  const start = vista(aspect)
  const origin = launchEye.fromArray(start.eye)
  drift(origin, f.weatherOffset)
  const ratio = (origin.z - f.z) / (origin.z - start.target[2])
  const aim = launchAim.fromArray(start.target).lerp(origin, 1 - ratio)
  aim.x += (f.x - launch.x) * MathUtils.clamp((1 - aspect) * 1.85, 0, 1)
  eye.lerp(origin, 1 - mix)
  target.lerp(aim, 1 - mix)
  return MathUtils.lerp(start.fov, fov, mix)
}
const launchEye = new Vector3(),
  launchAim = new Vector3()

// Give both wings room without turning the camera away from the pilot's heading.
export function companionFrame(f: Flight, aspect: number, h: number, eye: Vector3, target: Vector3) {
  const c = f.companion
  const mix = MathUtils.smoothstep(c.age, 0, 2.65) * (1 - MathUtils.smoothstep(c.exit, 0, 2.6))
  if (!mix) return
  const side = mix * 1.56
  const back = mix * MathUtils.clamp((1 - aspect) * 2.1, 0, 1.5)
  const dx = Math.cos(h) * side,
    dz = Math.sin(h) * side
  eye.x += dx - Math.sin(h) * back
  eye.z += dz + Math.cos(h) * back
  eye.y += 1.32 * mix
  target.x += dx
  target.z += dz
  target.y += 0.25 * mix
}

const red = new Vector3(),
  white = new Vector3()
export function pairInFrame(f: Flight, camera: PerspectiveCamera) {
  const c = f.companion
  if (c.phase !== 'beside') return false
  red.set(f.x, f.y, f.z).project(camera)
  white.set(c.x, c.y, c.z).project(camera)
  return (
    Math.max(Math.abs(red.x), Math.abs(white.x), Math.abs(red.y), Math.abs(white.y)) < 0.7 &&
    Math.abs(red.z) < 1 &&
    Math.abs(white.z) < 1 &&
    (white.x - red.x) * camera.aspect > 0.23
  )
}

// Narrow screens can crop the envelope even on a straight arrival.
// Ease the chase heading a few degrees toward it, without moving the pilot.
// Fade back before passing abeam, or as soon as a turn takes us away.
export function mailHeading(f: Flight, aspect: number, heading: number) {
  if (aspect >= 1 || f.y < 92) return heading
  const { sky } = excursions
  const ahead = f.z - sky.z - moorings[0][2]
  if (ahead <= 25 || ahead >= 175) return heading
  const across = sky.x + vesselX(f.clock + f.weatherOffset, 0) - f.x
  const delta = Math.atan2(across, ahead) - heading
  const angle = Math.atan2(Math.sin(delta), Math.cos(delta))
  const ease = MathUtils.smootherstep
  const weight =
    (1 - ease(aspect, 0.42, 1)) *
    ease(f.y, 92, 113) *
    ease(ahead, 25, 72) *
    (1 - ease(ahead, 110, 175)) *
    (1 - ease(Math.abs(angle), 0.38, 0.84))
  return heading + angle * weight * 0.81
}

export const follow = { distance: 8.2, height: 2.32, fov: 57 }

export const windView = views.length + 1
export const townView = windView + 1
export const quayView = townView + 1
export const catView = quayView + 1
export const reefView = catView + 1
export const whaleView = reefView + 1
export const shotNames = [
  outlook,
  ...views.map((v) => v.name),
  '风车草坡',
  '面包店前',
  '归帆码头',
  '午睡长椅',
  '回声石门',
  '鲸息海峡',
]
export const destinations = [
  { id: windView, key: 'wind', label: 'WINDMILL MEADOW', start: 'wind' },
  { id: townView, key: 'town', label: 'THE BAKERY', start: 'town' },
  { id: quayView, key: 'quay', label: 'HOMEWARD PIER', start: 'quay' },
  { id: catView, key: 'cat', label: 'AFTERNOON NAP', start: 'cat' },
  { id: reefView, key: 'reef', label: 'ECHO ARCH', start: 'arch' },
  { id: whaleView, key: 'whales', label: 'WHALE SOUND', start: 'ocean' },
  { id: shotNames.length, key: 'islet', label: 'WIND CHIME ISLE', start: 'islet' },
] as const

// Stay in the adult whale's frame of reference. The long portrait lens
// looks more along the spine to keep the tail and the calf in view.
const leader = new Vector3()
export function whaleFrame(t: number, aspect: number, eye: Vector3, target: Vector3, breach = -1) {
  const heading = whalePath(t, false, leader)
  const narrow = Math.max(0, Math.min(1, (1.52 - aspect) / 1.08))
  const orbit = 0.48 + 0.28 * Math.sin(t * 0.162) + 0.51 * narrow
  const scouting = breach >= 0
  const distance =
    24.5 +
    11 * narrow +
    15 * Math.max(0, 0.81 / aspect - 1) +
    (scouting ? 3.8 + 8 * narrow + 8 * Math.max(0, 0.5 / aspect - 1) : 0)
  const x = leader.x + excursions.ocean.x,
    z = leader.z + excursions.ocean.z
  eye.set(
    x - distance * Math.sin(orbit - heading),
    7.1 + 3.2 * narrow + 1.58 * Math.sin(0.31 * t),
    z + distance * Math.cos(orbit - heading),
  )
  target.set(x - 0.9 * Math.cos(heading), 1.7 + 1.1 * narrow, z + 0.9 * Math.sin(heading))
  // Give the lifted nose room without losing the waterline on the way down.
  if (scouting) {
    const rise =
      MathUtils.smoothstep(breach, 0, 1.58) * (1 - MathUtils.smoothstep(breach, 2.48, 4.38))
    const widen = 6.9 * (1 - narrow) * rise
    eye.x -= widen * Math.sin(orbit - heading)
    eye.z += widen * Math.cos(orbit - heading)
    eye.y += 1.4 * rise
    target.y += 5.1 * rise
  }
  // A laptop crop can lose the far flipper before the portrait orbit
  // takes over. Widen the preview only in that intermediate range.
  const margin = scouting ? Math.max(0, 5 - 22 * Math.abs(aspect - 1.51)) : 0
  return 43 + narrow * 16 + margin
}

export function reefFrame(t: number, aspect: number, eye: Vector3, target: Vector3) {
  const narrow = Math.max(0, Math.min(1, (1.62 - aspect) / 1.16))
  const orbit = archReef.angle + 0.2 + 0.275 * Math.sin(t * 0.12)
  const r = archReef.scale * (40 + 29 * narrow + 18 * Math.max(0, 0.81 / aspect - 1))
  eye.set(
    archReef.x + r * Math.sin(orbit),
    9.1 + 6 * narrow + Math.sin(0.17 * t) * 2,
    archReef.z + r * Math.cos(orbit),
  )
  target.set(archReef.x, 6.77, archReef.z)
  return 42 + 18 * narrow
}

// Ease the pilot's gaze toward the surfacing whale without changing course.
const separation = new Vector3()
export function breachFrame(
  age: number,
  swimTime: number,
  aspect: number,
  eye: Vector3,
  target: Vector3,
) {
  if (age < 0 || age > 5.7) return
  const ease = (x: number) => x * x * (3 - 2 * x)
  const mix = ease(Math.min(age / 1.16, 1)) * ease(Math.min((5.7 - age) / 2.31, 1))
  whalePath(swimTime, false, leader)
  leader.x += excursions.ocean.x
  leader.z += excursions.ocean.z
  leader.y = 5.4
  const narrow = Math.max(0, 1 - aspect)
  eye.y += mix * 3.1
  const range = eye.distanceTo(leader)
  if (range < 28 + narrow * 23)
    eye.addScaledVector(
      separation.subVectors(eye, leader).normalize(),
      (28 + narrow * 23 - range) * mix,
    )
  target.lerp(leader, mix * (0.72 + 0.34 * narrow))
}

// Only the stamped page and a shared postcard can open this private lookout.
export const isletView = shotNames.length
export function isletFrame(t: number, aspect: number, eye: Vector3, target: Vector3) {
  const narrow = MathUtils.clamp((1.5 - aspect) / 1.04, 0, 1)
  const a = -0.29 + 0.23 * Math.sin(0.106 * t)
  const r = 55 + 23 * narrow + 30 * Math.max(0, 0.46 / aspect - 1)
  eye.set(
    islet.x + Math.sin(a) * r,
    14 + 3 * narrow + 1.5 * Math.sin(t * 0.2),
    islet.z + Math.cos(a) * r,
  )
  target.set(islet.x, 11.6, islet.z)
  return 49 + 12 * narrow
}

// Widen the chase shot as the paper plane approaches the kite. Fade out
// behind the wing, so the pilot always keeps control of the heading.
const kiteFocus = new Vector3()
export function kiteFrame(f: Flight, aspect: number, heading: number, eye: Vector3, target: Vector3) {
  const dx = target.x - islet.x,
    dz = target.z - islet.z
  if (Math.abs(dx) > 65 || Math.abs(dz) > 65 || target.y > 52) return
  const u = gust(f.ringing)
  kiteFocus.set(
    islet.x + kiteX(f.clock) + f.driftX * u,
    kiteY(f.clock) + 1.6 * u,
    kiteZ + islet.z + f.driftZ * u,
  )
  const distance = kiteFocus.distanceTo(target)
  const forward =
    (kiteFocus.x - target.x) * Math.sin(heading) - (kiteFocus.z - target.z) * Math.cos(heading)
  const narrow = MathUtils.clamp((1 - aspect) * 1.9, 0, 1)
  const mix = (1 - MathUtils.smoothstep(distance, 12, 48)) * MathUtils.smoothstep(forward, -22, 1)
  if (!mix) return
  const pull = mix * (6 + 6 * narrow)
  eye.x -= Math.sin(heading) * pull
  eye.z += Math.cos(heading) * pull
  eye.y += mix * 3.3
  target.lerp(kiteFocus, 0.35 * mix)
}

export function windFrame(t: number, aspect: number, eye: Vector3, target: Vector3) {
  const narrow = MathUtils.clamp((1.5 - aspect) / 1.05, 0, 1)
  const a = 0.16 * Math.sin(t * 0.105)
  eye.set(72 + 11 * a, 9.8 + 1.4 * narrow + 0.35 * Math.sin(t * 0.21), -67 + 9 * narrow)
  target.set(53 + 8 * narrow + 2 * a, 13.4 + 1.18 * narrow, -93)
  return 56 + 9 * narrow
}
export function windPull(f: Flight) {
  return Math.min(1, f.current * 0.92 + f.momentum * 0.12 + 0.41 * Math.sin((Math.PI * f.wind) / 5.5))
}

export function townFrame(quay: boolean, t: number, aspect: number, eye: Vector3, target: Vector3) {
  const narrow = MathUtils.clamp((1.45 - aspect) / 0.99, 0, 1)
  const a = Math.sin(0.09 * t)
  const { x, z } = route[2]
  if (quay) {
    eye.set(x + 56 + narrow * 6, 6.3 + narrow * 1.6, z + 20 + a * 1.1)
    target.set(x + 20, 6.42 - narrow * 4.7, z + 6.9)
    return 53 + narrow * 11
  }
  eye.set(x + 17.7 + 0.48 * a + narrow * 1.7, 9.24 + narrow * 1.05, z + 28.4 + 1.7 * narrow)
  target.set(x + 14.86 + 1.75 * narrow, 10.98 - narrow * 1.34, z + 13.3)
  return 59 + narrow * 10
}

// Look up the stairs at the counter. Keep the chalkboard above the HUD.
export function bakeryFrame(t: number, aspect: number, eye: Vector3, target: Vector3) {
  const narrow = MathUtils.clamp((1.4 - aspect) / 0.94, 0, 1)
  const { x, z } = route[2]
  eye.set(x + 18.84 + 0.09 * Math.sin(t * 0.19), 7.51 + 0.33 * narrow, z + 22.25 + 1.43 * narrow)
  target.set(x + 18.27 + 0.34 * narrow, 7.37 - 0.41 * narrow, z + 15.8)
  return 50 + 5 * narrow
}

// Looking past the gallery, separate the tower and the bay in the first shot.
// Approach on a shallow arc, ending close enough to read the silhouette.
export function keeperFrame(
  t: number,
  aspect: number,
  eye: Vector3,
  target: Vector3,
  approach: number,
) {
  const narrow = MathUtils.clamp((1.35 - aspect) / 0.9, 0, 1)
  const mix = MathUtils.smootherstep(approach, 0, 5.6)
  const yaw = azimuth + (0.43 - 0.16 * narrow) * (1 - mix) + 0.052 * Math.sin(t * 0.19)
  const range = MathUtils.lerp(38 + 8 * narrow, 3.7 + 2.05 * narrow, mix)
  const side = MathUtils.lerp(3.95 * (1 - narrow), 0.28 * (1 - narrow), mix)
  eye.set(
    sill.x + Math.sin(yaw) * range,
    MathUtils.lerp(20.7, 19.15, mix),
    sill.z + Math.cos(yaw) * range,
  )
  target.set(
    sill.x - Math.cos(yaw) * side,
    MathUtils.lerp(16.85, 18.78 - 0.41 * narrow, mix),
    sill.z + Math.sin(yaw) * side,
  )
  return MathUtils.lerp(43 + 8 * narrow, 46 + 8 * narrow, mix)
}

export function catFrame(t: number, aspect: number, eye: Vector3, target: Vector3) {
  const narrow = MathUtils.clamp((1.28 - aspect) / 0.82, 0, 1)
  const { x, z } = route[2]
  target.set(x + seat.x, seat.y + 0.29 + narrow * 0.05, z + seat.z)
  eye.set(
    target.x - 0.24 + 0.085 * Math.sin(0.2 * t),
    seat.y + 0.86 + narrow * 0.21,
    target.z + 2.28 + narrow * 1.83,
  )
  return 45 + 12 * narrow
}

// Limit the tracking arc beside the stair rail and the houses.
export function photoArc(index: number) {
  return index === catView ? 0.265 : index === townView ? 0.39 : index === quayView ? 0.56 : 0
}

// Keep the glider in the lower foreground and the cat above it. The lens
// travels along the lane as the aircraft passes, without freezing the world.
export function benchFrame(f: Flight, aspect: number, eye: Vector3, target: Vector3, fov: number) {
  if (!f.benchMix) return fov
  const narrow = MathUtils.clamp((1.36 - aspect) / 0.9, 0, 1)
  const side = f.x - bench.x
  const along = f.z - bench.z - passOffset
  const mix = f.benchMix
  const distant = MathUtils.smoothstep(along, 0.2, 9)
  const x = bench.x + side * (0.86 + 0.04 * narrow) - 0.125
  const z = bench.z + 5.09 + 0.84 * narrow + Math.max(0, along) * 1.18
  const y = f.y + 1.15 + 0.38 * narrow + distant * 0.84
  // Interpolate the azimuth and range separately so a tail chase never
  // crosses the aircraft when the two cameras face opposite directions.
  const yaw = Math.atan2(eye.x - f.x, eye.z - f.z)
  const delta = Math.atan2(x - f.x, z - f.z) - yaw
  const angle = yaw + Math.atan2(Math.sin(delta), Math.cos(delta)) * mix
  const r = MathUtils.lerp(Math.hypot(eye.x - f.x, eye.z - f.z), Math.hypot(x - f.x, z - f.z), mix)
  eye.set(f.x + Math.sin(angle) * r, MathUtils.lerp(eye.y, y, mix), f.z + Math.cos(angle) * r)
  target.x = MathUtils.lerp(target.x, bench.x + side * (0.6 + 0.18 * narrow), mix)
  target.y = MathUtils.lerp(target.y, 5.24 - 0.14 * narrow + Math.max(0, f.y - 6.1) * 0.42, mix)
  target.z = MathUtils.lerp(target.z, bench.z + 0.49 * along, mix)
  return MathUtils.lerp(fov, 42 + 12 * narrow + 12 * distant, mix)
}

// A low look over the wake opens towards the village as the cutter turns.
// Blend back into the chase camera on departure or early takeover.
export function returnFrame(f: Flight, aspect: number, eye: Vector3, target: Vector3, fov: number) {
  const t = f.returnTime
  const d = passage(returnHour(t))
  const narrow = MathUtils.clamp((1.35 - aspect) / 0.9, 0, 1)
  const turn = MathUtils.smoothstep(t, 1, 11)
  const mix = f.returnMix
  const x = hullX(d) - f.x
  const z = hullZ(d) - f.z
  const angle = 0.86 - 0.26 * turn + 0.21 * Math.sin(turn * Math.PI)
  const spread = narrow * (1 - turn)
  const radius = 15.4 + narrow * 7.2 + 2 * spread
  eye.x += (f.x + x + Math.sin(angle) * radius - eye.x) * mix
  eye.y += (f.y + 3.55 + 1.7 * narrow - eye.y) * mix
  eye.z += (f.z + z + Math.cos(angle) * radius - eye.z) * mix
  target.x += (f.x + x * (0.66 - 0.1 * narrow) - target.x) * mix
  target.y += (2.65 + 1.73 * turn - target.y) * mix
  target.z += (f.z + z * (0.74 - 0.22 * spread) - target.z) * mix
  return MathUtils.lerp(fov, 51 + 9 * narrow, mix)
}

// Widen the view towards the deck only when it is already ahead of the pilot.
// Leave yaw, steering and the glider's trajectory untouched.
export function pierFrame(
  f: Flight,
  h: number,
  aspect: number,
  eye: Vector3,
  target: Vector3,
  fov: number,
) {
  const x = pierBell.x - f.x,
    z = pierBell.z - f.z
  if (Math.abs(x) > 38 || Math.abs(z) > 38 || f.y > 27) return fov
  const forward = x * Math.sin(h) - z * Math.cos(h)
  const side = x * Math.cos(h) + z * Math.sin(h)
  const smooth = MathUtils.smoothstep
  const blend =
    (1 - f.returnMix) *
    (1 - f.benchMix) *
    smooth(forward, -4, 9) *
    (1 - smooth(forward, 19, 33)) *
    (1 - smooth(Math.abs(side), 5, 16)) *
    (1 - smooth(f.y, 17, 27)) *
    (1 - smooth(Math.abs(f.pitch), 0.4, 0.72))
  const narrow = MathUtils.clamp((1.2 - aspect) / 0.75, 0, 1)
  const back = blend * (4.2 + 1.6 * narrow)
  const slide = blend * (5.9 - 1.8 * narrow)
  eye.x += Math.cos(h) * slide - Math.sin(h) * back
  eye.z += Math.sin(h) * slide + Math.cos(h) * back
  target.x += Math.cos(h) * slide * 0.44
  target.z += Math.sin(h) * slide * 0.44
  eye.y += blend * 1.65
  target.y -= blend * (3.65 + 1.65 * narrow)
  return fov + blend * 4
}

// The moon sits to the right of the rotating lamp. Move towards shore
// without crossing the tower's silhouette, even in a portrait crop.
export function nightFrame(seconds: number, aspect: number, eye: Vector3, target: Vector3) {
  const n = MathUtils.clamp((1.46 - aspect) * 1.08, 0, 1)
  const { x, z } = harbourOrigin
  // Let the beam enter before the dolly moves, then carry some speed into dawn.
  const fraction = seconds / 4
  const u = fraction * (0.48 + 0.52 * fraction)
  eye.set(x + 19 - 6 * u - 11 * n, 7.5 + 3.4 * u, z + 62 - 11 * u + 6 * n)
  target.set(x + 14 - 3 * u - 8 * n, 12.2 + 2.4 * u, z)
  return 37 + n * 15
}

// Four three-bar takes. Cut on a downbeat rather than sweeping through the
// buildings. The last lens lands on the actual post office takeoff mark.
export function summerFrame(
  seconds: number,
  aspect: number,
  eye: Vector3,
  target: Vector3,
  still = false,
) {
  const u = shotTime(seconds, still)
  const n = MathUtils.clamp(1.46 - aspect, 0, 1)
  const sweep = u * 0.55 + 0.45 * MathUtils.smootherstep(u, 0, 1)
  switch (shotAt(seconds)) {
    case 0: {
      const angle = -0.62 + 0.64 * sweep
      const radius = 13 + 5 * n + 3.1 * sweep
      eye.set(
        4.1 + radius * Math.sin(angle),
        1.14 + 3.5 * sweep + 0.76 * n,
        -6 + radius * Math.cos(angle),
      )
      const side = (1 - n) * (4.15 - 1.2 * sweep)
      target.set(
        4.1 - side * Math.cos(angle),
        3.29 + 0.18 * sweep - 0.72 * n,
        -6 + side * Math.sin(angle),
      )
      return 41 + 10 * n
    }
    case 1: {
      const angle = -0.29 + sweep * 0.51
      const radius = 2.48 - 0.72 * sweep + n * 1.18
      target.set(bench.x - 0.05, seat.y + 0.23, bench.z + 0.08)
      eye.set(
        bench.x + radius * Math.sin(angle),
        seat.y + 1.06 - 0.26 * sweep + 0.25 * n,
        bench.z + radius * Math.cos(angle),
      )
      return 43 + 13 * n + 1.5 * sweep
    }
    case 2: {
      const radius = 51 + 17 * n + 7 * u
      const angle = 1.34 - sweep * 0.58
      const x = route[2].x,
        z = route[2].z
      eye.set(x + radius * Math.sin(angle), 10.8 + 12.4 * sweep, z + radius * Math.cos(angle))
      target.set(x + 5 + 3 * n, 13.5 - 2 * sweep, z + 4)
      return 42 + 11 * n
    }
    default: {
      const v = vista(aspect)
      const pull = 1 - MathUtils.smootherstep(u, 0, 1)
      eye.fromArray(v.eye)
      target.fromArray(v.target)
      eye.x += 1.58 * pull
      eye.y -= 1.94 * pull
      eye.z -= (4.6 + 3.3 * n) * pull
      target.lerp(summerFocus, pull * 0.97)
      return v.fov - 6 * pull
    }
  }
}
const summerFocus = new Vector3(launch.x - 0.08, launch.y + 0.07, launch.z - 0.02)

// Start by the keeper's lamp, find the two blue cells on the wing, then
// follow the outgoing flight until the camera falls behind over open water.
export function closingFrame(t: number, aspect: number, eye: Vector3, target: Vector3, f: Flight) {
  const narrow = MathUtils.clamp((1.42 - aspect) / 0.96, 0, 1)
  if (t < shotSeconds) {
    const u = t / shotSeconds
    const a = azimuth - 0.21 + 0.4 * u
    const distance = 4 + 2.5 * narrow + u * u * 6
    const offset = (aspect > 1.2 ? 1 : 0) * distance * 0.27
    eye.set(
      sill.x + Math.sin(a) * distance,
      sill.y + 0.45 + u * 1.08,
      sill.z + Math.cos(a) * distance,
    )
    target.set(
      sill.x - Math.cos(a) * offset,
      sill.y - distance * (aspect > 1.2 ? 0.07 : 0.17),
      sill.z + Math.sin(a) * offset,
    )
    return 42 + 10 * narrow
  }
  if (t < departure) {
    const u = (t - shotSeconds) / shotSeconds
    const widen = MathUtils.smootherstep(u, 0, 1)
    const a = -0.42 + 0.51 * u
    const distance = 0.96 + 0.64 * narrow + (3.45 + 2.7 * narrow) * widen
    const weight = 1 - 0.92 * widen
    target.set(
      f.x - 1.22 * weight,
      f.y + 0.17 * Math.sin(t * 1.07) + 0.24 * weight,
      f.z + 0.45 * weight,
    )
    eye.set(
      target.x + distance * Math.sin(a),
      target.y + distance * (1.35 - 0.93 * widen),
      target.z + distance * Math.cos(a),
    )
    return 45 + 10 * narrow
  }
  const s = t - departure
  const side = f.companion.phase === 'beside' ? 1.95 : 0
  const hold = MathUtils.smootherstep(s, 3.5, 10)
  const back = 7.5 + 4.8 * side * narrow + 3 * narrow + 0.36 * s + 0.74 * Math.max(0, s - 4) ** 2
  // A shorter arc keeps the sun clear of the portrait crop as the boat
  // passes below, without recentering either aircraft in the last take.
  const arc = (0.32 - 0.18 * narrow) * Math.cos(0.42 * s) - 0.11 * narrow
  const yaw = MathUtils.lerp(arc, -0.12, hold)
  const rise = 3.7 - 2.35 * MathUtils.smoothstep(s, 0, 6)
  eye.set(f.x + side + back * Math.sin(yaw), f.y + rise, f.z + back * Math.cos(yaw))
  target.set(f.x + side, f.y + back * (0.11 - 0.055 * hold), f.z - 0.6)
  return 44 + 10 * narrow - 5 * hold
}

// These adjustments belong to the shot viewer. In play, steering always
// takes priority and the pilot keeps the usual follow distance.
export function scoutFrame(f: Flight, aspect: number, eye: Vector3, target: Vector3, fov: number) {
  const narrow = MathUtils.clamp((1.55 - aspect) / 0.94, 0, 1)
  // Keep the whole formation on a laptop. As the frame narrows further,
  // let the balloons pass out of shot and stay with the mailship.
  const skyCrop = MathUtils.clamp((1.41 - aspect) / 0.8, 0, 1)
  if (f.y > 94 && aspect < 1.83) {
    // Circle behind the paper to keep the envelope on the ship in view.
    const approach = MathUtils.smootherstep(f.clock, 12, 19.5)
    const blend = skyCrop * approach
    const margin = Math.min(16, 31 * (1.83 - aspect)) * MathUtils.smoothstep(aspect, 1.03, 1.36)
    const shipX = excursions.sky.x + vesselX(f.clock, 0)
    const angle = Math.atan2(shipX - f.x, f.z - excursions.sky.z - moorings[0][2])
    const back = 11.4 + (4 + 14 * Math.max(0, 0.65 / aspect - 1)) * blend
    // Raise the sight line as the gondola crosses the wing. Moving just
    // the aim point would move both subjects together on screen.
    eye.y += back * 0.37 * blend
    target.y += back * 0.165 * blend
    eye.x += (f.x - back * Math.sin(angle) - eye.x) * blend
    eye.z += (f.z + back * Math.cos(angle) - eye.z) * blend
    target.x += (f.x + 3 * Math.sin(angle) - target.x) * blend
    target.z += (f.z - 3 * Math.cos(angle) - target.z) * blend
    return fov + margin * approach + (9 + 15 * Math.max(0, 0.65 / aspect - 1)) * blend
  }
  const away = MathUtils.smootherstep(f.clock, 16.55, 24.55)
  if (!away || f.companion.phase === 'waiting') return fov
  // Keep both wings moving along their real paths as the camera slows.
  const back = 42 + 10 * narrow
  // Keep the last stripe of reflected sunlight between the two wings.
  const angle = 0.133
  eye.x += (f.x + 1.6 - back * Math.sin(angle) - eye.x) * away
  eye.y += (f.y + 2.4 - eye.y) * away
  eye.z += (f.z + back * Math.cos(angle) - eye.z) * away
  target.x += (f.x + 1.6 - target.x) * away
  target.y += (f.y + 4.6 - target.y) * away
  target.z += (f.z - target.z) * away
  return MathUtils.lerp(fov, 41 + 11 * narrow, away)
}
