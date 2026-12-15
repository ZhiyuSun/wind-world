import { shopFront, type shopHours } from './bakery.ts'
import { parts, type Point } from './geometry.ts'
import { MathUtils } from 'three'

type Batch = ReturnType<typeof parts>
type Height = (x: number, z: number) => number
const cream = 0xfff2cc,
  blue = 0x15616a,
  dark = 0x183f48,
  cherry = 0xce3c29,
  oak = 0x87482d
const tau = Math.PI * 2
// Low-poly curves for the loaves, terracotta, and small details on the pier.
export function oval(
  p: Batch,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  c: number,
  n = 8,
) {
  const pt = (i: number, j: number): Point => {
    const a = (tau * i) / n,
      b = Math.PI * (j / 4 - 0.5)
    return [
      x + rx * Math.sin(a) * Math.cos(b),
      y + ry * Math.sin(b),
      z + rz * Math.cos(a) * Math.cos(b),
    ]
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 4; j++) {
      const l = 0.44 + j * 0.21 + 0.13 * Math.cos(((i + 0.5) * tau) / n + 0.6)
      if (j === 0) p.tri(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), c, l)
      else if (j === 3) p.tri(pt(i, j), pt(i + 1, j), pt(i, j + 1), c, l)
      else p.quad(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), c, l)
    }
}

export function hoop(
  p: Batch,
  x: number,
  y: number,
  z: number,
  r: number,
  w: number,
  color: number,
  stripe?: number,
) {
  const at = (i: number): Point => [
    x + r * Math.cos((tau * i) / 24),
    y + r * Math.sin((tau * i) / 24),
    z,
  ]
  for (let i = 0; i < 24; i++) p.beam(at(i), at(i + 1), w, stripe && i % 6 < 2 ? stripe : color)
}

