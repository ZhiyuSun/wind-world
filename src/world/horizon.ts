import { moorings, vesselX } from './fleet.ts'
import { createWindIslet } from './windIslet.ts'
import { Group, MathUtils, Mesh, Vector3 } from 'three'
import { airship, balloon } from './aerostat.ts'
import { excursions, type Flight } from './flight.ts'
import { createPod } from './whales.ts'
import { createReefs } from './reefs.ts'

export function createHorizon() {
  const group = new Group(),
    sky = new Group()
  const island = createWindIslet()
  group.add(island.group)
  const podAtSea = createPod()
  const ships = [airship(), balloon(0xf6a11a, 0xd84528), balloon(0x0d8792, 0xda5a2f)]
  ships.forEach((ship) => {
    ship.material.transparent = true
    ship.material.fog = false
    // The two independent propellers share the hull fade and coastal tint.
    for (const prop of ship.children) {
      if (prop instanceof Mesh) prop.material = ship.material
    }
  })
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
          MathUtils.smoothstep(eye.y, 69, 89) *
          (1 -
            MathUtils.smoothstep(
              Math.hypot(eye.x - x - sky.position.x, eye.z - z - sky.position.z, eye.y - y),
              105,
              305,
            ))
        ship.visible = ship.material.opacity > 0
        for (const prop of ship.children) prop.rotation.x = Math.sign(prop.position.z) * t * 4.82
        ship.position.set(vesselX(t, i), y + 1.73 * Math.sin(0.23 * t + i), z)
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
