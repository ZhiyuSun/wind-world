import { Group, Vector3 } from 'three'
import { parts, type Point } from './geometry.ts'
import { oval } from './street.ts'

type Batch = ReturnType<typeof parts>
const tau = Math.PI * 2
const iron = 0x294452,
  cedar = 0x985133,
  enamel = 0xfff0cf
export const seat = { x: 15.74, z: 18.36, y: 5.74 }

function leaf(p: Batch, x: number, y: number, z: number, a: number, r: number, ink: number) {
  const dx = Math.cos(a) * r,
    dy = Math.sin(a) * r
  const start: Point = [x, y, z],
    tip: Point = [x + dx, y + dy, z + 0.36 * r]
  const fold: Point = [x + 0.54 * dx, y + 0.54 * dy, z + 0.48 * r]
  for (const side of [-1, 1]) {
    const edge: Point = [
      x + dx * 0.48 - side * dy * 0.31,
      y + dy * 0.48 + side * dx * 0.31,
      z + 0.13 * r,
    ]
    p.quad(start, edge, tip, fold, ink, side === 1 ? 1.13 : 0.74)
  }
}
function blossom(p: Batch, x: number, y: number, z: number, r: number, c: number) {
  for (let j = 0; j < 5; j++) leaf(p, x, y, z, (j * tau) / 5 + 0.2, r, c)
  p.tri(
    [x - r * 0.23, y - r * 0.18, z + r * 0.43],
    [x + r * 0.2, y - r * 0.16, z + r * 0.43],
    [x, y + 0.21 * r, z + r * 0.43],
    0xffb034,
  )
}

export function roofTiles(
  p: Batch,
  x: number,
  z: number,
  w: number,
  d: number,
  eave: number,
  ridge: number,
  s: number,
) {
  const rows = 9,
    cols = Math.ceil(d / 0.39) + 2
  const r = w * 0.57
  const at = (i: number, j: number, high: number): Point => {
    const v = i / rows
    return [x + s * r * v, ridge - (ridge - eave + 0.12) * v + high, z + (j / cols - 0.5) * (d + 0.72)]
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const lum = (s < 0 ? 1 : 0.73) * (0.95 + 0.094 * Math.sin(3.7 * j + 2.4 * i + x))
      const tone = [0xe46736, 0xc84a2f, 0xe0582b, 0xdd512b, 0xf06d34][
        (i * 13 + j * 7 + Math.floor(x + 18)) % 5
      ]
      const a = at(i, j, 0.035),
        b = at(i, j + 0.5, 0.086),
        c = at(i, j + 1, 0.035)
      const u = at(i + 1, j, 0.061),
        v = at(i + 1, j + 0.5, 0.119),
        t = at(i + 1, j + 1, 0.061)
      p.quad(a, b, v, u, tone, lum)
      p.quad(b, c, t, v, tone, lum * 0.84)
      p.quad(u, v, at(i + 1, j + 0.5, 0.05), at(i + 1, j, 0.011), 0x9e3824, lum)
      p.quad(v, t, at(i + 1, j + 1, 0.011), at(i + 1, j + 0.5, 0.05), 0x883022, lum)
    }
}

export function trimWindows(p: Batch, x: number, y: number, z: number, w: number, levels: number) {
  const { box, beam } = p
  for (let i = 0; i < levels; i++)
    for (let k = -1; k <= 1; k++) {
      if (!i && !k) continue
      const a = x + k * w * 0.306,
        b = y + 1.47 + 2.36 * i
      for (const s of [-1, 1]) {
        box(a + s * 0.39, b, z + 0.109, 0.057, 1.21, 0.051, cedar)
        for (let j = 0; j < 9; j++) {
          box(a + s * 0.58, b - 0.48 + 0.12 * j, z + 0.072, 0.218, 0.03, 0.044, 0x548983)
        }
        for (const dy of [-0.42, 0.42]) box(a + s * 0.51, b + dy, z + 0.109, 0.15, 0.031, 0.052, iron)
      }
      box(a, b + 0.622, z + 0.083, 0.96, 0.077, 0.258, 0xffe7b0)
      box(a, b - 0.588, z + 0.083, 0.88, 0.059, 0.152, cedar)
    }
  for (let s = 0; s < 2; s++) {
    const base = x + (s ? 1 : -1) * (w * 0.5 - 0.11)
    const length = levels * 2.25 + 0.53
    for (let j = 0; j < 26; j++) {
      const k = j / 26,
        h = y + 0.28 + length * k
      const px = base + 0.119 * Math.sin(j * 0.52 + x) + (s ? -1 : 1) * Math.max(0, k - 0.68) ** 2 * 8
      const nextX =
        base +
        0.119 * Math.sin((j + 1) * 0.52 + x) +
        (s ? -1 : 1) * Math.max(0, k + 1 / 26 - 0.68) ** 2 * 8
      beam([px, h, z + 0.176], [nextX, h + length / 26, z + 0.176], 0.018, 0x64713b)
      for (let m = 0; m < 4; m++)
        leaf(
          p,
          px,
          h,
          z + 0.185,
          m * 2.4 + j * 0.89,
          0.18 + 0.107 * Math.sin(j + m) ** 2,
          [0x62942b, 0x36804b, 0x25603e, 0x9aae32][(m + j) % 4],
        )
      if (j > 9 && j % 3 === s) blossom(p, px + 0.04, h, z + 0.292, 0.097, 0xf75e78)
    }
  }
}

