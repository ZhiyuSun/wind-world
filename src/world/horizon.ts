import { createWindIslet } from './windIslet.ts'
import { Group, MathUtils, Vector3 } from 'three'
import { parts, type Point } from './geometry.ts'
import { excursions, type Flight } from './flight.ts'
import { createPod } from './whales.ts'
import { createReefs } from './reefs.ts'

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

export function createHorizon() {
  const group = new Group(),
    sky = new Group()
  const island = createWindIslet()
  group.add(island.group)
  const podAtSea = createPod()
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
  const reefs = createReefs(group)
  return {
    group,
    materials: reefs.materials,
    dispose: reefs.dispose,
    update(t: number, eye: Vector3, swimTime = t, breach = -1, lamps = 0, flight?: Flight) {
      island.update(
        flight?.clock ?? t,
        eye,
        lamps,
        flight?.ringing ?? -1,
        flight?.driftX,
        flight?.driftZ,
      )
      reefs.update(t, eye)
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
      podAtSea.group.visible = eye.distanceTo(podAtSea.group.position) < 254
      if (podAtSea.group.visible) podAtSea.update(swimTime, breach)
    },
  }
}
