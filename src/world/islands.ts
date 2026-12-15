import { shopHours } from './bakery.ts'
import { pierDetails } from './pier.ts'
import { garden, sleepingCat, curtains, roofTiles, trimWindows } from './lane.ts'
import { harbour } from './harbour.ts'
import { bakery, finishHouse, quayDetails, clothesline } from './street.ts'
import { meadow } from './meadow.ts'
import { swell } from './breeze.ts'
import { Group } from 'three'
import { parts, type Point } from './geometry.ts'
import { windowGlow } from './windowGlow.ts'
import { sprigs } from './sprigs.ts'
import { sunlight } from './sunlight.ts'
import { route } from './flight.ts'

export const coastRadius = { town: 28, mill: 23 }
const tau = Math.PI * 2
const chalk = 0xfff4d9,
  iron = 0x24425a,
  red = 0xd7482b
const tile = [0xd34420, 0xf06932, 0xbb4026, 0xdb492c, 0xf6843d]
const plaster = [0xffedad, 0xfff2d7, 0xf9b776, 0xffdc88, 0xffead3]
const wood = [0x18878d, 0x1e646f, 0x49766b, 0x3b81a5]

function settlement(town: boolean) {
  const group = new Group()
  const batch = parts()
  const { quad, tri, beam, box, finish } = batch
  const grow = town ? sprigs(batch) : undefined
  const shine = town ? windowGlow() : undefined
  const panes = [parts(), parts(), parts()]
  function windowLight(x: number, y: number, z: number, side: number, gable: boolean) {
    const index = Math.abs(Math.floor(x * 17 + y * 9 + z * 3)) % 5
    if (index === 4) return
    shine?.place(x, y, z, side, gable, index % 3)
    panes[index % 3].box(
      x, y, z,
      gable ? 0.702 : 0.006, gable ? 1.1 : 1.13, gable ? 0.006 : 0.78,
      [0xffca68, 0xffe8a3, 0xffa951][index % 3],
    )
  }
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

  // Low, overlapping foliage lobes give the village a softer silhouette.
  function foliage(x: number, y: number, z: number, r: number, h: number, ink: number) {
    if (town) batch.coat('crown')
    const start = rand() * tau
    const rows: Point[][] = []
    for (let k = 0; k < 3; k++) {
      const rim: Point[] = []
      for (let i = 0; i < 8; i++) {
        const a = start + ((i + 0.28 * k) * tau) / 8
        const w = (0.91 + 0.17 * rand()) * r * [0.66, 1, 0.7][k]
        rim.push([x + w * Math.cos(a), y + h * (0.18 + k * 0.33 + rand() * 0.095), z + w * Math.sin(a)])
      }
      rows.push(rim)
    }
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      const sun = 0.24 * Math.cos(start + (i * tau) / 8 - 2.25) + 0.12 * rand()
      tri(rows[0][i], rows[0][j], [x, y, z], ink, 0.39)
      for (let k = 0; k < 2; k++)
        quad(rows[k][i], rows[k][j], rows[k + 1][j], rows[k + 1][i], ink, 0.53 + 0.27 * k + sun)
      tri(rows[2][i], rows[2][j], [x - r * 0.14, y + h, z + r * 0.12], ink, 1.1 + sun)
    }
    if (grow) {
      grow(x, y, z, r, h, ink)
      batch.coat('plain')
    }
  }

  // A terraced grass hill bounded by a rough sandstone waterline.
  const radius = town ? coastRadius.town : coastRadius.mill,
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
      if (town && (j === 0 || j === 7)) batch.coat(j ? 'plain' : 'grass')
      quad(point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1), c, light)
    }
    const [x, , z] = point(i, 9)
    const rock = pick([0x827876, 0xa5977d, 0xaaa38d, 0x827577, 0xb3a98d])
    crown(x, -0.68, z, 1 + rand() * 1.8, 1.36 + rand() * 2.14, rock, 6)
    if (town && x > 0)
      for (let k = 0; k < 5; k++) {
        const r = 0.53 + 0.31 * Math.cos(k * 2.4 + i)
        const a = ((i + (0.24 * k - 0.48)) * tau) / n
        const u = Math.cos(a) * 31.4,
          v = Math.sin(a) * 31.4
        const tip: Point = [u + 0.16, r * 0.94, v + 0.12]
        const edge = (j: number): Point => [
          u + r * Math.cos((j * tau) / 7),
          0.02 + 0.18 * Math.sin(i + j),
          v + r * 0.81 * Math.sin((j * tau) / 7),
        ]
        for (let j = 0; j < 7; j++) tri(edge(j), edge(j + 1), tip, rock, 0.77 + 0.23 * Math.sin(j + 3))
      }
    if (i % 3 === 0) crown(x * 1.09, -0.55, z * 1.09, 0.7 + rand(), 0.95 + rand(), rock, 6)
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
  // Limestone lanes curve around the row of houses, from the quay to
  // the tower. Keep the plant scatter clear of them.
  const path: number[][] = []
  function lane(nodes: number[][], width: number) {
    if (town) batch.coat('stone')
    for (let j = 1; j < nodes.length; j++) {
      const [x, z] = nodes[j - 1],
        dx = nodes[j][0] - x,
        dz = nodes[j][1] - z
      const len = Math.hypot(dx, dz),
        steps = Math.ceil(len / 0.68)
      const p = (i: number, s: number): Point => {
        const px = x + (dx * i) / steps - (s * dz) / len,
          pz = z + (dz * i) / steps + (s * dx) / len
        return [px, ground(px, pz) + 0.055, pz]
      }
      for (let i = 0; i < steps; i++) {
        path.push([x + (dx * i) / steps, z + (dz * i) / steps, width])
        const w = width * (0.95 + 0.04 * Math.sin(i))
        if (town) {
          const edges = [-width, -width * 0.38 + 0.14 * (i % 2), width * 0.34 + 0.18 * (i % 2), width]
          for (let k = 0; k < 3; k++) {
            const l = edges[k] + 0.008,
              r = edges[k + 1] - 0.008
            quad(
              p(i, l),
              p(i, r),
              p(i + 0.988, r),
              p(i + 0.988, l),
              [0xd7b592, 0xf4d4a6, 0xe9c599, 0xe6c9a9, 0xe4ba8f][(i * 3 + k * k + j) % 5],
            )
          }
        } else quad(p(i, -w), p(i, w), p(i + 0.98, w), p(i + 0.98, -w), i % 3 ? 0xe5c591 : 0xf2d7a5)
        for (const side of [-1, 1]) {
          const a = p(i, width * side),
            b = p(i + 1, width * side)
          quad(a, b, p(i + 1, side * (width + 0.16)), p(i, side * (width + 0.16)), 0xb99976)
          if (i % 4 === 0 && side === 1 && j === 1) {
            box(a[0], a[1] + 0.44, a[2], 0.14, 0.96, 0.14, chalk)
            if (i >= 4) {
              const last = p(i - 4, width)
              beam([last[0], last[1] + 0.7, last[2]], [a[0], a[1] + 0.7, a[2]], 0.053, 0xe5c7a6)
            }
          }
        }
      }
    }
    if (town) batch.coat('plain')
  }
  if (town) {
    lane(
      [
        [27, 6],
        [20.5, 6],
        [15.8, 4.3],
        [9, 4.1],
        [4, 5],
        [0, 4],
        [0, 1],
      ],
      0.83,
    )
    lane(
      [
        [-20, 14],
        [-14, 14.7],
        [-11.5, 16.8],
        [-3, 17.6],
        [2.7, 15],
        [6.7, 13.1],
        [7, 4.5],
        [6, -7.4],
        [1, -9.4],
      ],
      0.7,
    )
    lane(
      [
        [6.7, 13.1],
        [14, 12.85],
        [15.6, 9],
        [15.8, 4.3],
      ],
      0.64,
    )
  } else
    lane(
      [
        [3, 21],
        [0, 14],
        [1, 9],
        [0, 3],
      ],
      1.05,
    )
  const occupied: number[][] = []
  function house(x: number, z: number, w: number, d: number, levels: number) {
    const y = ground(x, z),
      h = 2.4 * levels + 0.65
    occupied.push([x, z, Math.max(w, d) * 0.7])
    const tint = pick(plaster),
      wall = x === 18 ? 0xffc68d : x === 11.3 ? 0xfff3e0 : x === -7 ? 0xf4b977 : tint,
      roof = pick(tile),
      shutter = pick(wood)
    const eave = y + h,
      ridge = eave + w * 0.31,
      r = w * 0.57
    // The stone base extends down the slope. Bright reveals on the windows
    // and dark strips below the eaves keep the facade legible at a distance.
    if (town) batch.coat('masonry')
    box(x, y - 1.23, z, w + 0.48, 3.16, d + 0.48, 0xbda781)
    if (town) batch.coat('stone')
    box(x, y + 0.25, z, w + 0.66, 0.19, d + 0.66, 0xe7cd9e)
    const doorZ = z + d / 2
    // Short flights of stone steps meet each downhill entrance.
    const drop = y + 0.34 - ground(x, doorZ + 1.65)
    if (drop > 0 && x !== 18) {
      const count = Math.max(2, Math.ceil(drop / 0.22))
      for (let i = 0; i < count; i++) {
        const top = y + 0.34 - (i * drop) / count
        box(
          x,
          top - 0.44,
          doorZ + 0.33 + ((i + 0.5) * 1.57) / count,
          1.8,
          0.88,
          1.58 / count,
          i % 2 ? 0xe4c492 : 0xdebe8d,
        )
      }
      for (const side of [-1, 1]) {
        const px = x + side * 0.94
        box(px, y + 0.52, doorZ + 0.44, 0.22, 0.92, 0.22, 0xe5c5a2)
        box(px, y + 0.52 - drop, doorZ + 1.84, 0.22, 0.93, 0.22, 0xe5c5a2)
        beam([px, y + 0.96, doorZ + 0.44], [px, y + 0.96 - drop, doorZ + 1.84], 0.055, iron)
      }
    }
    // Staggered limestone courses catch the light at the foot of the wall.
    for (let row = 0; row < 5; row++)
      for (let i = 0; i < 6; i++) {
        const dx = (i - 2.5 + (row % 2) * 0.28) * w * 0.156
        box(
          x + dx,
          y - 0.08 - row * 0.39,
          doorZ + 0.242,
          w * 0.15,
          0.359,
          0.048,
          (row + i) % 3 ? 0xb8a185 : 0xccb999,
        )
      }
    if (town) batch.coat('lime')
    box(x, y + h * 0.5, z, w, h, d, wall)
    if (town) batch.coat('plain')
    box(x, eave - 0.2, z, w + 0.04, 0.38, d + 0.04, 0x926047)
    for (const s of [-1, 1]) {
      const front = z + s * d * 0.5
      if (town) batch.coat('lime')
      tri([x - w * 0.5, eave, front], [x + w * 0.5, eave, front], [x, ridge, front], wall, 0.92)
      if (town) batch.coat('plain')
      if (x !== 18 || s < 0) box(x, ridge - 0.84, front, 0.58, 0.69, 0.09, iron)
      const a = z - d * 0.5 - 0.36,
        b = z + d * 0.5 + 0.36
      const end = x + s * r
      if (town) batch.coat('clay')
      quad(
        [x, ridge, a],
        [x, ridge, b],
        [end, eave - 0.12, b],
        [end, eave - 0.12, a],
        roof,
        s === 1 ? 0.67 : 1.15,
      )
      box(end, eave - 0.16, z, 0.16, 0.19, d + 0.8, 0x843725)
      if (town && z > 0) roofTiles(batch, x, z, w, d, eave, ridge, s)
      else
        for (let i = 0; i <= 16; i++) {
          const line = a + ((b - a) * i) / 16
          quad(
            [x, ridge + 0.042, line],
            [end, eave - 0.078, line],
            [end, eave - 0.12, line + 0.074],
            [x, ridge, line + 0.074],
            i % 3 ? 0xff9256 : 0xf47840,
            s === 1 ? 0.56 : 0.97,
          )
        }
      if (town) batch.coat('plain')
      // Overhanging verge, gutters and rain pipe.
      beam([x, ridge, front + s * 0.37], [end, eave - 0.13, front + s * 0.37], 0.088, 0xf3804b)
      box(end - s * 0.25, eave - h * 0.51, front, 0.12, h, 0.12, 0x4b6467)
      if (!town || z <= 0)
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
          if (x === 18 && s > 0) continue
          for (let k = -1; k <= 1; k++) {
            const wx = x + w * k * 0.306
            const door = !level && !k
            box(wx, wy - (door ? 0.24 : 0), f, 0.91, door ? 1.91 : 1.32, 0.16, chalk)
            box(wx, wy - (door ? 0.24 : 0), f, 0.72, door ? 1.74 : 1.13, 0.2, door ? shutter : iron)
            if (!door) {
              windowLight(wx, wy, f + s * 0.102, s, true)
              box(wx, wy, f, 0.045, 1.13, 0.23, chalk)
              box(wx, wy + 0.17, f, 0.73, 0.046, 0.23, chalk)
              for (const l of [-1, 1]) box(wx + l * 0.58, wy, f, 0.27, 1.2, 0.12, shutter)
              box(wx, wy - 0.66, f, 0.99, 0.15, 0.43, 0xe2c195)
              if (level === levels - 1 && k !== 0) {
                box(wx, wy - 0.62, f + s * 0.24, 0.89, 0.22, 0.25, 0xa45331)
                box(wx, wy - 0.45, f + s * 0.24, 0.95, 0.18, 0.28, 0x4b772f)
                for (let bud = 0; bud < 5; bud++) {
                  const px = wx - 0.33 + bud * 0.166
                  box(
                    px,
                    wy - 0.35 + 0.062 * Math.sin(bud + x),
                    f + s * 0.35,
                    0.104,
                    0.106,
                    0.11,
                    bud % 2 ? 0xff5870 : chalk,
                  )
                }
              }
            }
          }
        }
      }
      for (const u of [-0.23, 0.23])
        for (let j = 0; j < levels; j++) {
          const wy = y + 1.53 + j * 2.34
          box(x + s * w * 0.5, wy, z + d * u, 0.14, 1.39, 1.04, chalk)
          box(x + s * w * 0.5, wy, z + d * u, 0.18, 1.17, 0.8, 0x325569)
          windowLight(x + s * (w * 0.5 + 0.092), wy, z + d * u, s, false)
          box(x + s * w * 0.5, wy, z + d * u, 0.2, 1.16, 0.068, chalk)
        }
    }
    box(x, ridge + 0.01, z, 0.21, 0.22, d + 0.89, 0xf18348)
    box(x + w * 0.27, ridge - 0.37, z - 0.63, 0.62, 1.95, 0.68, wall)
    box(x + w * 0.27, ridge + 0.65, z - 0.63, 0.81, 0.2, 0.86, 0x96482e)
    if (town && z > 0 && x !== 18) trimWindows(batch, x, y, doorZ, w, levels)
    if (town) finishHouse(batch, x, z, w, d, y, levels, shutter)
    if (levels > 1 && x > 0) {
      const span = w * 0.86
      box(x, y + 3.02, doorZ + 0.58, span, 0.21, 1.36, 0xd8985c)
      box(x, y + 3.88, doorZ + 1.17, span, 0.12, 0.13, shutter)
      for (let k = -7; k <= 7; k++)
        box(x + (k * span) / 14, y + 3.45, doorZ + 1.17, 0.062, 0.88, 0.067, shutter)
      for (const side of [-1, 1]) {
        const edge = x + (side * span) / 2
        box(edge, y + 3.87, doorZ + 0.59, 0.094, 0.11, 1.18, shutter)
        beam([edge, y + 1.86, doorZ], [edge, y + 3, doorZ + 1.07], 0.097, 0x9f5935)
      }
    } else if (levels > 1) {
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
    batch.coat('lime')
    ring(0, y - 0.6, 0, 3.16, 1.24, 2.78, 0xb39b7a)
    for (let j = 0; j < 4; j++)
      ring(0, y + 0.64 + 2.93 * j, 0, 2.76 - 0.26 * j, 2.93, 2.5 - 0.26 * j, j % 2 ? red : chalk)
    batch.coat('plain')
    for (let i = 0; i < 4; i++) {
      const yy = y + 1.97 + i * 2.96,
        zz = 2.65 - i * 0.26
      box(0, yy, zz, 0.71, 1.19, 0.2, iron)
      box(0, yy - 0.58, zz + 0.09, 0.87, 0.12, 0.26, chalk)
      box(0, yy, zz + 0.13, 0.062, 1.08, 0.06, chalk)
      box(0, yy + 0.16, zz + 0.13, 0.71, 0.075, 0.07, chalk)
    }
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
    lane(
      [
        [18, 20.2],
        [15.35, 19.6],
        [13.35, 16.1],
        [14, 12.85],
      ],
      0.68,
    )
    occupied.push([18, 17.7, 2.6])
    // Postbox beside the quay, in the same red as the paper aeroplane.
    const post = ground(23.86, 7.68)
    ring(23.86, post - 0.14, 7.68, 0.4, 0.29, 0.33, iron)
    ring(23.86, post + 0.15, 7.68, 0.33, 1.14, 0.34, red)
    ring(23.86, post + 1.29, 7.68, 0.4, 0.21, 0.16, 0xfe6739)
    box(23.86, post + 0.98, 8.02, 0.42, 0.12, 0.06, iron)
    box(23.86, post + 0.63, 8.02, 0.33, 0.24, 0.05, chalk)
    // Mooring pier, sun-bleached railings and a line of coloured pennants.
    for (let i = 0; i < 12; i++) {
      const x = 25.48 + 0.392 * i
      const y = 4.18 - i * 0.238
      box(x, y - 0.42, 6, 0.402, 0.84, 3.12, i % 2 ? 0xc99b6e : 0xd7ad7d)
      for (const k of [-1, 1]) if (i % 3 === 0) box(x, y + 0.33, 6 + k * 1.4, 0.13, 0.98, 0.13, iron)
    }
    for (const k of [-1, 1]) beam([25.48, 4.96, 6 + k * 1.4], [30.2, 2.08, 6 + k * 1.4], 0.071, iron)
    batch.coat('timber')
    for (let i = 0; i < 27; i++)
      box(30.2 + i * 0.52, 1.32, 6, 0.5, 0.22, 3.4, pick([0xbc7d49, 0xd09560, 0xcd9257]))
    batch.coat('plain')
    for (let i = 0; i < 6; i++)
      for (const s of [-1, 1]) {
        const x = 30.2 + i * 2.69,
          z = 6 + s * 1.48
        box(x, 1.01, z, 0.25, 2.02, 0.25, 0x74513b)
        box(x, 1.9, z, 0.27, 0.14, 0.27, chalk)
      }
    for (let i = 0; i < 3; i++) {
      box(32.5 + i * 0.87, 1.91, 5.23, 0.79, 0.93, 0.83, 0x9d633f)
      box(32.5 + i * 0.87, 2.35, 5.23, 0.84, 0.09, 0.86, 0xedbb72)
    }
    garden(batch, ground)
    quayDetails(batch, panes[0], ground)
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
  const shop = town ? bakery(batch, panes[0], ground) : undefined
  if (shop) group.add(shop.group)
  const kitten = town ? sleepingCat() : undefined
  const lace = town ? curtains(ground(11.3, 8.3)) : undefined
  if (kitten && lace) group.add(kitten.cat, lace.mesh)
  const pier = town ? pierDetails(batch) : undefined
  if (pier) group.add(pier.group)
  const port = town ? harbour(ground) : undefined
  if (port) group.add(port.group)
  const laundry = town ? clothesline(batch, ground) : undefined
  laundry?.items.forEach(({ mesh }) => group.add(mesh))
  for (let i = 0; i < 162; i++) {
    const a = rand() * tau,
      r = (0.18 + 0.77 * Math.sqrt(rand())) * radius
    const x = r * Math.cos(a),
      z = r * Math.sin(a),
      y = ground(x, z)
    if (occupied.some(([a, b, d]) => Math.hypot(x - a, z - b) < d + 0.75)) continue
    if (path.some(([a, b, w]) => Math.hypot(x - a, z - b) < w + 1.06)) continue
    // Keep the sea-facing slope open between the track and the two mills.
    if (!town && z > -2 && Math.abs(x) < 16 && (z > 2 || x > 0)) continue
    if (town && ((x > 9 && z > 11.5) || (x > 19 && z > -1 && z < 13))) continue
    const tall = rand() < 0.24
    const h = tall ? 3.9 + rand() * 4.35 : 1.34 + rand() * 3.1
    if (r < radius * 0.87) shade(x + 0.44, z - 0.12, tall ? 1.27 : h * 0.58)
    box(x, y + h * 0.18, z, 0.22, h * 0.57, 0.22, 0x684633)
    if (tall) {
      const color = pick([0x175e54, 0x13635c, 0x184f47])
      foliage(x, y + 0.4, z, 0.78, h * 0.72, color)
      if (town) batch.coat('crown')
      crown(x - 0.07, y + h * 0.39, z, 0.64, h * 0.66, color, 7)
      if (grow) {
        grow(x - 0.07, y + h * 0.39, z, 0.64, h * 0.66, color, true)
        batch.coat('plain')
      }
    } else {
      const color = pick([0x4c9139, 0x619c2c, 0x25724c, 0x397f43])
      foliage(x, y + h * 0.19, z, h * 0.49, h * 0.82, color)
      foliage(x - h * 0.29, y + h * 0.27, z + h * 0.17, h * 0.34, h * 0.62, 0x86b837)
      foliage(x + h * 0.21, y + h * 0.52, z + h * 0.12, h * 0.24, h * 0.55, 0x9bbf38)
    }
  }
  for (let i = 0; i < 580; i++) {
    const a = rand() * tau,
      r = (0.16 + 0.77 * Math.sqrt(rand())) * radius
    const x = r * Math.cos(a),
      z = r * Math.sin(a),
      y = ground(x, z)
    if (path.some(([a, b, w]) => Math.hypot(x - a, z - b) < w)) continue
    const c = pick([0xffe790, chalk, 0xff8755, 0xe8f5a1])
    tri([x - 0.13, y, z], [x + 0.17, y, z + 0.1], [x, y + rand() * 0.37 + 0.13, z], c)
  }
  const light = lamp.finish()
  light.visible = false
  light.userData.emissive = true
  light.material.transparent = true
  const spill = shine?.finish()
  if (spill) group.add(spill.mesh)
  const windows = panes.map((p) => {
    const m = p.finish()
    m.userData.emissive = true
    m.material.transparent = true
    m.visible = false
    group.add(m)
    return m
  })
  const field = meadow(radius, ground, occupied, path, town)
  group.add(field.mesh)
  const village = finish()
  const lightStreet = sunlight(village, town, radius, town ? field.mesh : undefined, shop?.awningY)
  group.add(village, light)
  return {
    group,
    update(t: number, lit: boolean, lamps: number, hour: number, bellAge = -1, together = false) {
      pier?.update(t, bellAge)
      let canopy = 0
      kitten?.update(t)
      lace?.update(t, swell(group.position.x + 11, group.position.z + 11, t))
      let kitchen = false
      if (shop && port) {
        const state = shopHours(hour, together)
        canopy = state.canopy
        kitchen = state.kitchen
        shop.update(state, together)
        port.update(t, hour, lamps, state.oven)
      }
      lightStreet(lamps, t, hour, canopy)
      if (laundry) laundry.update(t, hour, swell(group.position.x + 11, group.position.z + 12, t))
      field.update(t)
      if (town) {
        light.visible = lit || lamps > 0
        light.material.opacity = lit ? 1 : lamps
      }
      spill?.update(lamps, t)
      windows.forEach((m, i) => {
        m.material.opacity = Math.max(0, Math.min(1, lamps * 2.1 - i * 0.52))
        m.visible = m.material.opacity > 0
      })
      rotors.forEach((r, i) => {
        const breeze = swell(group.position.x + r.position.x, group.position.z + r.position.z, t)
        r.rotation.z = t * (0.51 + i * 0.089) + i + 0.091 * breeze
      })
      return kitchen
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
    update(t: number, lit: boolean, lamps = 0, hour = 12, bellAge = -1, together = false) {
      mill.update(t, lit, lamps, hour)
      return town.update(t, lit, lamps, hour, bellAge, together)
    },
  }
}
