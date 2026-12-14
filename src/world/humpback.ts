import { BufferGeometry, Color, Float32BufferAttribute, MathUtils } from 'three'
import type { Point } from './geometry.ts'

const { smoothstep, lerp } = MathUtils
const tau = Math.PI * 2
const midnight = 0x122f46,
  slate = 0x315a71,
  ivory = 0xfff6da
// x, vertical radius, transverse radius, spine height. The broad rostrum
// flattens toward the tip. Behind the dorsal hump the peduncle narrows laterally.
const sections = [
  [-12.6, 0.012, 0.04, 0.02],
  [-12.53, 0.23, 0.66, 0.02],
  [-12.29, 0.48, 1.19, 0],
  [-11.7, 0.82, 1.68, -0.06],
  [-10.4, 1.27, 2.03, -0.12],
  [-8.2, 1.85, 2.49, -0.05],
  [-6.7, 2.36, 2.72, 0.1],
  [-5.4, 2.74, 2.91, 0.15],
  [-3, 3.08, 3.18, 0.1],
  [-0.5, 3.18, 3.12, 0.05],
  [2, 2.94, 2.78, 0.04],
  [4, 2.65, 2.21, 0.08],
  [5.6, 2.43, 1.76, 0.24],
  [6.65, 2.06, 1.41, 0.17],
  [8.6, 1.59, 0.94, 0.02],
  [10.6, 1.18, 0.65, -0.08],
  [12.4, 0.82, 0.53, -0.1],
  [13.6, 0.5, 0.78, 0.02],
  [14.45, 0.16, 0.72, 0.05],
  [14.6, 0.01, 0.03, 0.06],
]

// Interpolate each cross section with shared tangents. Index the rings so
// both the lighting normals and the skinning weights meet across the seam.
function section(x: number) {
  let i = 0
  while (i < sections.length - 2 && x > sections[i + 1][0]) i++
  const a = sections[Math.max(i - 1, 0)],
    b = sections[i],
    c = sections[i + 1],
    d = sections[Math.min(i + 2, sections.length - 1)]
  const span = c[0] - b[0],
    t = (x - b[0]) / span
  const sample = (k: number) => {
    const m = (span * (c[k] - a[k])) / (c[0] - a[0]),
      n = (span * (d[k] - b[k])) / (d[0] - b[0])
    return lerp(b[k], c[k], t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * m - t * n)
  }
  return { h: sample(1), w: sample(2), y: sample(3) }
}

function jawAngle(x: number) {
  return 1.38 + 0.36 * smoothstep(x, -12.5, -7.5) - 0.17 * smoothstep(x, -7.4, -5.4)
}

function surface(x: number, a: number): Point {
  const { h, w, y } = section(x)
  const crease = Math.abs(Math.acos(Math.cos(a)) - jawAngle(x))
  const lip =
    (0.066 * Math.exp(-((crease - 0.105) ** 2) / 0.005) - 0.061 * Math.exp((-crease * crease) / 0.002)) *
    (1 - smoothstep(x, -7, -5.4))
  const ridge =
    0.13 *
    Math.exp(-51 * Math.sin(a) ** 2) *
    Math.max(0, Math.cos(a)) *
    smoothstep(x, -12.6, -11) *
    (1 - smoothstep(x, -7.4, -5.5))
  const furrows =
    Math.max(0, -Math.cos(36 * a)) ** 3 *
    smoothstep(-Math.cos(a), 0.08, 0.36) *
    smoothstep(x, -12.6, -10) *
    (1 - smoothstep(x, -2, 3))
  return [x, y + (h - 0.055 * furrows) * Math.cos(a) + ridge, (w + lip - 0.047 * furrows) * Math.sin(a)]
}

const skin = 0,
  paddle = 1,
  fluke = 2,
  detail = 3,
  eye = 4