function flowers(p: Batch, x: number, y: number, z: number, r: number, count: number) {
  const { box, tri } = p
  box(x, y + 0.14, z, 2 * r, 0.28, 0.34, 0xad5839)
  box(x, y + 0.27, z, 2 * r + 0.04, 0.084, 0.38, 0xdf7744)
  box(x, y + 0.314, z, 2 * r - 0.04, 0.015, 0.31, 0x693524)
  for (let i = 0; i < count; i++) {
    const px = x + r * ((1.76 * (i + 0.5)) / count - 0.88),
      h = y + 0.48 + 0.12 * Math.sin(i * 4.1 + x),
      pz = z + 0.13 * Math.sin(2 * i)
    for (let j = 0; j < 5; j++) {
      const a = i + j * 2.4
      tri(
        [px - 0.06, y + 0.31, pz],
        [px + 0.06, y + 0.31, pz + 0.03],
        [px + 0.19 * Math.cos(a), h + 0.054 * Math.cos(a), pz + 0.23 * Math.sin(a)],
        j % 2 ? 0x347446 : 0x789d31,
      )
    }
    const c = [0xf83b52, 0xffb93f, cream, 0xff6976][i % 4]
    for (let j = 0; j < 5; j++) {
      const a = (j * tau) / 5
      p.tri(
        [px, h, pz + 0.07],
        [px + 0.092 * Math.sin(a), h + 0.086 * Math.cos(a), pz],
        [px + 0.08 * Math.sin(a + 0.94), h + 0.077 * Math.cos(a + 0.94), pz + 0.02],
        c,
      )
    }
  }
}
function bicycle(p: Batch, x: number, y: number, z: number) {
  const pt = (u: number, v: number): Point => [x + u, y + v, z]
  for (const s of [-1, 1]) {
    hoop(p, x + s * 0.515, y + 0.334, z, 0.322, 0.025, 0x2c3641)
    for (let i = 0; i < 6; i++)
      p.beam(
        pt(s * 0.515 + 0.3 * Math.cos(i * 0.524), 0.334 + 0.3 * Math.sin(i * 0.524)),
        pt(s * 0.515 - 0.3 * Math.cos(i * 0.524), 0.334 - 0.3 * Math.sin(i * 0.524)),
        0.005,
        0xcaccc1,
      )
  }
  const frame = [
    [-0.515, 0.334],
    [-0.17, 0.77],
    [-0.02, 0.315],
    [0.36, 0.726],
    [0.29, 0.95],
    [0.515, 0.334],
    [-0.22, 0.906],
  ]
  for (const [a, b] of [
    [0, 1],
    [1, 2],
    [2, 0],
    [1, 3],
    [3, 2],
    [4, 5],
    [1, 6],
  ])
    p.beam(pt(frame[a][0], frame[a][1]), pt(frame[b][0], frame[b][1]), 0.024, 0x1c868b)
  p.beam(pt(0.29, 0.95), pt(0.17, 1.03), 0.025, iron)
  p.box(x + 0.17, y + 1.03, z, 0.07, 0.052, 0.46, oak)
  oval(p, x - 0.22, y + 0.92, z, 0.158, 0.047, 0.089, oak)
  hoop(p, x - 0.02, y + 0.315, z + 0.045, 0.084, 0.018, iron)
  p.box(x + 0.55, y + 0.847, z, 0.29, 0.21, 0.32, 0xca8a42)
  for (let i = 0; i < 4; i++) p.box(x + 0.55, y + 0.765 + 0.053 * i, z, 0.305, 0.022, 0.338, 0xfed08a)
}
const iron = 0x384657
// Each facade gets a few small details. Keep the shopfront distinct at a distance.
export function finishHouse(
  p: Batch,
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  levels: number,
  trim: number,
) {
  const { box, beam } = p
  const front = z + d / 2
  for (const s of [-1, 1]) {
    const side = x + (s * w) / 2
    for (const u of [-0.23, 0.23])
      for (let i = 0; i < levels; i++) {
        const h = y + 1.53 + 2.34 * i,
          a = z + d * u
        box(side + s * 0.1, h - 0.69, a, 0.36, 0.12, 1.27, cream)
        box(side + s * 0.098, h + 0.15, a, 0.044, 0.054, 0.81, cream)
        for (const k of [-1, 1]) box(side + s * 0.066, h, a + k * 0.68, 0.096, 1.32, 0.288, trim)
        if (s > 0 && i === 0 && x > 5) {
          box(side + 0.21, h - 0.59, a, 0.32, 0.24, 1.06, oak)
          for (let j = 0; j < 6; j++) {
            box(
              side + 0.27,
              h - 0.41 + 0.04 * Math.sin(j * 4),
              a - 0.42 + 0.17 * j,
              0.29,
              0.18,
              0.22,
              j % 2 ? 0x5a8e38 : 0x376945,
            )
            box(
              side + 0.42,
              h - 0.34 + 0.062 * Math.cos(j),
              a - 0.42 + 0.17 * j,
              0.087,
              0.095,
              0.084,
              j % 3 ? 0xf85654 : cream,
            )
          }
        }
      }
    for (let j = 0; j < levels * 5; j++)
      box(side, y + 0.55 + 0.41 * j, front, 0.294, 0.355, 0.29, j % 2 ? 0xf3cc9c : 0xffe3ba)
    beam(
      [x, y + levels * 2.4 + 0.65 + 0.31 * w, front + 0.37],
      [x + s * w * 0.57, y + levels * 2.4 + 0.53, front + 0.37],
      0.065,
      cream,
    )
  }
  if (x === 18) return
  box(x, y + 1.77, front + 0.11, 0.51, 0.56, 0.03, dark)
  box(x, y + 1.77, front + 0.13, 0.03, 0.56, 0.02, cream)
  box(x + 0.242, y + 1.19, front + 0.145, 0.083, 0.1, 0.068, 0xeab953)
  if (x === 11.3) {
    for (const side of [-1, 1]) flowers(p, x + side * 1.78, y + 3.85, front + 1.23, 0.74, 10)
  }
}

