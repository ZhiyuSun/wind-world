import { columns, centerX, centerZ, swell } from './breeze.ts'
import { harbourOrigin } from './bench.ts'
import { inbound } from './arch.ts'
import { archReef } from './waters.ts'
import {
  type Vector3,
  MathUtils,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  CanvasTexture,
  SRGBColorSpace,
} from 'three'

import { parts, type Point } from './geometry.ts'
import type { Flight } from './flight.ts'

function hull() {
  const { beam, box, quad, finish } = parts()
  const oak = 0xae6635,
    ivory = 0xfff2cf,
    dark = 0x173d50,
    rope = 0x805730
  function point(t: number, s: number, y: number): Point {
    const rim = 0.32 * Math.pow(1 - t, 4) + 0.095 * Math.pow(t, 4)
    const width = 0.955 * Math.sin((0.87 * t + 0.001) * Math.PI)
    return [
      -3.38 + t * 6.51 + (1 - y) * (0.93 - t * 1.17),
      0.023 + y * (0.75 + rim),
      s * width * (0.73 + y * 0.27),
    ]
  }
  const bands = [
    [0, 0.14, 0x133d51],
    [0.14, 0.34, 0x16627a],
    [0.34, 0.39, 0xeeb454],
    [0.39, 0.81, 0xffffe3],
    [0.81, 0.89, 0x226579],
    [0.89, 0.96, ivory],
    [0.96, 1, oak],
  ]
  for (let i = 0; i < 32; i++) {
    const a = i / 32,
      b = (i + 1) / 32
    quad(point(a, -1, 1), point(b, -1, 1), point(b, 1, 1), point(a, 1, 1), 0xdfa465)
    for (const s of [-1, 1]) {
      for (const [lo, hi, color] of bands) {
        quad(
          point(a, s, lo),
          point(b, s, lo),
          point(b, s, hi),
          point(a, s, hi),
          color,
          0.74 + 0.22 * Math.cos(Math.PI * a),
        )
      }
    }
  }
  quad(point(1, 1, 0), point(1, -1, 0), point(1, -1, 1), point(1, 1, 1), dark)
  for (const s of [-1, 1]) {
    let prev: Point | undefined
    for (let i = 0; i <= 10; i++) {
      const p = point(i / 10, s, 1),
        q: Point = [p[0], p[1] + 0.33, p[2]]
      beam(p, q, 0.014, ivory)
      if (prev) beam(prev, q, 0.012, 0xecd3a0)
      prev = q
    }
    for (const u of [0.37, 0.463, 0.56, 0.657]) {
      const [x, y, z] = point(u, s, 0.6)
      box(x, y, z, 0.23, 0.099, 0.033, dark)
    }
  }
  box(0.76, 0.921, 0, 1.9, 0.42, 1.19, ivory)
  box(0.76, 1.16, 0, 2.06, 0.068, 1.28, oak)
  box(0.8, 1.208, 0, 1.84, 0.045, 1.12, ivory)
  for (let i = 0; i < 4; i++) box(0.087 + i * 0.438, 0.977, 0, 0.325, 0.199, 1.213, dark)
  beam([-0.41, 0.75, 0], [-0.41, 7.19, 0], 0.053, oak)
  beam([-0.41, 1.57, 0], [2.78, 1.57, 0], 0.052, oak)
  beam([-3.48, 1.03, 0], [-0.412, 6.65, 0], 0.012, rope)
  beam([-0.41, 7.03, 0], [3.07, 0.93, 0], 0.011, rope)
  for (const s of [-1, 1]) {
    beam([-0.41, 5.35, 0], [-0.009, 0.81, 0.824 * s], 0.009, rope)
    beam([-0.41, 5.35, 0], [-1.22, 0.85, 0.69 * s], 0.009, rope)
  }
  return finish()
}