export function garden(p: Batch, ground: (x: number, z: number) => number) {
  let seed = 491
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const { x, y, z } = seat
  for (let j = 0; j < 4; j++)
    p.box(x, y - 0.533 - j * 0.22, z, 2.1, 0.224, 0.931, j % 2 ? 0xc39e74 : 0xccac85)
  p.box(x, y - 0.464, z, 2.15, 0.09, 0.976, 0xffe1ab)
  // Back slats and legs meet the sloping lane at four different heights.
  for (const s of [-1, 1]) {
    const a = x + s * 0.777
    for (const side of [-1, 1]) {
      const b = z + side * 0.228
      p.beam([a, Math.min(ground(a, b) - 0.15, y - 0.46), b], [a, y + 0.238, b], 0.047, iron)
    }
    p.beam([a, y - 0.069, z - 0.208], [a, y + 0.595, z - 0.338], 0.046, iron)
    p.box(a, y + 0.241, z, 0.092, 0.072, 0.589, cedar)
    p.box(a, y - 0.079, z, 0.089, 0.087, 0.641, iron)
  }
  for (let j = 0; j < 5; j++) {
    p.box(x, y - 0.034, z - 0.244 + j * 0.121, 1.89, 0.067, 0.107, j % 2 ? 0xe69a51 : 0xd58344)
    if (j < 4) {
      const v = y + 0.144 + 0.126 * j
      p.box(x, v, z - 0.265 - 0.026 * j, 1.89, 0.115, 0.059, j % 2 ? 0xe8a556 : 0xdb8545)
      for (const s of [-1, 1]) p.box(x + s * 0.777, v, z - 0.223 - 0.026 * j, 0.032, 0.029, 0.026, iron)
    }
  }
  // Speckled new growth breaks up the outline of the orange tree.
  for (let j = 0; j < 630; j++) {
    const a = j * 2.4,
      v = rnd() * 1.92 - 0.92,
      r = Math.sqrt(1 - v * v) * (1.23 + 0.27 * rnd() + 0.15 * Math.cos(a * 5))
    const tx = 11.86 + Math.sin(a) * r,
      tz = 15.27 + Math.cos(a) * r,
      ty = ground(11.86, 15.27) + 2.36 + v * 1.114
    const tone = v > 0.42 ? [0x9bb83c, 0x75a729, 0xa7be48] : [0x337133, 0x6b982d, 0x478432]
    leaf(p, tx, ty, tz, a + 0.67, 0.127 + 0.133 * rnd(), tone[j % 3])
    if (j % 22 === 0) oval(p, tx, ty - 0.058, tz, 0.088, 0.097, 0.092, 0xff9711, 6)
  }
  for (let i = 0; i < 610; i++) {
    const a = rnd(),
      b = rnd()
    let u = 10.98 + a * 2.5,
      v = 16.13 + 6.4 * b
    if (i % 3 === 0) {
      u = 19.51 + 3 * a
      v = 17.52 + 3.36 * b
    }
    if (i % 3 === 1) {
      u = 15.2 + 0.94 * a
      v = 19 + b * 1.31
    }
    if (Math.hypot(u, v) > 27.16 || (u > 14 && u < 16.24 && u < 15.54 + 0.65 * (v - 19))) continue
    const h = ground(u, v) - 0.05
    for (let j = 0; j < 5; j++)
      leaf(
        p,
        u,
        h,
        v,
        0.22 + 2.6 * rnd(),
        0.122 + rnd() * 0.34,
        [0x4d903a, 0x8bb233, 0x77a630, 0x446e35][j % 4],
      )
    if (i % 4 === 0) {
      const top = h + 0.27 + 0.17 * rnd()
      p.tri([u - 0.014, h, v], [u + 0.014, h, v], [u, top, v], 0x38652c)
      blossom(p, u, top, v, 0.063 + 0.035 * rnd(), [enamel, 0xf78775, 0xfdbf32][i % 3])
    }
  }
  // A diamond net dries on the seaward rail.
  const knot = (i: number, j: number): Point => [
    35.58 + 0.224 * i,
    1.91 - 0.132 * j - 0.18 * Math.sin((i * Math.PI) / 12),
    7.57 + 0.049 * Math.sin(i * 0.98 + 0.2 * j),
  ]
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 8; j++) {
      p.beam(knot(i, j), knot(i + 1, j + 1), 0.009, 0x537875)
      p.beam(knot(i, j + 1), knot(i + 1, j), 0.009, 0x4b635e)
      if (j === 0 && i % 2 === 0)
        oval(p, ...knot(i, 0), 0.068, 0.12, 0.07, i % 4 ? enamel : 0xe27828, 6)
    }
}

