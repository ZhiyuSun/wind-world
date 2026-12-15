import { surface, turn } from './surface.ts'
import type { Point } from './geometry.ts'

const { sin, cos, PI, sqrt, abs } = Math
const canvas = 0xfff1c9,
  red = 0xe34526,
  navy = 0x18425a,
  brass = 0xf9b748,
  cedar = 0x944523,
  rope = 0x54312b
type Hull = ReturnType<typeof surface>

// A slightly fuller bow, gathered ribs and narrow bindings running across
// the silk. The letter and wings share the actual curvature of the bag.
function envelope(s: Hull) {
  function skin(x: number, a: number, offset = 0): Point {
    const k = x / 18,
      r = 7.8 * sqrt(Math.max(0, 1 - k * k)) * (1 - 0.125 * k) * (1 - 0.022 * cos(20 * a)) + offset
    return [x, r * sin(a), r * cos(a)]
  }
  const rings = [
    [-18, -17.2, navy],
    [-17.2, -16.7, brass],
    [-16.7, -14.1, red],
    [-14.1, -13.78, brass],
    [-13.78, -13.01, canvas],
    [-13.01, -12.65, red],
    [-12.65, 10.7, canvas],
    [10.7, 11.05, red],
    [11.05, 11.8, canvas],
    [11.8, 12.15, brass],
    [12.15, 15.8, red],
    [15.8, 16.4, brass],
    [16.4, 18, navy],
  ]
  for (const [from, to, ink] of rings) {
    s.patch(Math.max(2, Math.ceil((to - from) * 1.2)), 100, (u, v) => {
      const a = v * turn,
        x = from + (to - from) * u
      const k = x / 18
      const light = 0.78 + 0.47 * sin(a) - 0.21 * k + 0.081 * sin(a * 20) - 0.065 * cos(a * 20)
      return [skin(x, a), ink, light]
    })
  }
  for (const side of [0, PI]) {
    const flank = (x: number, y: number, d = 0.055) => skin(x, side + (side ? -y : y), d)
    // A deep blue keel meets two tapering red pennants.
    for (const [a, b, ink] of [
      [-0.94, -0.62, navy],
      [-0.62, -0.58, brass],
      [-0.58, -0.49, red],
    ]) {
      s.patch(46, 9, (u, v) => {
        const x = -17.6 + 34.8 * u
        return [flank(x, a + (b - a) * v + 0.32 * (2 * u - 1) ** 2), ink, 0.74 + 0.16 * v]
      })
    }
    for (const dir of [-1, 1]) {
      for (let j = 0; j < 3; j++)
        s.patch(14, 4, (u, v) => {
          const x = dir * (3.2 + (6.25 - j * 1.43) * u)
          const a = 0.162 - 0.135 * j + 0.092 * u + v * 0.093 * (1 - u ** 4)
          return [flank(x, a, 0.096), j === 0 ? red : navy, 0.94]
        })
    }
    // A folded letter on a round, piped postal seal.
    for (const [r, d, ink] of [
      [3.61, 0.135, brass],
      [3.35, 0.18, navy],
      [2.96, 0.223, red],
    ]) {
      s.patch(48, 8, (u, v) => [
        flank(r * v * cos(turn * u), (r * v * sin(turn * u)) / 8 + 0.043, d),
        ink,
        0.96 + 0.16 * sin(turn * u) * v,
      ])
    }
    s.patch(12, 10, (u, v) => {
      const x = 2 * u - 1,
        y = (v - 0.5) * 0.33 + 0.043
      return [flank(2.19 * x, y, 0.29), canvas]
    })
    for (const sign of [-1, 1]) {
      s.patch(10, 2, (u, v) => [flank(sign * 2.19 * u, -0.024 + 0.201 * u + 0.044 * v, 0.335), red])
    }
  }
  s.oval([-17.93, 0, 0], [0.72, 1.19, 1.19], brass)
  s.beam([-18.31, 0, 0], [-19.43, 0, 0], 0.13, navy)
  s.oval([-19.43, 0, 0], [0.22, 0.22, 0.22], brass)
}