function makeCloth() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  const wash = ctx.createLinearGradient(0, 0, 512, 0)
  wash.addColorStop(0, '#eadbbd')
  wash.addColorStop(0.09, '#fff9ed')
  wash.addColorStop(0.55, '#fff7dd')
  wash.addColorStop(1, '#f0c98c')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, 512, 1024)
  for (let y = 0; y < 1024; y += 130) {
    ctx.fillStyle = 'rgba(148,79,25,.12)'
    ctx.fillRect(0, y, 512, 2)
    ctx.fillStyle = 'white'
    ctx.fillRect(0, y + 2, 512, 2)
  }
  ctx.fillStyle = '#ed5840'
  ctx.fillRect(0, 930, 512, 30)
  ctx.fillRect(0, 971, 512, 6)
  ctx.beginPath()
  ctx.arc(126, 618, 63, 0, Math.PI * 2)
  ctx.fill()
  // White origami silhouette, also used on the site's masthead.
  ctx.fillStyle = '#fff9ec'
  ctx.beginPath()
  ctx.moveTo(76, 611)
  ctx.lineTo(172, 587)
  ctx.lineTo(129, 649)
  ctx.lineTo(121, 621)
  ctx.lineTo(152, 601)
  ctx.lineTo(113, 618)
  ctx.fill()
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return map
}

function sail(main: boolean, cloth: CanvasTexture) {
  const vertices: number[] = [],
    uvs: number[] = [],
    indices: number[] = [],
    colors: number[] = []
  const across = 20,
    up = 40
  for (let j = 0; j <= up; j++)
    for (let i = 0; i <= across; i++) {
      const u = i / across,
        v = j / up
      const chord = (main ? 2.92 : 2.48) * (1 - 0.99 * v)
      const belly = Math.sin(u * Math.PI) * (1 - v * v)
      const x = main ? -0.338 + u * chord : -0.608 - (1 - u) * chord
      const y = main ? 1.678 + 5.19 * v + 0.036 * belly : 1.314 + 4.934 * v + 0.15 * u * (1 - v)
      vertices.push(x, y, (main ? 1 : -1) * (0.058 + 0.375 * belly + 0.015 * Math.sin(24 * v) * belly))
      uvs.push(u * (1 - v), v)
      const shade = main ? 0.825 + 0.175 * belly + 0.092 * v : 0.62 + 0.23 * u + 0.18 * v
      colors.push(shade, main ? shade : shade * 1.12, main ? shade : shade * 1.28)
      if (i && j) {
        const k = j * (across + 1) + i
        indices.push(k - across - 2, k - 1, k, k - across - 2, k, k - across - 1)
      }
    }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  return new Mesh(
    g,
    new MeshBasicMaterial({
      map: main ? cloth : null,
      color: main ? 0xffffff : 0xfffcf0,
      side: DoubleSide,
      vertexColors: true,
    }),
  )
}

function pennant() {
  const geom = new BufferGeometry()
  const pts: number[] = [],
    ix: number[] = []
  for (let i = 0; i <= 12; i++) {
    const u = i / 12
    pts.push(-0.41 + u * 0.94, 7.15, 0, -0.41 + u * 0.94, 6.806 + u * 0.34, 0)
    const k = i * 2
    if (i) ix.push(k - 2, k - 1, k, k - 1, k, k + 1)
  }
  geom.setAttribute('position', new Float32BufferAttribute(pts, 3))
  geom.setIndex(ix)
  return new Mesh(geom, new MeshBasicMaterial({ color: 0xf5472d, side: DoubleSide }))
}