// The tapered markings share vertices with the coat. At grazing angles there
// is no second layer of floating triangles or z-fighting against the fur.
function coat(p: Batch, center: Point, radii: Point, amber: number, stripe: number, head: boolean) {
  const rows = 20,
    columns = 64
  const at = (i: number, j: number): Point => {
    const longitude = (tau * i) / columns,
      latitude = Math.PI * (j / rows - 0.5)
    const band = Math.max(0, Math.min(1, (j - (head ? 12 : 9)) / 5))
    const u = Math.sin(longitude)
    const weight = Math.max(0, 1 - Math.abs(u) * 1.07)
    const ring = (i + columns) % columns
    const step = head ? 3 : 4
    const shift = ring % step === 0 ? 1 : ring % step === 1 ? -1 : 0
    const a = longitude + (shift * (0.42 - 0.82 * band) * weight * tau) / columns
    return [
      center[0] + radii[0] * Math.sin(a) * Math.cos(latitude),
      center[1] + radii[1] * Math.sin(latitude),
      center[2] + radii[2] * Math.cos(a) * Math.cos(latitude),
    ]
  }
  for (let i = -32; i < 32; i++)
    for (let j = 0; j < rows; j++) {
      const marked = head
        ? Math.abs(i) <= 3 && i % 3 === 0 && j >= (i === 0 ? 12 : 13) && j < 18
        : i >= -8 && i <= 4 && i % 4 === 0 && j >= 9 + (Math.abs(i / 4) % 2) && j < 18
      const light =
        0.79 +
        0.29 * Math.sin(((j + 0.5) / rows - 0.5) * Math.PI) +
        0.12 * Math.cos((i * tau) / columns + 0.72)
      p.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), marked ? stripe : amber, light)
    }
}

