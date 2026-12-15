import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { createFlight, launchNear, advanceFlight, clearance, route } from '../src/world/flight.ts'
import { destinations, shotNames, townFrame, isletView } from '../src/world/views.ts'
import { harbour, passage } from '../src/world/harbour.ts'
import { clothesline, linenFraction } from '../src/world/street.ts'
import { parts } from '../src/world/geometry.ts'

test('old links retain their launches and the unlisted isle stays last', () => {
  assert.equal(shotNames[4], '风车草坡')
  assert.deepEqual(shotNames.slice(-2), ['回声石门', '鲸息海峡'])
  assert.equal(shotNames.length, isletView)
  assert.deepEqual(Object.fromEntries(destinations.map((d) => [d.key, d.start])), {
    wind: 'wind',
    town: 'town',
    quay: 'quay',
    cat: 'town',
    reef: 'arch',
    whales: 'ocean',
    islet: 'islet',
  })
  assert.equal(new Set(destinations.map((d) => d.id)).size, destinations.length)
})
for (const key of ['town', 'quay']) {
  test(key + ' starts clear of terrain and reaches the first stop hands-off', () => {
    const f = createFlight()
    launchNear(f, key)
    assert.equal(f.mode, 'manual')
    assert.ok(f.y > clearance(f.x, f.z) + 1)
    const initial = f.y
    advanceFlight(f, 1 / 60)
    assert.ok(Math.abs(f.y - initial) < 0.1)
    advanceFlight(f, 7)
    assert.equal(f.visited, 1)
    assert.ok(!f.homecoming)
  })
}
test('laundry is put out in stages, flutters in the wind, and is cleared by sundown', () => {
  const { items, update } = clothesline(parts(), () => 9)
  assert.equal(linenFraction(7.31, 0), 1)
  assert.equal(linenFraction(7.31, 5), 0)
  assert.equal(linenFraction(17.3, 0), 0)
  assert.equal(linenFraction(17.3, 5), 1)
  update(2, 12, 0.7)
  const snapshots = items.map((o) => o.attr.array.slice())
  update(3, 12, 0.7)
  items.forEach(({ attr, mesh }, i) => {
    assert.ok(mesh.visible)
    assert.notDeepEqual(attr.array, snapshots[i])
    assert.ok(attr.array.every(Number.isFinite))
  })
  update(3, 18, 0.7)
  assert.ok(items.every(({ mesh }) => !mesh.visible))
})
test('scrubbing the clock restores boat position and cabin light independently of wave motion', () => {
  const { group, update } = harbour(() => 5)
  const boat = group.getObjectByName('归港的小渔船')
  update(4, 22, 1)
  const dock = boat.position.clone()
  assert.ok(boat.children[0].visible)
  update(4, 12, 0)
  assert.ok(boat.position.distanceTo(dock) > 80)
  assert.ok(!boat.children[0].visible)
  update(4, 22, 1)
  assert.deepEqual(boat.position, dock)
  assert.ok(passage(6.6) < passage(6.9))
  assert.ok(passage(17) > passage(17.6))
  assert.equal(passage(24), passage(0))
})
for (const aspect of [1280 / 720, 390 / 844, 768 / 1024]) {
  test('shop and harbour landmarks stay framed at aspect ' + aspect, () => {
    for (const quay of [true, false])
      for (let t = 0; t < 72; t += 2) {
        const eye = new Vector3(),
          target = new Vector3()
        const camera = new PerspectiveCamera(townFrame(quay, t, aspect, eye, target), aspect, 0.1, 500)
        camera.position.copy(eye)
        camera.position.x += 0.52 * Math.sin(0.17 * t)
        camera.position.y += 0.105 * Math.sin(0.56 * t)
        camera.lookAt(target)
        camera.updateMatrixWorld()
        const landmarks = quay
          ? [
              [0, 29.78, 0],
              [37, 1, 10.08],
            ]
          : [
              [15.35, 8, 16.8],
              [20.65, 8, 16.8],
              [18, 9.4, 15.25],
            ]
        for (const [x, y, z] of landmarks) {
          const p = new Vector3(route[2].x + x, y, route[2].z + z).project(camera)
          assert.ok(
            Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1,
            JSON.stringify({ quay, t, p }),
          )
        }
      }
  })
}