export function createFleet() {
  const group = new Group(),
    cloth = makeCloth()
  const flag = pennant()
  const boat = new Group()
  boat.add(hull(), sail(true, cloth), sail(false, cloth), flag)
  const boats = [
    [4.1, -6, 1, 0.193],
    [-13.3, -23, 0.48, -0.58],
    [-4, -47, 0.46, 0.32],
    [17, -53, 0.52, -0.64],
    [28, -36, 0.81, 1.05],
    [-39, -68, 0.83, 0.12],
  ].map(([x, z, size, yaw]) => {
    const model = boat.clone()
    model.scale.setScalar(size)
    group.add(model)
    return { model, x, z, size, yaw }
  })
  const update = (time: number) => {
    const attr = flag.geometry.getAttribute('position')
    const gust = 0.5 + swell(4, -6, time)
    for (let i = 0; i < attr.count; i++) {
      const u = Math.floor(i / 2) / 12
      const wave = Math.sin(10 * u - 5 * time) * gust
      attr.setY(i, 7.15 - 0.34 * (i % 2) * (1 - u) + u * (0.065 * wave - 0.08))
      attr.setZ(i, 0.14 * wave * u)
    }
    attr.needsUpdate = true
    boats.forEach(({ model, x, z, size, yaw }, i) => {
      const t = time + i * 1.67
      model.position.set(
        x + 0.71 * Math.sin(t * 0.14),
        0.041 * Math.sin(t * 1.21) * size,
        z + 0.24 * Math.sin(t * 0.27),
      )
      model.rotation.set(
        0.032 * Math.sin(t * 0.52),
        yaw + 0.052 * Math.sin(t * 0.205),
        0.022 * Math.cos(t * 0.96),
      )
    })
  }
  return { group, cloth, update }
}

