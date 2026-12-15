import { Group, MathUtils } from 'three'
import { seat } from './bench.ts'
import type { Point } from './geometry.ts'
import { surface, turn } from './surface.ts'

const honey = 0xff983d,
  marmalade = 0xd35b23,
  rust = 0xb4431d,
  milk = 0xffefce,
  coffee = 0x482530
const { sin, cos, PI, sqrt } = Math
const smooth = MathUtils.smoothstep

function sleepingBody() {
  const body = surface()
  // The rump sits higher than the shoulders, tucked behind the forepaws.
  function coat(x: number, a: number, offset = 0): Point {
    const r = sqrt(1 - x * x),
      y = sin(a) * r,
      z = cos(a) * r
    return [
      -0.052 + (0.407 + offset) * x,
      0.204 - 0.027 * x + (0.225 + offset) * y,
      -0.035 + (0.225 + offset) * z,
    ]
  }
  function light(x: number, a: number) {
    const r = sqrt(1 - x * x),
      y = sin(a) * r,
      z = cos(a) * r
    return (
      (0.8 + 0.41 * y + 0.17 * z - 0.16 * x) *
      (1 - 0.44 * smooth(x, -0.25, 0.45) * smooth(z, 0, 0.6))
    )
  }
  body.patch(52, 36, (u, v) => {
    const x = -cos(v * PI),
      a = turn * u
    return [coat(x, a), sin(a) * sin(v * PI) < -0.45 ? milk : honey, light(x, a)]
  })
  for (let i = 0; i < 6; i++) {
    body.patch(5, 40, (u, t) => {
      const a = PI * t - (0.27 + 0.21 * cos(4 * i)) * (1 - t)
      const x =
        -0.68 +
        i * 0.22 +
        0.076 * cos(a * 2 + 0.63 * i) +
        0.066 * sin(4 * a + i) * cos(a) +
        0.12 * (u - 0.5) * Math.pow(Math.max(0, sin(t * PI)), 0.56)
      return [coat(x, a, 0.002), marmalade, light(x, a)]
    })
  }
  body.oval([0.17, 0.136, 0.079], [0.206, 0.126, 0.151], milk, 0.89)
  body.oval([-0.249, 0.141, 0.085], [0.179, 0.133, 0.122], 0xfb8931, 1, 28)
  for (let i = 0; i < 3; i++) {
    body.patch(4, 14, (u, t) => {
      const a = 0.19 + 0.76 * t,
        b = (i - 1) * 0.41 + 0.18 * t + 0.2 * (u - 0.5) * sin(PI * t)
      return [
        [-0.249 + 0.181 * sin(b) * cos(a), 0.141 + 0.135 * sin(a), 0.085 + 0.124 * cos(b) * cos(a)],
        marmalade,
        0.87 + 0.25 * t,
      ]
    })
  }
  body.oval([-0.122, 0.067, 0.151], [0.132, 0.065, 0.092], 0xf58632)
  body.oval([-0.061, 0.055, 0.19], [0.083, 0.054, 0.067], milk, 0.88)
  for (const s of [-1, 1]) {
    const x = 0.222 + s * 0.086,
      z = 0.212 - s * 0.017
    body.oval([x, 0.079, z - 0.028], [0.096, 0.077, 0.112], milk, 0.73)
    for (let j = -1; j <= 1; j++) {
      body.oval(
        [x + j * 0.045, 0.051, z + 0.067 - 0.012 * j * j],
        [0.043, 0.048 - 0.004 * j * j, 0.053],
        milk,
        1 - 0.08 * j * j,
        16,
      )
    }
  }
  return body.finish()
}

function ear(s: number) {
  const cup = surface()
  // Rounded outer rim, scooped inner shell and a soft fold at the base.
  cup.patch(36, 23, (u, t) => {
    const a = turn * u,
      r = Math.pow(1 - t, 0.65),
      rim = cos(a)
    const x = s * (0.043 * t + 0.085 * sin(a) * r)
    const y = 0.166 * t - 0.028 * sin(a) * r
    const z = 0.062 * rim * r - 0.036 * t - 0.038 * Math.max(0, rim) ** 4 * r
    const inside = rim > 0.63 && t < 0.84 && t > 0.11
    const ink = inside ? (t > 0.63 ? 0xf79979 : 0xffbda1) : rim < -0.4 ? marmalade : honey
    return [[x, y, z], ink, 0.63 + 0.4 * t + 0.19 * rim - 0.16 * x - 0.21 * sin(PI * t) * rim ** 12]
  })
  for (let i = 0; i < 4; i++) {
    const x = s * (0.012 + i * 0.012)
    cup.tri(
      [x, 0, 0.044],
      [x + s * 0.024, 0.055 + 0.014 * sin(2 * i), 0.036],
      [x + s * 0.012, 0, 0.044],
      0xffdeaa,
    )
  }
  const mesh = cup.finish()
  mesh.position.set(s * 0.112, 0.075, 0.036)
  mesh.rotation.y = s * 0.23
  return mesh
}

