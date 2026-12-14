import { Group } from 'three'
import { parts, type Point } from './geometry.ts'
import { route } from './flight.ts'

const tau = Math.PI * 2
const chalk = 0xfff4d9,
  iron = 0x24425a,
  red = 0xd7482b
const tile = [0xd34420, 0xf06932, 0xbb4026, 0xdb492c, 0xf6843d]
const plaster = [0xffedad, 0xfff2d7, 0xf9b776, 0xffdc88, 0xffead3]
const wood = [0x18878d, 0x1e646f, 0x49766b, 0x3b81a5]

function settlement(town: boolean) {
  const group = new Group()
  const { quad, tri, beam, box, finish } = parts()
  let seed = town ? 153 : 529
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const pick = (palette: number[]) => palette[Math.floor(rand() * palette.length)]
  function ring(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    top: number,
    color: number,
    n = 16,
  ) {
    function p(i: number, j: number): Point {
      const a = (i * tau) / n
      return [x + Math.cos(a) * (j ? top : r), y + h * j, z + Math.sin(a) * (j ? top : r)]
    }
    for (let i = 0; i < n; i++) {
      quad(
        p(i, 0),
        p(i + 1, 0),
        p(i + 1, 1),
        p(i, 1),
        color,
        0.71 + 0.35 * Math.cos(((i + 0.5) * tau) / n - 2.14),
      )
      if (top) tri([x, y + h, z], p(i, 1), p(i + 1, 1), color, 1.04)
    }
  }
  // A low-poly crown with a shifted top and distinct sunlit facets.
  function crown(x: number, y: number, z: number, r: number, h: number, color: number, n = 8) {
    const a0 = rand() * tau
    const rim: Point[] = []
    for (let i = 0; i < n; i++) {
      const a = a0 + (i * tau) / n
      rim.push([x + r * Math.cos(a), y + h * (0.31 + 0.26 * rand()), z + r * Math.sin(a)])
    }
    for (let i = 0; i < n; i++) {
      const a = rim[i],
        b = rim[(i + 1) % n]
      const l = 0.72 - 0.22 * Math.cos(a0 + (i * tau) / n + 0.72) + 0.17 * rand()
      tri(a, b, [x - 0.2 * r, y + h, z + 0.14 * r], color, l)
      tri(a, b, [x, y, z], color, l * 0.46)
    }
  }

  // A terraced grass hill bounded by a rough sandstone waterline.
  const radius = town ? 28 : 23,
    summit = town ? 11 : 8
  const height = (r: number) => 2.75 + (summit - 2.75) * Math.max(0, 1 - (r * r) / (radius * radius))
  const ground = (x: number, z: number) => height(Math.hypot(x, z))
  const n = 80
  const radiusAt = (i: number) =>
    radius *
    (0.99 +
      0.044 * Math.cos((3 * i * tau) / n) +
      0.036 * Math.sin((7 * i * tau) / n) +
      0.013 * Math.cos((17 * i * tau) / n))
  function point(i: number, j: number): Point {
    const r = radiusAt(i) * Math.min(1, j / 7)
    const a = (i * tau) / n
    const size = j < 8 ? r : r + (j === 8 ? 0.3 : 1.32)
    return [size * Math.cos(a), j < 8 ? height(r) : j === 8 ? 2 : 0.025, size * Math.sin(a)]
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 9; j++) {
      const c = j < 7 ? (town ? 0x98bd44 : 0xb3c851) : j === 7 ? 0xb79b60 : 0x8d7971
      const light =
        j < 7
          ? 0.91 + 0.12 * rand() + 0.07 * Math.sin((tau * i) / n)
          : 0.78 + 0.35 * Math.sin((tau * i) / n) + rand() * 0.15
      quad(point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1), c, light)
    }
    const [x, , z] = point(i, 9)
    const rock = pick([0x827876, 0xa5977d, 0xaaa38d, 0x827577, 0xb3a98d])
    crown(x, -0.68, z, 1 + rand() * 1.8, 1.36 + rand() * 2.14, rock, 6)
    if (i % 3 === 0) crown(x * 1.09, -0.55, z * 1.09, 0.7 + rand(), 0.95 + rand(), rock, 6)
    const rim = (j: number, k: number): Point => {
      const [x, , z] = point(j, 9)
      const scale = 1.055 + k * 0.011 + 0.031 * Math.cos(j * 1.3)
      return [x * scale, 0.04, z * scale]
    }
    if (i % 6 !== 0) quad(rim(i, 0), rim(i, 1), rim(i + 1, 1), rim(i + 1, 0), 0xd3ffec)
  }

  // Ground contact for vegetation. Sample the same hill as the grass mesh.
  function shade(x: number, z: number, r: number) {
    const p = (i: number): Point => {
      const a = (tau * i) / 9
      const dx = x + Math.cos(a) * r,
        dz = z + Math.sin(a) * r * 0.74
      return [dx, ground(dx, dz) + 0.025, dz]
    }
    for (let j = 0; j < 9; j++) tri([x, ground(x, z) + 0.025, z], p(j), p(j + 1), 0x719738)
  }
  const occupied: number[][] = []
  function house(x: number, z: number, w: number, d: number, levels: number) {
    const y = ground(x, z),
      h = 2.4 * levels + 0.65
    occupied.push([x, z, Math.max(w, d) * 0.7])
    const wall = pick(plaster),
      roof = pick(tile),
      shutter = pick(wood)
    const eave = y + h,
      ridge = eave + w * 0.31,
      r = w * 0.57
    // The stone base extends down the slope. Bright reveals on the windows
    // and dark strips below the eaves keep the facade legible at a distance.
    box(x, y - 1.23, z, w + 0.48, 3.16, d + 0.48, 0xbda781)
    box(x, y + h * 0.5, z, w, h, d, wall)
    box(x, eave - 0.2, z, w + 0.04, 0.38, d + 0.04, 0x926047)
    for (const s of [-1, 1]) {
      const front = z + s * d * 0.5
      tri([x - w * 0.5, eave, front], [x + w * 0.5, eave, front], [x, ridge, front], wall, 0.92)
      box(x, ridge - 0.84, front, 0.58, 0.69, 0.09, iron)
      const a = z - d * 0.5 - 0.36,
        b = z + d * 0.5 + 0.36
      const end = x + s * r
      quad(
        [x, ridge, a],
        [x, ridge, b],
        [end, eave - 0.12, b],
        [end, eave - 0.12, a],
        roof,
        s === 1 ? 0.67 : 1.15,
      )
      box(end, eave - 0.16, z, 0.16, 0.19, d + 0.8, 0x843725)
      for (let i = 1; i < 7; i++) {
        const u = i / 7
        const dx = x + s * u * r,
          dy = ridge + (eave - 0.12 - ridge) * u
        quad(
          [dx, dy + 0.016, a],
          [dx, dy + 0.016, b],
          [dx + s * 0.054, dy, b],
          [dx + s * 0.054, dy, a],
          0x992e1e,
          s === 1 ? 0.5 : 0.85,
        )
      }
      {
        const f = front
        for (let level = 0; level < levels; level++) {
          const wy = y + 1.47 + level * 2.36
          for (let k = -1; k <= 1; k++) {
            const wx = x + w * k * 0.306
            const door = !level && !k
            box(wx, wy - (door ? 0.24 : 0), f, 0.91, door ? 1.91 : 1.32, 0.16, chalk)
            box(wx, wy - (door ? 0.24 : 0), f, 0.72, door ? 1.74 : 1.13, 0.2, door ? shutter : iron)
            if (!door) {
              box(wx, wy, f, 0.045, 1.13, 0.23, chalk)
              box(wx, wy + 0.17, f, 0.73, 0.046, 0.23, chalk)
              for (const l of [-1, 1]) box(wx + l * 0.58, wy, f, 0.27, 1.2, 0.12, shutter)
              box(wx, wy - 0.66, f, 0.99, 0.15, 0.43, 0xe2c195)
            }
          }
        }
      }
      for (const u of [-0.23, 0.23])
        for (let j = 0; j < levels; j++) {
          const wy = y + 1.53 + j * 2.34
          box(x + s * w * 0.5, wy, z + d * u, 0.14, 1.39, 1.04, chalk)
          box(x + s * w * 0.5, wy, z + d * u, 0.18, 1.17, 0.8, 0x325569)
          box(x + s * w * 0.5, wy, z + d * u, 0.2, 1.16, 0.068, chalk)
        }
    }
    box(x, ridge + 0.01, z, 0.21, 0.22, d + 0.89, 0xf18348)
    box(x + w * 0.27, ridge - 0.37, z - 0.63, 0.62, 1.95, 0.68, wall)
    box(x + w * 0.27, ridge + 0.65, z - 0.63, 0.81, 0.2, 0.86, 0x96482e)
    if (levels > 1) {
      for (let i = 0; i < 11; i++) {
        const xx = x - w * 0.45 + i * w * 0.082
        const zz = z + d * 0.5
        quad(
          [xx, y + 2.6, zz],
          [xx + w * 0.083, y + 2.6, zz],
          [xx + w * 0.083, y + 2.16, zz + 1.15],
          [xx, y + 2.16, zz + 1.15],
          i % 2 ? chalk : shutter,
        )
      }
    }
  }
  const rotors: Group[] = []
  const lamp = parts()
  if (town) {
    // Lantern, gallery, iron rail, tapered masonry and a copper-capped roof.
    const y = summit
    occupied.push([0, 0, 4.4])
    ring(0, y - 0.6, 0, 3.16, 1.24, 2.78, 0xb39b7a)
    for (let j = 0; j < 4; j++)
      ring(0, y + 0.64 + 2.93 * j, 0, 2.76 - 0.26 * j, 2.93, 2.5 - 0.26 * j, j % 2 ? red : chalk)
    for (let i = 0; i < 4; i++) box(0, y + 1.97 + i * 2.96, 2.56 - i * 0.26, 0.65, 1.15, 0.21, iron)
    ring(0, y + 12.36, 0, 1.79, 0.56, 2.55, iron)
    ring(0, y + 12.92, 0, 2.56, 0.26, 2.56, chalk)
    ring(0, y + 13.1, 0, 1.48, 2.77, 1.48, 0x24506a)
    for (let i = 0; i < 16; i++) {
      const p = (i: number, h: number, r: number): Point => [
        r * Math.cos((tau * i) / 16),
        y + h,
        r * Math.sin((tau * i) / 16),
      ]
      beam(p(i, 13, 2.39), p(i, 14.18, 2.39), 0.047, iron)
      beam(p(i, 14.17, 2.39), p(i + 1, 14.17, 2.39), 0.054, iron)
      lamp.quad(
        p(i, 13.66, 1.51),
        p(i + 0.83, 13.66, 1.51),
        p(i + 0.83, 15.62, 1.51),
        p(i, 15.62, 1.51),
        0xffe8a3,
      )
    }
    ring(0, y + 15.88, 0, 1.97, 1.42, 0.44, red)
    ring(0, y + 17.3, 0, 0.31, 1.52, 0.068, iron)
    tri([0, y + 18.78, 0], [2.35, y + 18.32, 0], [0, y + 17.8, 0], red)
    house(-7, 2, 5.45, 5.5, 1)
    house(-16, 9, 6.2, 5.7, 2)
    house(-7, 12.8, 6.8, 6.1, 2)
    house(2.7, 10, 6.4, 5.1, 1)
    house(11.3, 8.3, 6.51, 5.46, 2)
    house(17, 0, 5.9, 5.6, 1)
    house(12, -8.5, 6.3, 4.8, 2)
    house(1, -12, 6, 5, 1)
    house(-10, -13, 6.5, 5.5, 2)
    house(-18, -3, 6.8, 5.1, 1)
    house(18, 13.2, 5.2, 4.1, 1)
    house(8, 18.6, 5.6, 5.1, 1)
    house(-0.7, 22, 5.4, 4.4, 1)
    // Mooring pier, sun-bleached railings and a line of coloured pennants.
    for (let i = 0; i < 27; i++)
      box(30.2 + i * 0.52, 1.32, 6, 0.5, 0.22, 3.4, pick([0xbc7d49, 0xd09560, 0xcd9257]))
    for (let i = 0; i < 6; i++)
      for (const s of [-1, 1]) {
        const x = 30.2 + i * 2.69,
          z = 6 + s * 1.48
        box(x, 1.01, z, 0.25, 2.02, 0.25, 0x74513b)
        box(x, 1.9, z, 0.27, 0.14, 0.27, chalk)
      }
    for (const x of [-10, 3.5]) beam([x, 4, 18], [x, 10.42, 18], 0.075, iron)
    const rope = (i: number): Point => [-10 + i * 0.75, 10.42 - 1.2 * Math.sin((i * Math.PI) / 18), 18]
    for (let i = 0; i < 18; i++) {
      const p = rope(i)
      beam(p, rope(i + 1), 0.024, iron)
      tri(p, rope(i + 0.85), [p[0] + 0.44, p[1] - 0.89, 18.2], pick([red, chalk, 0xffbd36, 0x3778ac]))
    }
  } else {
    for (const [x, z, size] of [
      [0, 0, 1],
      [-10, -7, 0.72],
    ]) {
      const y = ground(x, z)
      occupied.push([x, z, 4])
      ring(x, y - 1, z, 3.25 * size, 1 + 8 * size, 1.87 * size, chalk, 12)
      ring(x, y + 8 * size, z, 2.51 * size, 2.82 * size, 0.16, 0x9c3629)
      box(x, y + 1.12, z + 2.92 * size, 1.5, 2.43, 0.19, iron)
      const rotor = new Group()
      const blade = parts()
      blade.beam([0, 0, -1], [0, 0, 0.61], 0.42, iron)
      for (const s of [-1, 1]) {
        blade.beam([0, 0, 0], [0, 7.62 * s, 0], 0.127, 0x744631)
        blade.beam([0, 0, 0], [7.62 * s, 0, 0], 0.127, 0x744631)
        blade.quad(
          [0, 1.15 * s, 0],
          [0, s * 7.6, 0],
          [s * 1.36, s * 7.6, 0.27],
          [s * 0.66, 1.15 * s, 0.13],
          chalk,
        )
        blade.quad(
          [s * 1.15, 0, 0],
          [s * 7.6, 0, 0],
          [s * 7.6, -s * 1.36, 0.27],
          [s * 1.15, -s * 0.66, 0.13],
          chalk,
        )
        for (let j = 2; j < 8; j++) {
          blade.beam([0, j * s, 0.02], [(0.56 + j * 0.107) * s, j * s, 0.29], 0.041, 0x956243)
          blade.beam([s * j, 0, 0.02], [s * j, -s * (0.56 + j * 0.107), 0.29], 0.041, 0x956243)
        }
      }
      rotor.add(blade.finish())
      rotor.position.set(x, y + 7.6 * size, z + 3.15 * size)
      rotor.scale.setScalar(size)
      rotors.push(rotor)
      group.add(rotor)
    }
    house(9, 5.8, 6, 5, 1)
    house(-8, 9, 5, 5, 1)
  }
  for (let i = 0; i < 190; i++) {
    const a = rand() * tau,
      r = (0.18 + 0.77 * Math.sqrt(rand())) * radius
    const x = r * Math.cos(a),
      z = r * Math.sin(a),
      y = ground(x, z)
    if (occupied.some(([a, b, d]) => Math.hypot(x - a, z - b) < d + 0.75)) continue
    const tall = rand() < 0.24
    const h = tall ? 3.9 + rand() * 4.35 : 1.34 + rand() * 3.1
    if (r < radius * 0.87) shade(x + 0.44, z - 0.12, tall ? 1.27 : h * 0.58)
    crown(
      x,
      y - 0.27,
      z,
      tall ? 0.91 : h * 0.49,
      h,
      tall ? pick([0x175e54, 0x13635c, 0x184f47]) : pick([0x73ab37, 0x398749, 0x8fbd43, 0x277854]),
      7,
    )
    if (!tall) crown(x - 0.55, y + 0.72, z + 0.43, h * 0.37, h * 0.78, 0xa9c946, 6)
  }
  for (let i = 0; i < 580; i++) {
    const a = rand() * tau,
      r = (0.16 + 0.77 * Math.sqrt(rand())) * radius
    const x = r * Math.cos(a),
      z = r * Math.sin(a),
      y = ground(x, z)
    const c = pick([0xffe790, chalk, 0xff8755, 0xe8f5a1])
    tri([x - 0.13, y, z], [x + 0.17, y, z + 0.1], [x, y + rand() * 0.37 + 0.13, z], c)
  }
  const light = lamp.finish()
  light.visible = false
  group.add(finish(), light)
  return {
    group,
    update(t: number, lit: boolean) {
      if (town) light.visible = lit
      rotors.forEach((r, i) => (r.rotation.z = t * (0.45 + i * 0.089) + i))
    },
  }
}

export function createIslands() {
  const town = settlement(true),
    mill = settlement(false)
  town.group.position.set(route[2].x, 0, route[2].z)
  mill.group.position.set(route[1].x, 0, route[1].z)
  return {
    town: town.group,
    mill: mill.group,
    update(t: number, lit: boolean) {
      town.update(t, lit)
      mill.update(t, lit)
    },
  }
}
