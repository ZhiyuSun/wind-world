import { Group, MathUtils, Vector3 } from 'three'
import { parts, type Point } from './geometry.ts'
import { excursions } from './flight.ts'
import { reefAt, spacing } from './waters.ts'

const tau = Math.PI * 2
const linen = 0xfff5d9,
  vermilion = 0xe44828,
  brass = 0xe6a74b,
  blue = 0x174967

// A postal airship and two smaller observation balloons travel in loose formation.
function aerostat(ship: boolean, ink: number) {
  const { quad, tri, box, beam, finish } = parts()
  const gores = 24
  const point = (i: number, j: number): Point => {
    const a = (i * tau) / gores,
      b = (j * Math.PI) / 18
    const lobe = (i % 1 ? 1 : 0.985) * Math.sin(b)
    return ship
      ? [-18 * Math.cos(b), 8 * lobe * Math.sin(a), 8 * lobe * Math.cos(a)]
      : [7.6 * lobe * Math.cos(a), 9.5 * Math.cos(b), 7.6 * lobe * Math.sin(a)]
  }
  for (let i = 0; i < gores; i++) {
    for (let j = 0; j < 18; j++) {
      const stripe = ship
        ? j === 3 || j === 14 || j === 15 || i === 13 || i === 22
        : Math.floor(i / 2) % 2 === 0
      const color = j <= 1 || j >= 16 ? ink : j === 2 || j === 13 ? brass : stripe ? ink : linen
      const a = ((i + 0.5) * tau) / gores,
        b = ((j + 0.5) * Math.PI) / 18
      const sun = ship
        ? Math.sin(a) * 0.53 - Math.cos(b) * 0.26
        : Math.cos(b) * 0.42 - Math.cos(a) * 0.26
      for (const k of [0, 0.5])
        quad(
          point(i + k, j),
          point(i + 0.5 + k, j),
          point(i + 0.5 + k, j + 1),
          point(i + k, j + 1),
          color,
          0.72 + sun + (k ? 0.055 : 0),
        )
    }
  }
  if (ship) {
    for (const s of [-1, 1]) {
      quad([9, s * 3, 0], [15, s * 8, 0], [20, s * 8, 0], [17, s * 0.6, 0], ink)
      quad([10, 0, s * 3], [15, 0, s * 8], [20, 0, s * 8], [17, 0, s * 0.6], ink, 0.76)
      // A painted envelope, on both flanks.
      const p = (x: number, y: number): Point => [x, y, s * 8.08]
      quad(p(-3, -1.5), p(3, -1.5), p(3, 1.5), p(-3, 1.5), ink)
      tri(p(-2.9, 1.6), p(2.9, 1.6), [0, -0.55, s * 8.2], linen)
      for (const x of [-4, 4]) beam([x, -5.9, s * 4.8], [x * 0.8, -11, s * 1.45], 0.075, blue)
    }
    box(0, -11.5, 0, 9, 1.68, 3, 0x98562c)
    box(0, -10.42, 0, 8.7, 1.25, 2.8, brass)
    box(0, -9.7, 0, 9.2, 0.24, 3.3, blue)
    for (let i = -3; i <= 3; i++) box(1.16 * i, -10.41, 0, 0.83, 0.8, 2.87, blue)
    beam([4, -11.6, 0], [15, -13.1, 0], 0.034, brass)
    for (let i = 0; i < 10; i++)
      tri(
        [4 + i, -11.6 - i * 0.135, 0],
        [5 + i, -11.74 - i * 0.135, 0],
        [4.8 + i, -13.1 - i * 0.135, 0],
        i % 2 ? linen : ink,
      )
  } else {
    for (const x of [-1, 1])
      for (const z of [-1, 1]) beam([2.2 * x, -8.4, 2.2 * z], [x, -13, z], 0.062, blue)
    box(0, -13.55, 0, 2.6, 1.8, 2.6, 0xab5e31)
    box(0, -12.8, 0, 2.82, 0.24, 2.82, brass)
  }
  return finish()
}