export function humpbackGeometry(calf = false) {
  const vertices: number[] = [],
    colors: number[] = [],
    regions: number[] = [],
    indices: number[] = []
  const tone = new Color(),
    wash = new Color()
  function point(p: Point, part: number, ink: number, other = ink, factor = 0) {
    vertices.push(...p)
    tone.setHex(ink).lerp(wash.setHex(other), factor)
    colors.push(tone.r, tone.g, tone.b)
    regions.push(part)
  }
  function rings(length: number, around: number, emit: (u: number, a: number) => void, reverse = false) {
    const start = vertices.length / 3
    for (let i = 0; i <= length; i++) {
      for (let j = 0; j < around; j++) {
        emit(i / length, (tau * j) / around)
        if (i === length) continue
        const a = start + i * around + j,
          b = start + i * around + ((j + 1) % around)
        if (reverse) indices.push(a, a + around, b, b, a + around, b + around)
        else indices.push(a, b, a + around, b, b + around, a + around)
      }
    }
  }
  function bead(
    [x, y, z]: Point,
    rx: number,
    ry: number,
    rz: number,
    c: number,
    part = detail,
    angle = 0,
  ) {
    rings(8, 12, (u, a) => {
      const dx = -rx * Math.cos(Math.PI * u),
        r = Math.sin(Math.PI * u),
        dz = rz * r * Math.sin(a)
      point(
        [
          x + dx * Math.cos(angle) - dz * Math.sin(angle),
          y + ry * Math.cos(a) * r,
          z + dz * Math.cos(angle) + dx * Math.sin(angle),
        ],
        part,
        c,
      )
    })
  }
  rings(calf ? 100 : 136, calf ? 80 : 112, (u, a) => {
    const x = 1 - 13.6 * Math.cos(u * Math.PI)
    const p = surface(x, a)
    const belly = -Math.cos(a)
    const mask = smoothstep(belly, 0.25, 0.54) * (1 - smoothstep(x, 1, 9))
    const head = smoothstep(x, -11, -5)
    const side = smoothstep(belly, -0.88, 0.18)
    const ink = calf ? 0x24536c : midnight
    const base = tone
      .setHex(ink)
      .lerp(wash.setHex(calf ? 0x6597aa : slate), side * 0.78 + (0.22 - 0.22 * head))
      .getHex()
    point(p, skin, base, ivory, mask)
  })
  for (const s of [-1, 1]) {
    // A raised lower lip and recessed mouth seam taper into the cheek.
    for (const lip of [false, true]) {
      rings(
        64,
        9,
        (u, a) => {
          const x = -12.59 + 6.74 * u ** 1.62
          const p = surface(x, s * (jawAngle(x) + (lip ? 0.105 : 0)))
          const r = (lip ? 0.11 : 0.071) * Math.sin(u * Math.PI) ** 0.44
          point(
            [x, p[1] + r * Math.cos(a), p[2] + s * (0.017 + r * Math.sin(a))],
            detail,
            lip ? 0x93adb2 : 0x091b2d,
          )
        },
        s < 0,
      )
    }
    const [x, y, z] = surface(-5.36, 1.455 * s)
    bead([x, y, z], 0.47, 0.24, 0.091, 0x0b2234)
    bead([x - 0.043, y, z + s * 0.064], 0.233, 0.173, 0.115, 0x071322, eye)
    bead([x - 0.046, y - 0.007, z + s * 0.157], 0.124, 0.117, 0.04, 0x9a6432, eye)
    bead([x - 0.072, y + 0.003, z + s * 0.186], 0.094, 0.099, 0.028, 0x030c13, eye)
    bead([x - 0.111, y + 0.061, z + s * 0.202], 0.038, 0.038, 0.02, 0xfefef8, eye)
    bead([x + 0.04, y + 0.189, z + s * 0.004], 0.41, 0.076, 0.064, slate)
    // Paired raised blowholes behind the median rostral ridge.
    bead([-6.34, 2.56, 0.31 * s], 0.62, 0.246, 0.297, 0x244659, detail, 0.21 * s)
    bead([-6.28, 2.747, 0.319 * s], 0.392, 0.066, 0.147, 0x071b28, detail, 0.21 * s)
    for (let j = 0; j < 11; j++) {
      const x = -12.26 + j * 0.461
      const a = jawAngle(x) - 0.28 - 0.071 * Math.sin(j * 4.26)
      const r = 0.097 + 0.059 * (0.5 + 0.5 * Math.sin(j * 1.76))
      bead(surface(x, a * s), r * 1.44, r, r, j % 4 ? 0x3e6476 : 0x889e9e)
      if (j % 3 === 1) bead(surface(x - 0.17, (a - 0.19) * s), r * 0.71, r * 0.68, r * 0.67, 0x6d8c96)
      if (j % 2 === 0) bead(surface(x, (jawAngle(x) + 0.207) * s), r, r * 0.75, r * 0.82, 0xccc6a9)
    }
    // Long, tapered pectorals have thickness, a scalloped leading edge,
    // a dark shoulder, irregular pale tips, and a slight backward sweep.
    rings(
      64,
      22,
      (u, a) => {
        const along = 2.28 + 7.47 * u,
          chord = Math.cos(a)
        const arch = Math.sin(Math.PI * u) ** 0.56
        const scallop = (0.5 + 0.5 * Math.cos(17.4 * Math.PI * u + 4 * u * u)) ** 4
        const width = (1.61 - 0.6 * u) * (0.56 * (1 - u) + 0.78 * arch) + 0.012
        const leading = Math.min(0, chord) ** 2
        const x = -2.65 + 4.87 * u + 1.75 * u ** 3 + width * chord - 0.29 * scallop * arch * leading
        const y =
          -0.27 -
          0.42 * u +
          0.24 * Math.sin(tau * u) +
          (0.36 * (1 - u) + 0.14 * arch + 0.008) * Math.sin(a) -
          0.12 * chord
        const light = smoothstep(u + 0.057 * Math.sin(41 * u) + 0.08 * leading, 0.085, 0.32)
        point([x, y, s * along], paddle, slate, ivory, light)
      },
      s < 0,
    )
    // The two foil sections meet at the keel. The trailing edge curves
    // sharply into a central notch, then rises again toward each tip.
    rings(
      58,
      20,
      (u, a) => {
        const tip = Math.sqrt(Math.max(0, 1 - u * u))
        const front = 12.35 + 3.28 * u ** 1.45 + 0.89 * u ** 6
        const back =
          front +
          0.014 +
          tip * (2.15 + 2.1 * (1 - Math.exp(-13 * u)) - 2.65 * u + 0.077 * Math.cos(59 * u))
        const t = 0.5 + 0.5 * Math.cos(a)
        const y =
          0.02 +
          (0.45 - 0.23 * u) * tip * Math.sin(a) +
          0.46 * u ** 3 -
          0.28 * Math.sin(Math.PI * u) +
          0.21 * t
        const edge = smoothstep(t + 0.02 * Math.cos(46 * u), 0.91, 0.988)
        const patch =
          smoothstep(-Math.sin(a) + 0.22 * Math.sin(13 * u) + 0.08 * Math.sin(64 * u), 0.28, 0.63) *
          smoothstep(u, 0.06, 0.22)
        point(
          [lerp(front, back, t), y, s * u * 6.37],
          fluke,
          midnight,
          ivory,
          Math.max(0.75 * edge, patch),
        )
      },
      s < 0,
    )
  }
  // Smoothly swept dorsal fin on its own muscular hump.
  rings(
    24,
    22,
    (u, a) => {
      const x = 5.48 + 1.32 * u ** 1.8 + (1.42 * (1 - u) ** 1.73 + 0.009) * Math.cos(a)
      point([x, 2.12 + 1.84 * u, (0.55 * (1 - u) ** 1.65 + 0.007) * Math.sin(a)], skin, midnight)
    },
    true,
  )
  for (let i = 0; i < 7; i++) {
    const x = -12.15 + i * 0.68
    bead(surface(x, 0), 0.185, 0.109, 0.12, i % 2 ? 0x3c5a67 : 0x546f77)
  }
  const mesh = new BufferGeometry()
  mesh.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  mesh.setAttribute('color', new Float32BufferAttribute(colors, 3))
  mesh.setAttribute('part', new Float32BufferAttribute(regions, 1))
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  mesh.computeBoundingSphere()
  return mesh
}
