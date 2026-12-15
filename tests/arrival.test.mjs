import assert from 'node:assert/strict'
import test from 'node:test'
import {
  advanceFlight,
  bearing,
  createFlight,
  destination,
  enterFlight,
  excursions,
  guideTarget,
  navigate,
  toggleGuide,
} from '../src/world/flight.ts'
import { moorings, vesselX } from '../src/world/fleet.ts'
import { mailHeading } from '../src/world/views.ts'
import { sightseeing } from '../src/world/welcome.ts'
import { createHorizon } from '../src/world/horizon.ts'
import { Vector3 } from 'three'

const { sky } = excursions

function arrive(f, course) {
  navigate(f, course)
  for (let i = 0; i < 600 && f.mode === 'guide'; i++) advanceFlight(f, 0.1)
  assert.equal(f.mode, 'manual')
  assert.equal(sightseeing(f), course)
}

function checkView(f) {
  for (const offset of [0, 12, 24]) {
    f.weatherOffset = offset
    const ship = { x: sky.x + vesselX(f.clock + offset, 0), z: sky.z + moorings[0][2] }
    assert.ok(Math.abs(bearing(f, ship)) < 0.4, 'ship must be ahead at handover')
    const heading = mailHeading(f, 390 / 844, f.heading)
    assert.ok(
      Math.abs(bearing({ ...f, heading }, ship)) < 0.14,
      'portrait keeps the envelope in view',
    )
    assert.equal(mailHeading(f, 16 / 9, f.heading), f.heading)
    assert.equal(mailHeading(f, 0.45, f.heading + 1.6), f.heading + 1.6)
  }
}

test('the whale encounter stays on screen before the guide turns back for the mailship', () => {
  const f = createFlight()
  enterFlight(f)
  arrive(f, 'ocean')
  advanceFlight(f, 5.6)
  assert.ok(f.sawLeap)
  assert.equal(sightseeing(f), 'ocean')
  navigate(f, 'sky')
  assert.notEqual(guideTarget(f), destination(f))
  assert.equal(sightseeing(f), undefined)
  advanceFlight(f, 0.5, 0.7)
  assert.equal(f.mode, 'manual')
  assert.equal(guideTarget(f), sky)
  toggleGuide(f)
  assert.equal(f.mode, 'guide')
  assert.notEqual(guideTarget(f), sky)
  while (f.mode === 'guide' && f.clock < 100) advanceFlight(f, 0.1)
  assert.ok(f.balloons && f.whales && !f.skyFirst)
  checkView(f)
  assert.equal(sightseeing(f), 'sky')
  advanceFlight(f, 24)
  assert.equal(sightseeing(f), undefined)
  assert.equal(f.homecoming, 0)
})

test('guided high and low arrivals from all quadrants face the actual drifting fleet', () => {
  for (let i = 0; i < 12; i++)
    for (const y of [9, 118]) {
      const f = createFlight()
      enterFlight(f, true)
      const a = (i * Math.PI) / 6
      Object.assign(f, {
        x: sky.x + 210 * Math.sin(a),
        z: sky.z + 210 * Math.cos(a),
        y,
        heading: -a,
      })
      arrive(f, 'sky')
      checkView(f)
    }
})

test('a delayed departure still glides past the actual tail and balloon at different drift phases', () => {
  const horizon = createHorizon()
  const fleet = horizon.group.getObjectByName('云上邮船').parent
  const eye = new Vector3(),
    v = new Vector3()
  let samples = 0
  for (const delay of [6, 18, 45]) {
    const f = createFlight()
    enterFlight(f)
    advanceFlight(f, delay)
    arrive(f, 'sky')
    for (let i = 0; i < 65; i++) {
      advanceFlight(f, 0.2)
      eye.set(f.x, f.y, f.z)
      for (const offset of [0, 12, 24]) {
        horizon.update(f.clock + offset, eye)
        fleet.updateWorldMatrix(true, true)
        const dx = Math.sin(f.heading),
          dz = -Math.cos(f.heading)
        for (const ship of fleet.children) {
          if (Math.abs(ship.position.z + sky.z - f.z) > 35 || Math.abs(ship.position.y - f.y) > 18)
            continue
          const points = ship.geometry.attributes.position
          for (let k = 0; k < points.count; k++) {
            v.fromBufferAttribute(points, k).applyMatrix4(ship.matrixWorld).sub(eye)
            const ahead = v.x * dx + v.z * dz
            if (Math.abs(v.y) > 2.3 || ahead < -3 || ahead > 14) continue
            samples++
            assert.ok(Math.abs(v.x * dz - v.z * dx) > 2.1, ship.name)
          }
        }
      }
    }
  }
  assert.ok(samples > 0)
  horizon.dispose()
})