export function sleepingCat() {
  const cat = new Group()
  const amber = 0xeb8730,
    stripe = 0x9d4720,
    fur = 0xffebc4
  const body = parts()
  coat(body, [0, 0.209, -0.016], [0.407, 0.226, 0.208], amber, stripe, false)
  oval(body, 0.21, 0.166, 0.085, 0.225, 0.152, 0.144, fur, 12)
  for (const s of [-1, 1]) {
    oval(body, 0.177 + s * 0.092, 0.068, 0.185, 0.119, 0.061, 0.089, fur, 12)
    oval(body, -0.21 + s * 0.105, 0.08, 0.153, 0.118, 0.071, 0.091, amber, 10)
  }
  const torso = body.finish()
  const face = parts()
  coat(face, [0, 0, 0], [0.201, 0.177, 0.171], amber, stripe, true)
  for (const s of [-1, 1]) {
    const a: Point = [s * 0.043, 0.117, 0.079],
      b: Point = [s * 0.193, 0.047, 0.022],
      tip: Point = [s * 0.146, 0.252, -0.008]
    face.tri(a, b, tip, amber)
    face.tri(b, tip, [s * 0.109, 0.11, -0.126], stripe)
    face.tri(a, tip, [s * 0.109, 0.11, -0.126], 0xd96b24)
    face.tri([s * 0.079, 0.119, 0.073], [s * 0.163, 0.085, 0.047], [s * 0.14, 0.21, 0.031], 0xffb28a)
    oval(face, s * 0.046, -0.049, 0.145, 0.073, 0.058, 0.041, fur, 10)
    face.beam([s * 0.046, 0.011, 0.173], [s * 0.085, -0.009, 0.161], 0.009, 0x432822)
    face.beam([s * 0.085, -0.009, 0.161], [s * 0.128, 0.013, 0.136], 0.009, 0x432822)
    for (let j = 0; j < 3; j++)
      face.beam([s * 0.077, -0.043, 0.18], [s * 0.243, -0.028 - 0.033 * j, 0.156], 0.0028, 0xfff2ce)
  }
  face.tri([-0.026, -0.023, 0.193], [0.026, -0.023, 0.193], [0, -0.046, 0.193], 0xa64d39)
  const head = face.finish()
  head.position.set(0.232, 0.239, 0.126)
  const brush = parts()
  const curl = (i: number): Point => [
    -0.353 * Math.sin(i * 0.206),
    0.021 - 0.019 * i + 0.093 * Math.sin(i * 0.317),
    0.052 + 0.022 * i,
  ]
  // Transport a circular cross-section along the curl so adjacent rings
  // meet even at the sharp bend over the edge of the seat.
  let previous: Point[] = []
  const up = new Vector3(0, 1, 0)
  for (let i = 0; i <= 42; i++) {
    const u = i / 3,
      center = new Vector3(...curl(u))
    const tangent = new Vector3(...curl(u + 0.01)).sub(new Vector3(...curl(u - 0.01))).normalize()
    const side = up.clone().cross(tangent).normalize()
    up.crossVectors(tangent, side).normalize()
    const r = (0.068 - 0.0014 * u) * Math.sqrt(1 - Math.max(0, u - 13) ** 2)
    const ring: Point[] = Array.from({ length: 12 }, (_, j) =>
      center
        .clone()
        .addScaledVector(side, r * Math.sin((j * tau) / 12))
        .addScaledVector(up, r * Math.cos((j * tau) / 12))
        .toArray(),
    )
    if (i)
      for (let j = 0; j < 12; j++) {
        const next = (j + 1) % 12
        brush.quad(
          previous[j],
          previous[next],
          ring[next],
          ring[j],
          u > 12 ? fur : (i - 1) % 12 < 6 ? amber : stripe,
          0.83 + 0.23 * Math.cos((j * tau) / 12),
        )
      }
    previous = ring
  }
  const tail = brush.finish()
  tail.position.set(-0.299, 0.169, 0.032)
  cat.add(torso, head, tail)
  cat.name = '橘子树下的猫'
  cat.position.set(seat.x, seat.y, seat.z)
  return {
    cat,
    update(t: number) {
      torso.scale.y = 1 + 0.031 * Math.sin(2.41 * t)
      head.rotation.z = -0.16 + 0.022 * Math.cos(t * 2.41)
      head.position.y = 0.239 + 0.004 * Math.sin(2.41 * t)
      tail.rotation.y = 0.075 * Math.sin(t * 1.34) + 0.32 * Math.pow(Math.max(0, Math.sin(0.69 * t)), 7)
    },
  }
}

export function curtains(height: number) {
  const fabric = parts()
  for (const k of [-1, 1])
    for (const side of [-1, 1]) {
      const at = (i: number, j: number): Point => {
        const v = j / 7,
          u = i / 7
        return [
          11.3 + k * 1.992 + side * (0.348 - u * (0.259 - 0.126 * Math.sin(v * 2.47))),
          height + 2.006 - v * 1.09,
          11.158 + 0.014 * Math.sin(i * 2.7) + v * 0.036,
        ]
      }
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < 7; j++)
          fabric.quad(
            at(i, j),
            at(i + 1, j),
            at(i + 1, j + 1),
            at(i, j + 1),
            j === 6 ? 0xfdd3a6 : enamel,
            0.91 + 0.14 * Math.cos(i * 2.7),
          )
    }
  const mesh = fabric.finish()
  const a = mesh.geometry.getAttribute('position'),
    rest = a.array.slice()
  return {
    mesh,
    update(t: number, wind: number) {
      for (let i = 0; i < a.count; i++) {
        const x = rest[3 * i],
          y = rest[3 * i + 1],
          v = height + 2.006 - y
        const lift = wind * v * v * (0.08 + 0.06 * Math.sin(t * 2.9 + x * 3.7))
        a.setXYZ(i, x + lift * 0.54, y + lift * 0.32, rest[i * 3 + 2] + lift)
      }
      a.needsUpdate = true
    },
  }
}