function rockGarden() {
  const { quad, tri, finish } = parts()
  for (let j = 0; j < 19; j++) {
    const x = 12 * Math.sin(2.38 * j),
      z = 7 * Math.cos(4.42 * j)
    const radius = 2.4 + 2 * Math.cos(j * 1.54) + 2.1
    const h = (0.6 + 0.4 * Math.cos(1.94 * j)) * (4 + radius)
    const edge = (i: number, k: number): Point => {
      const a = (i * tau) / 9
      const r = radius * [1.17, 0.9, 0.65, 0.53][k] * (1 + 0.14 * Math.cos(a * 3 + j))
      return [
        x + Math.sin(a) * r + 1.6 * k * 0.3,
        Math.max(0.03, h * [0, 0.47, 0.91, 1][k]),
        z + Math.cos(a) * r,
      ]
    }
    for (let i = 0; i < 9; i++) {
      const l = 0.71 + 0.36 * Math.cos(((i + 0.5) * tau) / 9 + 0.94)
      for (let k = 0; k < 3; k++)
        quad(
          edge(i, k),
          edge(i + 1, k),
          edge(i + 1, k + 1),
          edge(i, k + 1),
          [0x5c5961, 0x978376, 0x54833b][k],
          l,
        )
      tri(edge(i, 3), edge(i + 1, 3), [x + 1.4, h + 0.38, z], 0x90b844, l)
      if (i % 4)
        tri(
          edge(i, 0),
          [
            x + radius * 1.56 * Math.sin(((i + 0.4) * tau) / 9),
            0.055,
            z + radius * 1.56 * Math.cos(((i + 0.4) * tau) / 9),
          ],
          edge(i + 1, 0),
          0xaff5ef,
        )
      if (j % 3 === 0) tri(edge(i, 3), edge(i + 1, 3), [x + 1.25, h + 3.26, z], 0x286345, l)
    }
  }
  return finish()
}