export function bakery(p: Batch, lights: Batch, ground: Height) {
  const { beam, box } = p
  const y = ground(18, 13.2),
    z = 15.25,
    cx = 18
  const front = shopFront(y, z)
  const batches = [parts(), parts(), parts()]
  const canvas = parts(),
    entry = parts()
  const { quad, tri } = canvas
  p.coat('stone')
  // Apron of the shop, with a separate side landing for the delivery bike.
  for (let i = 0; i < 5; i++) {
    box(cx, y + 0.12 - i * 0.45, z + 1.04, 5.94, 0.46, 2.17, 0xca9e77)
  }
  for (let i = 0; i < 8; i++)
    box(15.44 + i * 0.733, y + 0.324, z + 1.03, 0.722, 0.067, 2.21, i % 3 ? 0xf7dbb0 : 0xeac89f)
  for (let i = 0; i < 12; i++) {
    const top = y + 0.35 - i * 0.187
    box(cx, top - 0.29, z + 2.265 + i * 0.24, 2.14, 0.58, 0.247, 0xc0a185)
    box(cx, top, z + 2.265 + i * 0.24, 2.22, 0.068, 0.27, 0xf8dbaf)
  }
  for (const s of [-1, 1]) {
    for (const i of [0, 5, 11])
      box(cx + s * 1.13, y + 0.67 - i * 0.187, z + 2.265 + i * 0.24, 0.1, 0.8, 0.1, dark)
    beam([cx + s * 1.13, y + 1.09, z + 2.265], [cx + s * 1.13, y - 0.967, z + 4.905], 0.057, oak)
    if (s < 0) flowers(p, cx - 2.18, y + 0.35, z + 1.92, 0.63, 10)
    else flowers(p, cx + 2.48, y + 0.35, z + 1.77, 0.46, 8)
  }
  p.coat('plain')
  // Joinery, transom, display racks and brass handle.
  box(cx, y + 1.36, z + 0.041, 4.92, 2.05, 0.12, dark)
  for (const s of [-1, 1]) {
    const x = cx + s * 1.49
    box(x, y + 1.23, z + 0.104, 1.59, 1.69, 0.088, blue)
    box(x, y + 1.53, z + 0.151, 1.43, 1.02, 0.027, 0x412f33)
    lights.box(x, y + 1.53, z + 0.168, 1.42, 1.01, 0.012, 0xffb856)
    for (const row of [0, 1]) {
      const base = y + 1.05 + row * 0.41
      box(x, base, z + 0.27, 1.53, 0.064, 0.27, 0xd58e49)
      for (let j = -1; j <= 1; j++) {
        const u = x + j * 0.451
        const tray = batches[1 + j * s]
        oval(
          tray,
          u,
          base + 0.14,
          z + 0.276,
          0.216,
          0.115,
          0.116,
          (row + j) % 2 ? 0xe2933a : 0xf6b957,
        )
        for (let k = -1; k <= 1; k++)
          tray.beam(
            [u + 0.087 * k - 0.028, base + 0.16, z + 0.391],
            [u + 0.087 * k + 0.028, base + 0.225, z + 0.354],
            0.013,
            0xffde91,
          )
      }
    }
    box(x, y + 1.001, z + 0.35, 1.65, 0.119, 0.51, cream)
    for (let i = -1; i <= 1; i++) box(x + i * 0.5, y + 0.673, z + 0.16, 0.429, 0.422, 0.06, 0x247681)
    box(x, y + 1.914, z + 0.355, 1.52, 0.049, 0.074, cream)
    for (let i = -1; i <= 1; i++) box(x + i * 0.716, y + 1.55, z + 0.387, 0.043, 1.044, 0.05, cream)
    box(cx + s * 2.4, y + 1.36, z + 0.2, 0.146, 2.09, 0.19, 0x27787a)
    box(cx + s * 0.607, y + 1.36, z + 0.2, 0.12, 2.11, 0.19, cream)
    box(cx + s * 2.77, y + 1.37, z + 1.28, 0.09, 2.02, 0.09, blue)
  }
  box(cx, y + 1.36, z + 0.116, 1.065, 2.02, 0.026, 0x402e2a)
  for (let i = 0; i < 10; i++)
    box(cx - 0.46 + i * 0.101, y + 0.94, z + 0.144, 0.09, 1.14, 0.015, i % 2 ? 0x6b4331 : 0x593927)
  box(cx, y + 1.53, z + 0.147, 1.04, 0.06, 0.022, 0xab6942)
  for (let i = 0; i < 3; i++)
    oval(p, cx - 0.34 + i * 0.332, y + 1.677, z + 0.14, 0.14, 0.107, 0.032, 0xc8823d)
  entry.box(cx, y + 1.36, z + 0.137, 1.04, 2.02, 0.13, blue)
  entry.box(cx, y + 1.64, z + 0.22, 0.81, 1.15, 0.058, 0x385264)
  for (const i of [-1, 0, 1]) {
    entry.box(cx + i * 0.403, y + 1.64, z + 0.26, 0.039, 1.15, 0.046, cream)
    entry.box(cx, y + 1.64 + i * 0.553, z + 0.26, 0.844, 0.04, 0.046, cream)
  }
  entry.box(cx, y + 0.72, z + 0.213, 0.805, 0.49, 0.045, 0x317b78)
  entry.box(cx + 0.42, y + 1.142, z + 0.3, 0.056, 0.3, 0.063, 0xffc765)
  // Curved canvas with a scalloped edge.
  const awning = (i: number, t: number): Point => [
    cx + (i - 6.5) * 0.423,
    y + 2.78 - 0.46 * t * t,
    z + 1.55 * t,
  ]
  for (let i = 0; i < 13; i++) {
    const color = i % 2 ? cream : cherry
    for (let j = 0; j < 6; j++)
      quad(
        awning(i, j / 6),
        awning(i + 1, j / 6),
        awning(i + 1, (j + 1) / 6),
        awning(i, (j + 1) / 6),
        color,
        1.09 - 0.039 * j,
      )
    const a = awning(i, 1),
      b = awning(i + 1, 1)
    const edge = (v: number): Point => [
      a[0] + v * 0.423,
      a[1] - 0.095 - 0.102 * Math.sin(Math.PI * v),
      a[2],
    ]
    for (let k = 0; k < 6; k++) tri(a, edge(k / 6), edge((k + 1) / 6), color, 0.83)
    tri(a, b, edge(1), color, 0.83)
  }
  // A gilded loaf in a teal oval above the awning.
  oval(p, cx, y + 3.59, z + 0.1, 1.024, 0.602, 0.15, oak, 24)
  oval(p, cx, y + 3.59, z + 0.162, 0.98, 0.56, 0.155, 0xebbc65, 24)
  oval(p, cx, y + 3.59, z + 0.205, 0.932, 0.512, 0.153, blue, 24)
  oval(p, cx, y + 3.59, z + 0.374, 0.593, 0.248, 0.12, 0xffb440, 16)
  for (let i = -1; i <= 1; i++)
    beam(
      [cx + i * 0.235 - 0.077, y + 3.56, z + 0.487],
      [cx + i * 0.235 + 0.061, y + 3.777, z + 0.45],
      0.032,
      cream,
    )
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      box(cx + s * (0.699 + 0.028 * i), y + 3.46 + 0.065 * i, z + 0.32, 0.077, 0.065, 0.021, cream)
  bicycle(p, 16.25, y + 0.36, z + 1.08)
  // Stone courses across the sloping shop foundation.
  for (const s of [-1, 1])
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 3; i++) {
        box(
          cx + s * (1.46 + i * 0.592 + (j % 2) * 0.03),
          y + 0.139 - 0.334 * j,
          z + 2.146,
          0.574,
          0.312,
          0.051,
          [0xc69b72, 0xddb892, 0xe6c5a1][(i + 2 * j) % 3],
        )
      }
  // Orange tree overlooking a low white fence on the uphill side.
  const gx = 11.86,
    gz = 15.27,
    gy = ground(gx, gz)
  beam([gx, gy - 0.16, gz], [gx - 0.04, gy + 1.98, gz], 0.124, oak)
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4,
      r = i * 0.089
    const tx = gx + Math.sin(a) * r,
      tz = gz + Math.cos(a) * r,
      ty = gy + 2.76 - 0.83 * r
    beam([gx, gy + 0.83, gz], [tx, ty, tz], 0.057, oak)
    oval(p, tx, ty, tz, 0.68, 0.69, 0.715, [0x599635, 0x36733c, 0x7aa431, 0x478839][i % 4])
    for (let j = 0; j < 4; j++) {
      const q = a + j * 1.57
      oval(
        p,
        tx + 0.65 * Math.sin(q),
        ty + 0.214 * Math.sin(i * 3.6 + j),
        tz + 0.67 * Math.cos(q),
        0.101,
        0.11,
        0.1,
        0xff9828,
        6,
      )
    }
  }
  for (let j = 0; j < 12; j++) {
    const x = 12.59 + j * 0.149,
      z = 16.19 + 0.311 * j,
      h = ground(x, z)
    box(x, h + 0.34, z, 0.082, 0.82, 0.107, cream)
    if (j > 0)
      beam([x - 0.149, ground(x - 0.149, z - 0.311) + 0.52, z - 0.311], [x, h + 0.52, z], 0.052, cream)
    for (let k = 0; k < 3; k++) {
      const a = j * 3.13 + k * 1.329,
        u = x - 0.349 + 0.31 * Math.cos(a),
        v = z + 0.31 * Math.sin(a)
      const b = ground(u, v)
      oval(p, u, b + 0.214, v, 0.346, 0.26 + 0.13 * Math.cos(a), 0.33, j % 2 ? 0x668f32 : 0x487635, 6)
      oval(
        p,
        u,
        b + 0.46 + 0.096 * Math.cos(a),
        v + 0.081,
        0.079,
        0.078,
        0.087,
        [0xff6285, cream, 0xffad40][k],
        5,
      )
    }
  }
  const door = entry.finish()
  door.name = '面包店木门'
  door.position.set(cx - 0.52, y, z + 0.2)
  door.geometry.translate(-door.position.x, -door.position.y, -door.position.z)
  const shade = canvas.finish()
  shade.name = '条纹遮阳篷'
  shade.position.set(cx, y + 2.78, z)
  shade.geometry.translate(-cx, -y - 2.78, -z)
  const bread = batches.map((batch, i) => {
    const mesh = batch.finish()
    mesh.name = '面包盘' + (i + 1)
    return mesh
  })
  front.group.add(door, shade, ...bread)
  function stock(i: number, fraction: number) {
    bread[i].visible = fraction > 0
    bread[i].position.z = (fraction - 1) * 0.21
    bread[i].position.y = (fraction - 1) * 0.125
  }
  return {
    group: front.group,
    awningY: shade.position.y,
    update(state: ReturnType<typeof shopHours>, together: boolean) {
      front.update(state, together)
      door.rotation.y = -1.34 * state.door
      shade.scale.z = 0.16 + 0.84 * state.canopy
      shade.scale.y = 0.45 + 0.55 * state.canopy
      stock(0, state.first)
      stock(1, state.second)
      stock(2, state.third)
    },
  }
}