function rudders(s: Hull) {
  for (const side of [-1, 1])
    for (const vertical of [true, false]) {
      // Airfoil cross-sections thin towards the tip. The root goes inside
      // the bag so each fin reads in silhouette from either side.
      const at = (u: number, t: number, q: number): Point => {
        const tip = t ** 5
        const x = 10.2 + 5.97 * t + 0.61 * tip + (6.8 - 3.1 * t - 1.2 * tip) * u
        const y = side * (2.4 + 5.65 * t + 0.38 * sin(PI * u) * t)
        const z = q * (0.035 + 0.56 * sin(PI * u) * (1 - 0.78 * t))
        return vertical ? [x, y, z] : [x, z, y]
      }
      for (const [a, b, ink] of [
        [0, 0.55, red],
        [0.55, 0.59, brass],
        [0.59, 0.71, canvas],
        [0.71, 0.76, brass],
        [0.76, 1, red],
      ]) {
        for (const sideFace of [-1, 1]) {
          s.patch(10, 5, (u, v) => [
            at(u, a + (b - a) * v, sideFace),
            ink,
            (vertical ? 0.94 : 0.68) + 0.16 * sin(PI * u) + 0.1 * sideFace,
          ])
        }
      }
      s.patch(10, 1, (u, v) => [at(u, 1, 2 * v - 1), brass])
      for (const edge of [0, 1]) s.patch(12, 1, (u, v) => [at(edge, u, 2 * v - 1), navy])
    }
}

function gondola(s: Hull) {
  // Curved wooden passenger launch with a glazed wheelhouse.
  for (const [a, b, ink] of [
    [0, 0.2, navy],
    [0.2, 0.5, cedar],
    [0.5, 0.56, brass],
    [0.56, 0.85, cedar],
    [0.85, 1, navy],
  ]) {
    s.patch(40, 4, (u, v) => {
      const h = a + (b - a) * v,
        r = sqrt(h)
      return [
        [
          5.85 * cos(turn * u) * r - 0.45,
          -12.5 + 1.82 * h + 0.48 * h * cos(turn * u) ** 4,
          1.84 * sin(turn * u) * r,
        ],
        ink,
        0.54 + 0.39 * h - 0.23 * cos(turn * u),
      ]
    })
  }
  s.box(-0.45, -9.95, 0, 9.32, 1.47, 2.94, 0xac5d28)
  s.box(-0.45, -9.06, 0, 10.1, 0.37, 3.52, navy)
  s.box(-0.45, -8.81, 0, 9.64, 0.13, 3.39, brass)
  s.box(-2.51, -8.47, 0, 2.54, 0.63, 1.68, navy)
  for (const side of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      const x = i * 1.264 - 0.45
      s.box(x, -9.95, side * 1.49, 1.04, 1.13, 0.13, brass)
      s.box(x, -9.95, side * 1.58, 0.86, 0.96, 0.09, 0x224457)
      s.box(x, -9.81, side * 1.64, 0.71, 0.47, 0.03, i % 3 === 0 ? 0xffde85 : 0x85ced5)
    }
    for (const x of [-10, -5, 4, 9]) {
      const point: Point = [x, -4.3, side * (abs(x) > 8 ? 4.22 : 5.81)]
      s.beam(point, [x * 0.46, -9.16, side * 1.66], 0.084, rope)
      s.beam(point, [x * 0.18, -9.16, side * 1.66], 0.045, brass)
    }
    s.beam([1, -11.1, side * 1.42], [3.84, -8.35, side * 4.85], 0.146, navy)
    s.beam([4, -10.5, side * 1.26], [4.16, -8.35, side * 4.85], 0.135, brass)
    s.oval([3.62, -8.35, side * 4.85], [1.38, 0.72, 0.72], red)
    s.oval([4.97, -8.35, side * 4.85], [0.61, 0.53, 0.53], navy)
  }
  // Signal bunting follows a shallow catenary to the tail.
  const line = (u: number): Point => [4.7 + 12.8 * u, -10.67 + 6.22 * u - 2.56 * sin(PI * u), 0]
  s.sweep(
    24,
    5,
    line,
    () => 0.059,
    () => rope,
  )
  for (let i = 0; i < 9; i++) {
    const t = i / 10
    const [x, y] = line(t + 0.057)
    s.tri(
      line(t),
      line(t + 0.092),
      [x + 0.29, y - 1.52, 0.24 * sin(i * 1.94)],
      [red, brass, navy, canvas][i % 4],
    )
  }
}

function propeller(side: number) {
  const s = surface()
  for (let i = 0; i < 3; i++) {
    const a = (i * turn) / 3
    for (const [from, to, ink] of [
      [0, 0.81, navy],
      [0.81, 1, brass],
    ]) {
      s.patch(5, 8, (u, v) => {
        const t = from + (to - from) * v,
          r = 0.24 + 2.14 * t
        const d = 0.41 * t * t + (u - 0.5) * 0.64 * sqrt(Math.max(0, sin(PI * t)))
        return [
          [0.42 * (u - 0.5) * (1 - t), r * cos(a) + d * sin(a), r * sin(a) - d * cos(a)],
          ink,
          0.84 + 0.28 * u,
        ]
      })
    }
  }
  s.oval([0.08, 0, 0], [0.49, 0.42, 0.42], brass)
  const mesh = s.finish()
  mesh.position.set(5.5, -8.35, side * 4.85)
  return mesh
}