export function createFlock() {
  const group = new Group()
  const body = parts()
  body.tri([-0.29, 0, 0], [0.3, 0, 0.084], [0.268, 0.031, -0.082], 0xe0edf2)
  body.box(-0.19, 0.037, 0, 0.23, 0.106, 0.14, 0xffffff)
  body.beam([-0.31, 0.04, 0], [-0.417, 0.023, 0], 0.021, 0xf5a74a)
  const center = body.finish()
  const wing = parts()
  wing.quad([-0.14, 0, 0], [0.16, 0, 0], [0.094, 0.19, 0.47], [-0.14, 0.21, 0.49], 0xfffdf4)
  wing.quad(
    [-0.14, 0.21, 0.49],
    [0.094, 0.19, 0.47],
    [0.218, 0.184, 0.81],
    [0.087, 0.21, 0.78],
    0xdee9ec,
  )
  wing.tri([0.087, 0.21, 0.78], [0.218, 0.184, 0.81], [0.317, 0.125, 0.974], 0x384d67)
  const left = wing.finish()
  const offshore = 18 + 6 * columns.length
  const flock = Array.from({ length: offshore + 3 }, (_, i) => {
    const bird = new Group(),
      a = left.clone(),
      b = left.clone()
    b.scale.z = -1
    bird.add(center.clone(), a, b)
    bird.scale.setScalar(0.55 + (i % 3) * 0.145)
    group.add(bird)
    return { bird, a, b }
  })
  return {
    group,
    update(t: number, f: Flight, eye: Vector3, lift = 1, night = 0) {
      flock.forEach(({ bird, a, b }, i) => {
        const beat = 0.142 + 0.355 * Math.max(0, Math.sin(t * 1.1 + i))
        a.rotation.x = beat * Math.sin(t * 4.67 + i * 1.75)
        b.rotation.x = -a.rotation.x
        // Three gulls bank beyond the bakery. Stay clear of the tower and
        // give the last flight its empty horizon.
        if (i >= offshore) {
          const k = i - offshore
          const distance = Math.hypot(eye.x - harbourOrigin.x, eye.z - harbourOrigin.z)
          const amount = (1 - night) * lift * (1 - MathUtils.smoothstep(distance, 47, 86))
          bird.visible = amount > 0.001
          if (!bird.visible) return
          const angle = t * 0.23 - k * 0.21 - 0.79
          const radius = 12.7 + 1.23 * k
          bird.position.set(
            harbourOrigin.x + 29 + radius * Math.sin(angle),
            17.6 + 1.02 * k + 1.64 * Math.sin(angle * 2 + k * 0.9),
            harbourOrigin.z - 6.1 - radius * Math.cos(angle),
          )
          bird.scale.setScalar(amount * (0.91 + 0.13 * k))
          bird.rotation.set(-0.23, Math.PI - angle, -0.14 * Math.cos(angle * 2 + k * 0.9), 'YXZ')
          return
        }
        if (i >= 18) {
          const col = Math.floor((i - 18) / 6)
          const x = centerX(col, eye.x),
            z = centerZ(col, eye.z)
          const distance = Math.hypot(eye.x - x, eye.z - z)
          bird.visible = lift > 0 && distance < 137 && eye.y < 139
          if (!bird.visible) return
          const k = i % 6
          const angle = 0.55 * t + i * 2.4 + 0.28 * Math.sin(0.4 * t + i)
          const radius = 7 + 1.61 * k + Math.sin(0.22 * t + i)
          const y = 11 + 5 * k + 6.9 * Math.sin(0.27 * t + 1.4 * i)
          bird.position.set(x + radius * Math.sin(angle), y, z + radius * Math.cos(angle))
          bird.scale.setScalar(
            lift * (0.93 + 0.16 * (k % 3)) * (1 - MathUtils.smoothstep(distance, 85, 137)),
          )
          bird.rotation.set(-0.34, Math.PI + angle, -0.17 * Math.cos(0.27 * t + 1.4 * i), 'YXZ')
          a.rotation.x = 0.12 + 0.041 * Math.sin(i + t * 2)
          b.rotation.x = -a.rotation.x
          return
        }
        if (i >= 10) {
          const dt = 5.5 - f.wind
          const sign = f.passage || 1
          bird.visible = f.wind > 0.65 && dt > (i - 10) * 0.06
          if (!bird.visible) return
          const k = dt - (i - 10) * 0.06
          const offset = (i % 2 ? 1 : -1) * (2.6 + (i % 3) + 0.71 * k * k)
          const travel = (11 + (i % 4) * 1.82 + k * (10 + (i % 3))) * sign
          bird.position.set(
            archReef.x + Math.sin(inbound) * travel + Math.cos(inbound) * offset,
            0.85 + k * (2.3 + (i % 3) * 0.61) + k * k * 0.32,
            archReef.z - Math.cos(inbound) * travel + Math.sin(inbound) * offset,
          )
          bird.rotation.y = -inbound - (sign * Math.PI) / 2 + (i % 2 ? 1 : -1) * k * 0.115
          a.rotation.x = 0.58 * Math.sin(9 * k + i)
          b.rotation.x = -a.rotation.x
          return
        }
        if (i >= 8) {
          bird.visible = f.escort > 0
          if (!bird.visible) return
          const s = i === 8 ? 1 : -1
          const enter = Math.max(0, (f.escort - 9) / 3)
          const leave = Math.max(0, (3 - f.escort) / 3)
          const offset =
            s * (2.42 + Math.sin(0.88 * t + i) * 0.29 + 11 * enter * enter + 24 * leave * leave)
          const forward = 1.83 + s * 0.91 + Math.cos(0.98 * t + i) * 0.62 + 6 * leave
          const dx = Math.sin(f.heading),
            dz = -Math.cos(f.heading)
          bird.position.set(
            f.x + dx * forward - dz * offset,
            f.y + 0.35 + 0.29 * Math.sin(t * 2 + i) + 2 * enter + 9 * leave * leave,
            f.z + dz * forward + dx * offset,
          )
          bird.rotation.set(
            f.pitch * 0.7,
            -f.heading - Math.PI / 2 + s * (enter - leave) * 0.86,
            f.bank * 0.6,
            'ZXY',
          )
          return
        }
        const q = 0.142 * t + i * 0.32 + 1.12
        const radius = 12 + i * 0.86
        bird.position.set(
          radius * Math.cos(q),
          7.75 + i * 0.41 + Math.sin(t * 0.64 + i * 1.42),
          -24 + radius * Math.sin(q),
        )
        bird.rotation.y = Math.PI / 2 - q
        bird.rotation.z = 0.09 * Math.sin(q)
      })
    },
  }
}