// The hull is built around a spine from rostrum to flukes. Clip submerged
// triangles in both the main view and its reflected pass.
function whale() {
  const { tri, quad, finish } = parts()
  const stations = [
    [-12, 0.04, 0.09, -0.7],
    [-11, 1.6, 1.9, -0.28],
    [-8, 2.73, 2.9, 0.08],
    [-5, 3.13, 3.1, 0.15],
    [-2, 3.29, 3.18, 0.06],
    [1, 2.94, 2.82, 0],
    [4, 2.35, 2.17, -0.06],
    [8, 1.31, 1, -0.37],
    [11, 0.87, 0.68, -0.17],
    [13, 0.66, 0.54, 0.49],
    [14, 0.38, 0.48, 0.71],
  ]
  const ring = (i: number, j: number): Point => {
    const [x, h, w, y] = stations[i],
      a = (tau * j) / 24
    return [x, y + Math.cos(a) * h, Math.sin(a) * w]
  }
  for (let i = 0; i < stations.length - 1; i++)
    for (let j = 0; j < 24; j++) {
      const p = Math.cos((tau * (j + 0.5)) / 24)
      quad(
        ring(i, j),
        ring(i + 1, j),
        ring(i + 1, j + 1),
        ring(i, j + 1),
        p < -0.31 ? 0xc9eef0 : p < 0.15 ? 0x397597 : 0x234e71,
        0.85 + 0.4 * p,
      )
    }
  tri([2.3, 2.52, 0], [5.7, 3.86, 0], [5.19, 1.53, 0], 0x234b69)
  for (const s of [-1, 1]) {
    quad([-6, 0, s * 2.8], [-2, 0.08, s * 2.71], [3, -0.66, s * 7], [0.4, -0.51, s * 7.62], 0x356382)
    tri([3, -0.66, s * 7], [4.5, -0.8, s * 9], [0.4, -0.51, s * 7.62], 0xb7dae3)
    quad([11.5, -0.22, 0], [14.4, 0.29, s * 4.8], [17, 0.74, s * 5.7], [15, 0.65, s * 1.7], 0x244d6e)
    tri([11.5, -0.22, 0], [15, 0.65, s * 1.7], [14.1, 0.72, 0], 0x1b4164)
    for (let i = 0; i < 20; i++) {
      const j = (i % 6) + 2,
        k = s > 0 ? 2 + (i % 4) : 22 - (i % 4)
      const [x, y, z] = ring(j, k)
      tri([x, y + 0.05, z], [x + 0.44, y + 0.1, z], [x + 0.14, y + 0.08, z + 0.16 * s], 0x749cb0)
    }
  }
  const hull = finish()
  hull.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying float surface;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      surface=(modelMatrix*vec4(position,1.)).y*sign(modelMatrix[1].y);`,
      )
    shader.fragmentShader =
      'varying float surface;\n' +
      shader.fragmentShader.replace('#include <clipping_planes_fragment>', `if(surface < 0.) discard;`)
  }
  return hull
}

function pod() {
  const group = new Group()
  const hull = whale()
  const animals = [0, 1].map((i) => {
    const body = hull.clone()
    const foam = parts()
    for (let j = 0; j < 92; j++) {
      const x = ((j * 4.959) % 26) - 10,
        z = (j % 2 ? -1 : 1) * (3.25 + Math.sin(j * 1.45) * 0.58 + Math.max(0, x - 1) * 0.19)
      foam.tri(
        [x, 0.08, z],
        [x + 1 + (j % 3), 0.08, z + 0.24],
        [x + 0.3, 0.08, z + 0.33],
        j % 3 ? 0xc1f9f3 : 0x70d7e1,
      )
    }
    const spray = parts()
    for (let j = 0; j < 70; j++) {
      const a = j * 2.4,
        r = 0.4 + (j % 9) * 0.35,
        y = 5 + (j % 13) * 0.35
      const p: Point = [Math.sin(a) * r, y, Math.cos(a) * r]
      spray.tri(
        [0, 0, 0],
        [p[0] * 0.27, y * 0.64, p[2] * 0.27],
        [p[0] * 0.27 + 0.084, y * 0.52, p[2] * 0.27 + 0.074],
        0xdffbff,
      )
      spray.tri(p, [p[0] + 0.12, y + 0.34, p[2]], [p[0] - 0.07, y + 0.13, p[2] + 0.15], 0xffffff)
    }
    const spout = spray.finish(),
      wake = foam.finish()
    const swimmer = new Group()
    swimmer.add(body, spout, wake)
    swimmer.scale.setScalar(i ? 0.65 : 1)
    group.add(swimmer)
    return { body, spout, wake, swimmer }
  })
  group.position.set(excursions.ocean.x, 0, excursions.ocean.z)
  return {
    group,
    update(t: number) {
      animals.forEach(({ body, spout, wake, swimmer }, i) => {
        const a = 0.114 * t + i * 0.91
        const phase = t * 0.68 + i * 2.83
        swimmer.position.set(19 * Math.cos(a), 0, 19 * Math.sin(a))
        swimmer.rotation.y = Math.PI * 0.5 - a
        const dive = Math.max(0, Math.cos(phase))
        body.position.y = -0.8 - 2.54 * dive
        body.rotation.z = 0.075 * Math.sin(phase) + 0.58 * dive * dive
        wake.scale.z = 1 + 0.083 * Math.sin(phase * 2)
        spout.position.set(-6, 1.28, 0)
        const q = Math.max(0, -Math.cos(phase))
        spout.scale.set(0.7 + q * 0.4, q * q, 0.7 + q * 0.4)
        spout.visible = q > 0.15
      })
    },
  }
}

export function createHorizon() {
  const group = new Group(),
    sky = new Group()
  const podAtSea = pod()
  const ships = [aerostat(true, vermilion), aerostat(false, 0xe9a137), aerostat(false, 0x138795)]
  ships.forEach((ship) => {
    ship.material.transparent = true
    ship.material.fog = false
  })
  const moorings = [
    [-8, 124, -65, 1.12],
    [24, 116, -28, 0.83],
    [53, 144, -104, 1.26],
  ]
  ships.forEach((ship, i) => {
    ship.scale.setScalar(moorings[i][3])
    sky.add(ship)
  })
  sky.position.set(excursions.sky.x, 0, excursions.sky.z)
  group.add(podAtSea.group, sky)
  const original = rockGarden()
  const gardens = Array.from({ length: 25 }, () => {
    const mesh = original.clone()
    mesh.material = original.material.clone()
    mesh.material.transparent = true
    mesh.material.fog = false
    mesh.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float depth=gl_FragCoord.z/gl_FragCoord.w;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.338,.64),smoothstep(36.,278.,depth));`,
      )
    }
    group.add(mesh)
    return mesh
  })
  let column = Infinity,
    row = Infinity
  return {
    group,
    update(t: number, eye: Vector3) {
      const u = Math.round(eye.x / spacing),
        v = Math.round(eye.z / spacing)
      if (column !== u || row !== v) {
        column = u
        row = v
        gardens.forEach((mesh, i) => {
          const cell = reefAt(u + (i % 5) - 2, v + Math.floor(i / 5) - 2)
          mesh.position.set(cell.x, 0, cell.z)
          mesh.scale.setScalar(cell.scale)
          mesh.rotation.y = cell.angle
          mesh.visible = cell.present
        })
      }
      gardens.forEach((mesh) => {
        if (!mesh.visible) return
        mesh.material.opacity = 1 - MathUtils.smoothstep(eye.distanceTo(mesh.position), 182, 308)
        mesh.material.visible = mesh.material.opacity > 0
      })
      sky.visible = eye.y > 36 && eye.distanceTo(sky.position) < 475
      ships.forEach((ship, i) => {
        const [x, y, z] = moorings[i]
        ship.material.opacity =
          MathUtils.smoothstep(eye.y, 36, 84) *
          (1 -
            MathUtils.smoothstep(
              Math.hypot(eye.x - x - sky.position.x, eye.z - z - sky.position.z, eye.y - y),
              105,
              305,
            ))
        ship.visible = ship.material.opacity > 0
        ship.position.set(x + 3 * Math.cos(0.17 * t + i), y + 1.73 * Math.sin(0.23 * t + i), z)
        ship.rotation.set(
          0.025 * Math.cos(0.31 * t),
          0.37 + 0.15 * Math.sin(t * 0.16),
          0.04 * Math.sin(0.43 * t),
        )
      })
      podAtSea.group.visible = eye.distanceTo(podAtSea.group.position) < 377
      if (podAtSea.group.visible) podAtSea.update(t)
    },
  }
}