export const streetLamps = [
  [25, 4.59, 4.54],
  [35.58, 4.52, 1.44],
  [43.65, 7.48, 1.44],
  [21.5, 7.15],
  [14.78, 14.98],
  [6.39, 13.91],
]
export function quayDetails(p: Batch, lights: Batch, ground: Height) {
  const { box, beam } = p
  for (let i = 0; i < 3; i++) {
    const x = 32.5 + i * 0.87
    for (let j = 0; j < 4; j++)
      box(x, 1.57 + 0.204 * j, 5.66, 0.8, 0.158, 0.054, j % 2 ? 0xa86439 : 0xc4864c)
    for (const s of [-1, 1]) box(x + s * 0.34, 1.917, 5.697, 0.082, 0.85, 0.06, 0xf4be77)
    beam([x - 0.32, 1.56, 5.735], [x + 0.32, 2.26, 5.735], 0.041, 0xf6ce80)
  }
  for (let i = 0; i < 6; i++) {
    const x = 30.2 + i * 2.69
    for (const s of [-1, 1]) {
      const z = 6 + s * 1.48
      for (let j = 0; j < 3; j++) box(x, 1.52 + j * 0.066, z, 0.318, 0.051, 0.32, 0xcaa471)
      if (i !== 5) {
        const cord = (j: number): Point => [
          x + (2.69 * j) / 8,
          1.95 - 0.252 * Math.sin((j * Math.PI) / 8),
          z,
        ]
        for (let j = 0; j < 8; j++) beam(cord(j), cord(j + 1), 0.036, 0xe8c587)
      }
    }
  }
  for (const x of [32.89, 40.96]) {
    hoop(p, x, 1.96, 7.72, 0.432, 0.087, cherry, cream)
    box(x, 1.53, 7.63, 0.15, 1.61, 0.11, oak)
  }
  for (const [x, z, deck] of streetLamps) {
    const h = deck ?? ground(x, z)
    box(x, h + 1.14, z, 0.103, 2.64, 0.103, dark)
    box(x, h + 0.15, z, 0.21, 0.45, 0.21, dark)
    box(x, h + 2.28, z, 0.41, 0.1, 0.41, dark)
    box(x, h + 2.59, z, 0.349, 0.542, 0.349, 0xffdf98)
    lights.box(x, h + 2.59, z, 0.356, 0.546, 0.356, 0xffdf87)
    for (const u of [-1, 1])
      for (const v of [-1, 1]) box(x + 0.17 * u, h + 2.59, z + 0.17 * v, 0.036, 0.55, 0.036, dark)
    box(x, h + 2.894, z, 0.527, 0.1, 0.527, dark)
    box(x, h + 2.99, z, 0.347, 0.12, 0.347, blue)
    oval(p, x, h + 3.096, z, 0.079, 0.11, 0.079, 0xb88c45)
  }
  // Retaining wall and capstones on the seaward edge of the lane.
  for (let i = 0; i < 17; i++) {
    const x = 17.5 + i * 0.446,
      z = 4.3 + 1.7 * Math.min(1, (x - 15.8) / 4.7) - 1.12
    const y = ground(x, z)
    box(x, y + 0.103, z, 0.459, 1.06, 0.35, i % 3 ? 0xb19777 : 0xcaba97)
    box(x, y + 0.636, z, 0.477, 0.126, 0.44, cream)
  }
  for (let i = 0; i < 19; i++) {
    const a = -0.46 + i * 0.039
    const x = Math.cos(a) * 28.6,
      z = Math.sin(a) * 28.6
    if (z > 4.15 && z < 7.76) continue
    const y = ground(x, z)
    for (let j = 0; j < 4; j++)
      box(x, y - 0.038 - j * 0.53, z, 1.04, 0.501, 1.14, j % 2 ? 0xa09280 : 0xc1ac8c)
    box(x, y + 0.29, z, 1.17, 0.18, 1.21, 0xf8e4b5)
  }
}

