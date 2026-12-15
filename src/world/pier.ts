import { Group, Vector3, type PerspectiveCamera } from 'three'
import { harbourOrigin } from './bench.ts'
import { swell } from './breeze.ts'
import { parts, type Point } from './geometry.ts'
import type { Flight } from './flight.ts'

const mast = 42.2,
  lineZ = 4.52
const pivot: Point = [mast - 0.8, 5.48, lineZ]
export const pierBell = {
  x: harbourOrigin.x + pivot[0],
  y: pivot[1] - 0.46,
  z: harbourOrigin.z + lineZ,
}
export const bellDistance = (f: Flight) =>
  Math.hypot(f.x - pierBell.x, f.z - pierBell.z, f.y - pierBell.y)

// A single gust when passing under the line of sight of the flags.
// The bell can answer again after a turn out to sea.
export function passPier(f: Flight, dt: number) {
  if (f.bellAge >= 0) f.bellAge += dt
  const distance = bellDistance(f)
  if (distance > 36) {
    f.bellArmed = true
    return
  }
  if (!f.bellArmed || distance > 22 || f.speed < 1 || f.mode === 'ready' || f.benchRun) return
  const ahead = (pierBell.x - f.x) * Math.sin(f.heading) - (pierBell.z - f.z) * Math.cos(f.heading)
  if (!f.returning && ahead < distance * 0.68) return
  f.bellAge = 0
  f.bellArmed = false
}

const position = new Vector3()
export function seePier(f: Flight, camera: PerspectiveCamera) {
  if (f.mode === 'ready' || f.bellAge < 0.18 || f.bellAge > 1.8 || bellDistance(f) > 23)
    return false
  position.set(pierBell.x, pierBell.y, pierBell.z).project(camera)
  return (
    position.z > 0 && position.z < 1 && Math.abs(position.x) < 0.8 && Math.abs(position.y) < 0.63
  )
}

export function pierDetails(p: ReturnType<typeof parts>) {
  const wood = 0x854728,
    brass = 0xe5a74c,
    rope = 0xe4c792,
    green = 0x175862
  const { box, beam } = p
  for (const x of [30.2, mast]) {
    box(x, 4.02, lineZ, 0.16, 5.3, 0.17, wood)
    box(x, 6.59, lineZ, 0.215, 0.19, 0.215, green)
    box(x, 6.76, lineZ, 0.15, 0.15, 0.15, brass)
    for (const y of [1.7, 2.02, 5.69, 6.3]) box(x, y, lineZ, 0.194, 0.12, 0.2, rope)
  }
  box(mast - 0.44, 5.62, lineZ, 1.19, 0.15, 0.2, green)
  beam([mast, 5.01, lineZ], [mast - 0.45, 5.58, lineZ], 0.048, wood)
  beam([pivot[0], 5.61, lineZ], pivot, 0.07, brass)
  const cord = (u: number): Point => [30.2 + 12 * u, 6.42 - 0.72 * Math.sin(Math.PI * u), lineZ]
  for (let i = 0; i < 32; i++) beam(cord(i / 32), cord((i + 1) / 32), 0.028, rope)

  const flags = parts()
  const colours = [0xf6462c, 0xffce42, 0xfff3d3, 0x0c92a7, 0xff7543]
  for (let i = 0; i < 10; i++) {
    const u = (i + 0.5) / 10
    const edge = (j: number, s: number): Point => {
      const k = j / 5
      const [x, y, z] = cord(u + 0.036 * s * (1 - k))
      return [x, y - k * (0.88 + 0.12 * Math.sin(i * 3)), z]
    }
    for (let j = 0; j < 5; j++)
      flags.quad(
        edge(j, -1),
        edge(j, 1),
        edge(j + 1, 1),
        edge(j + 1, -1),
        colours[i % 5],
        1.12 - 0.043 * j,
      )
  }
  const pennants = flags.finish()
  pennants.name = '栈桥的彩旗'
  const attr = pennants.geometry.getAttribute('position')
  const rest = attr.array.slice()
  const metal = parts()
  const profile = [
    [0.075, 0],
    [0.09, -0.09],
    [0.22, -0.16],
    [0.26, -0.25],
    [0.31, -0.54],
    [0.4, -0.62],
    [0.4, -0.68],
    [0.34, -0.68],
    [0.27, -0.55],
    [0.17, -0.28],
    [0, -0.24],
  ]
  const point = (i: number, j: number): Point => {
    const angle = (i * Math.PI) / 12
    const [r, y] = profile[j]
    return [Math.cos(angle) * r, y, Math.sin(angle) * r]
  }
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < profile.length - 1; j++) {
      const shine = 0.77 + 0.42 * Math.cos((i * Math.PI) / 12 - 2.5)
      metal.quad(
        point(i, j),
        point(i + 1, j),
        point(i + 1, j + 1),
        point(i, j + 1),
        j >= 7 ? 0x68351a : j === 5 ? 0xffda75 : brass,
        shine,
      )
    }
  const bell = metal.finish()
  bell.name = '栈桥的铜钟'
  bell.position.set(...pivot)
  const tongue = parts()
  tongue.beam([0, -0.2, 0], [0, -0.91, 0], 0.04, wood)
  tongue.box(0, -0.75, 0, 0.14, 0.146, 0.14, brass)
  tongue.beam([0, -0.9, 0], [0, -1.43, 0], 0.029, rope)
  tongue.box(0, -1.45, 0, 0.084, 0.17, 0.084, 0xe54a28)
  const clapper = tongue.finish()
  bell.add(clapper)
  const group = new Group()
  group.add(pennants, bell)
  return {
    group,
    update(t: number, age: number) {
      const gust = age < 0 ? 0 : Math.exp(-1.5 * age) * Math.sin(9 * age)
      bell.rotation.z = 0.036 * Math.sin(t * 2.1) + 0.51 * gust
      clapper.rotation.z = -0.68 * gust + 0.06 * Math.sin(t * 2.5)
      for (let i = 0; i < attr.count; i++) {
        const x = rest[i * 3],
          y = rest[i * 3 + 1]
        const drop = 6.42 - 0.72 * Math.sin((Math.PI * (x - 30.2)) / 12) - y
        const breeze = swell(x + harbourOrigin.x, pierBell.z, t)
        const wave = Math.sin(x * 2.9 - 5.5 * t + drop * 3.1)
        const dx = drop * (0.23 + 0.39 * breeze + 0.09 * wave)
        const dz = drop * (0.18 + 0.34 * breeze + 0.13 * wave)
        attr.setXYZ(
          i,
          x + dx,
          y + drop - Math.sqrt(Math.max(0, drop * drop - dx * dx - dz * dz)),
          lineZ + dz,
        )
      }
      attr.needsUpdate = true
    },
  }
}