function sleepingFace() {
  const face = surface()
  const width = (y: number) => 0.203 * (1 - 0.103 * y + 0.049 * Math.exp(-((y + 0.28) ** 2) * 11))
  const front = (x: number, y: number) =>
    0.168 * sqrt(Math.max(0, 1 - (x / width(y / 0.168)) ** 2 - (y / 0.168) ** 2))
  face.patch(76, 44, (u, v) => {
    const lat = PI * (v - 0.5),
      a = turn * u
    const y = sin(lat),
      x = sin(a) * cos(lat),
      z = cos(a) * cos(lat)
    const blaze = z > 0 && y < -0.24 + 0.46 * Math.exp(-x * x * 38)
    const ink = blaze || y < -0.43 ? milk : y < -0.16 ? 0xffb75a : honey
    return [[width(y) * x, 0.168 * y, 0.168 * z], ink, 0.82 + 0.28 * y + 0.18 * z - 0.135 * x]
  })
  // Draw the tabby marks along the curved face. The eyelids follow the same
  // surface even when viewed from the far side of the bench.
  function mark(xy: (t: number) => [number, number], radius: number, ink: number) {
    face.patch(4, 18, (u, t) => {
      const [x, y] = xy(t)
      const w = radius * Math.pow(Math.max(0, sin(t * PI)), 0.64)
      const X = x + w * (2 * u - 1)
      return [[X, y, front(X, y) + 0.0016], ink, 0.87 + y * 1.5 - 0.7 * x]
    })
  }
  mark((t) => [0, 0.047 + 0.115 * t], 0.011, rust)
  for (const s of [-1, 1]) {
    mark((t) => [s * (0.025 + 0.028 * t + 0.009 * sin(PI * t)), 0.044 + 0.112 * t], 0.0095, rust)
    mark(
      (t) => [s * (0.055 + 0.024 * t + 0.013 * sin(PI * t)), 0.068 + 0.072 * t],
      0.0065,
      marmalade,
    )
    for (const j of [0, 1]) {
      face.patch(16, 3, (t, u) => {
        const x = s * (0.122 + 0.072 * t - 0.015 * j),
          y = 0.001 - 0.033 * j + 0.043 * t * t + 0.012 * (u - 0.5) * 2 * sin(PI * t)
        return [[x, y, front(x, y) + 0.0016], marmalade, 1 - 0.24 * t]
      })
    }
    const lid = (t: number): Point => {
      const x = s * (0.043 + 0.085 * t),
        y = 0.008 + 0.007 * t - 0.014 * sin(PI * t)
      return [x, y, front(x, y) + 0.0025]
    }
    face.sweep(
      18,
      8,
      lid,
      (t) => 0.0066 * Math.pow(Math.max(0, sin(PI * t)), 0.43),
      () => coffee,
    )
    face.oval([s * 0.043, -0.052, 0.144], [0.07, 0.048, 0.039], milk, 1, 28)
    face.sweep(
      14,
      6,
      (t) => [s * t * 0.034, -0.051 - 0.009 * sin(t * PI), 0.177 + 0.007 * t],
      (t) => 0.0023 * (1 - t ** 3),
      () => coffee,
    )
    for (const j of [0, 1, 2]) {
      face.oval(
        [s * (0.052 + 0.011 * j), -0.051 + 0.008 * (j % 2), 0.182 - 0.0018 * j],
        [0.0024, 0.0024, 0.0024],
        0x995732,
        1,
        8,
      )
      face.sweep(
        12,
        5,
        (t) => [
          s * (0.063 + 0.196 * t - 0.013 * j * t),
          -0.043 - 0.011 * j + (0.044 - 0.031 * j) * t - 0.042 * t * t,
          0.178 + 0.033 * t - 0.084 * t * t,
        ],
        (t) => 0.0022 * (1 - t * t),
        () => 0xfff6d9,
      )
    }
  }
  face.oval([0, -0.083, 0.129], [0.063, 0.032, 0.036], milk, 0.89)
  face.patch(20, 9, (u, t) => {
    const r = 0.023 * sqrt(1 - t),
      a = turn * u
    return [
      [r * sin(a), -0.024 - 0.023 * t, 0.182 + r * 0.46 * cos(a)],
      t < 0.3 ? 0xf38973 : 0xce6057,
      0.93 + 0.22 * cos(a) - 0.35 * t,
    ]
  })
  face.oval([0, -0.024, 0.182], [0.023, 0.004, 0.011], 0xffa089)
  const head = face.finish()
  head.position.set(0.228, 0.215, 0.152)
  head.rotation.set(-0.12, -0.085, -0.16)
  head.add(ear(-1), ear(1))
  return head
}

function curledTail() {
  const brush = surface()
  brush.sweep(
    84,
    16,
    (t) => [
      -0.326 * sin(t * PI * 0.93),
      -0.081 * smooth(t, 0, 0.49) - 0.327 * smooth(t, 0.565, 1),
      0.035 + 0.395 * t + 0.074 * sin(PI * t),
    ],
    (t) => (0.073 - 0.021 * t) * sqrt(Math.max(0, 1 - Math.max(0, (t - 0.91) / 0.09) ** 2)),
    (t) => (t > 0.85 ? milk : sin(8 * PI * t + 0.91) > 0.2 ? marmalade : honey),
  )
  const tail = brush.finish()
  tail.position.set(-0.289, 0.151, 0.032)
  return tail
}

export function sleepingCat() {
  const cat = new Group()
  const torso = sleepingBody(),
    head = sleepingFace(),
    tail = curledTail()
  cat.add(torso, head, tail)
  cat.name = '橘子树下的猫'
  cat.position.set(seat.x, seat.y, seat.z)
  return {
    cat,
    update(t: number) {
      const breath = sin(2.41 * t)
      torso.scale.y = 1 + 0.031 * breath
      head.rotation.z = -0.155 + 0.022 * cos(t * 2.41)
      head.position.y = 0.215 + 0.004 * breath
      const twitch = Math.max(0, cos(1.73 * t - 1.92)) ** 36
      head.children[0].rotation.z = 0.19 * twitch
      tail.rotation.y = 0.018 * sin(t * 1.34) + 0.06 * Math.max(0, sin(0.69 * t)) ** 7
    },
  }
}