export function linenFraction(hour: number, i: number) {
  return (
    MathUtils.smoothstep(hour, 7.02 + i * 0.085, 7.18 + i * 0.085) *
    (1 - MathUtils.smoothstep(hour, 16.92 + i * 0.102, 17.09 + i * 0.102))
  )
}

// A line along the balcony, with hems constrained to the pins at the top.
export function clothesline(p: Batch, ground: Height) {
  const base = ground(11.3, 8.3) + 5.28
  const cord = (u: number): Point => [8.44 + 5.72 * u, base - 0.32 * Math.sin(Math.PI * u), 12.52]
  for (const s of [0, 1]) {
    const [x, y, z] = cord(s)
    p.beam([x, y - 2.21, z - 0.36], [x, y + 0.077, z], 0.038, oak)
  }
  for (let i = 0; i < 24; i++) p.beam(cord(i / 24), cord((i + 1) / 24), 0.018, oak)
  const items = Array.from({ length: 6 }, (_, i) => {
    const item = parts(),
      shirt = i === 2 || i === 4 || i === 0
    const color = [cream, 0x77bdcc, 0xfffdf6, 0xffcb64, 0x9bc0ec, cream][i]
    const u = (i + 0.5) / 6
    const height = shirt ? 0.83 : i % 4 === 1 ? 1.16 : 0.79
    const at = (a: number, b: number): Point => {
      const v = u + (a - 0.5) * 0.145
      return [
        (a - 0.5) * 0.83,
        cord(v)[1] - cord(u)[1] - height * b,
        0.045 * Math.sin(a * 11) + b * 0.18,
      ]
    }
    for (let j = 0; j < 12; j++)
      for (let k = 0; k < 8; k++) {
        if (shirt && (j < 2 || j >= 10) && k >= 3) continue
        if (shirt && j >= 5 && j < 7 && k === 0) continue
        item.quad(
          at(j / 12, k / 8),
          at((j + 1) / 12, k / 8),
          at((j + 1) / 12, (k + 1) / 8),
          at(j / 12, (k + 1) / 8),
          !shirt && k === 6 ? 0xfbefdd : color,
          0.92 + 0.14 * Math.cos(j * 0.97),
        )
      }
    for (const dx of [-0.24, 0.24])
      p.box(cord(u)[0] + dx, cord(u + dx / 5.72)[1], 12.55, 0.05, 0.142, 0.071, 0xc68f55)
    const mesh = item.finish()
    mesh.position.set(...cord(u))
    mesh.name = '阳台晾衣 ' + i
    const attr = mesh.geometry.getAttribute('position')
    return { mesh, attr, rest: attr.array.slice() }
  })
  return {
    items,
    update(t: number, hour: number, breeze: number) {
      items.forEach(({ mesh, attr, rest }, i) => {
        const amount = linenFraction(hour, i)
        mesh.visible = amount > 0.001
        if (!mesh.visible) return
        mesh.scale.set(Math.sqrt(amount), amount, amount)
        for (let j = 0; j < attr.count; j++) {
          const x = rest[j * 3],
            y = rest[j * 3 + 1],
            z = rest[j * 3 + 2]
          const v = Math.max(0, -y)
          const wave = Math.sin(3.61 * t - i * 1.28 - 3.2 * v + x * 3)
          const wind = (0.11 + 0.36 * breeze + 0.131 * wave) * v
          const ripple = Math.sin(12 * x - 4.6 * v - i + 4.15 * t)
          attr.setXYZ(
            j,
            x + wind * 0.66,
            y + wind * 0.28 + 0.039 * ripple * v,
            z + wind + 0.078 * ripple * v,
          )
        }
        attr.needsUpdate = true
      })
    },
  }
}