export function airship() {
  const hull = surface()
  envelope(hull)
  rudders(hull)
  gondola(hull)
  const ship = hull.finish()
  ship.name = '云上邮船'
  ship.add(propeller(-1), propeller(1))
  return ship
}

function basket(s: Hull) {
  // Four suspension lines carry a slightly tapered willow basket. The open
  // rim, burner and throat are visible from below during the climb.
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      s.beam([x * 2.02, -7.52, z * 2.02], [x * 1.21, -12.8, z * 1.21], 0.072, rope)
      s.beam([x * 1.2, -12.8, z * 1.2], [x * 0.76, -10.39, z * 0.76], 0.062, navy)
    }
  s.box(0, -10.4, 0, 1.65, 0.35, 1.65, navy)
  s.oval([0, -9.67, 0], [0.39, 1, 0.39], 0xff9713, 1.9)
  s.oval([0, -9.97, 0], [0.46, 0.53, 0.46], 0xffea91, 1.35)
  s.box(0, -14.48, 0, 2.42, 0.27, 2.42, rope)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const y = -14.22 + 0.26 * i,
        w = 2.29 + 0.085 * i
      const ink = i % 2 ? 0xce7a33 : 0xa15024
      s.box(0, y, side * w * 0.5, w, 0.27, 0.136, ink)
      s.box(side * w * 0.5, y, 0, 0.136, 0.27, w, ink)
    }
    for (const x of [-1, 1]) {
      s.beam([x * 0.81, -14.48, side * 1.24], [x * 0.98, -12.8, side * 1.48], 0.082, brass)
      s.beam([side * 1.24, -14.48, x * 0.81], [side * 1.48, -12.8, x * 0.98], 0.082, brass)
    }
    s.box(0, -12.64, side * 1.39, 3, 0.26, 0.22, navy)
    s.box(side * 1.39, -12.64, 0, 0.22, 0.26, 3, navy)
  }
}

export function balloon(ink: number, accent: number) {
  const s = surface()
  const count = 16
  for (let i = 0; i < count; i++) {
    const at = (u: number, t: number, offset = 0): Point => {
      const theta = ((i + u) * turn) / count
      const r =
        7.36 * sin(PI * t) * (1 + 0.28 * cos(PI * t)) * (0.965 + 0.058 * sin(PI * u)) +
        0.99 * t ** 6 +
        offset
      const y = 9.45 - 18.17 * (0.76 * (1 - cos(PI * t)) * 0.5 + 0.24 * t * t) - 0.54 * t ** 6
      return [r * cos(theta), y, r * sin(theta)]
    }
    const light = (u: number, t: number) =>
      0.89 +
      0.35 * cos(PI * t) -
      0.239 * cos(((i + u) * turn) / count) +
      0.11 * sin(PI * u) -
      0.115 * cos(PI * u)
    for (const [a, b, color] of [
      [0, 0.083, navy],
      [0.083, 0.115, brass],
      [0.115, 0.226, ink],
      [0.226, 0.244, canvas],
      [0.244, 0.72, i % 2 ? canvas : ink],
      [0.72, 0.74, brass],
      [0.74, 0.85, ink],
      [0.85, 0.88, canvas],
      [0.88, 1, navy],
    ]) {
      s.patch(6, Math.ceil(32 * (b - a)), (u, v) => {
        const t = a + (b - a) * v
        return [at(u, t), color, light(u, t)]
      })
    }
    // Piped scallops on the crown, alternating lozenges above the skirt.
    for (const [a, b, color] of [
      [0, 0.047, ink],
      [0.047, 0.068, brass],
      [0.068, 0.083, navy],
    ]) {
      s.patch(8, 3, (u, v) => {
        const t = 0.212 + a + (b - a) * v + 0.045 * sin(PI * u)
        return [at(u, t, 0.083), color, light(u, t)]
      })
    }
    s.patch(6, 8, (u, v) => {
      const t = 0.526 + 0.165 * v
      const w = 0.5 + (u - 0.5) * 0.86 * (1 - abs(2 * v - 1))
      return [at(w, t, 0.078), i % 2 ? accent : canvas, light(w, t)]
    })
    s.sweep(
      18,
      4,
      (t) => at(0, 0.11 + 0.77 * t, 0.026),
      () => 0.035,
      () => 0xf9d791,
    )
  }
  s.oval([0, 9.32, 0], [1.47, 0.42, 1.47], brass)
  s.sweep(
    32,
    6,
    (t) => [cos(turn * t), -9.26, sin(turn * t)],
    () => 0.14,
    () => brass,
  )
  basket(s)
  const mesh = s.finish()
  mesh.name = '观测气球'
  return mesh
}
