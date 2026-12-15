import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, PerspectiveCamera } from 'three'
import {
  advanceFlight,
  createFlight,
  launchNear,
  clearance,
  navigate,
  toggleGuide,
} from '../src/world/flight.ts'
import {
  hullX,
  hullZ,
  hullYaw,
  passage,
  wakeStrength,
  returnHour,
  returnDuration,
  startReturn,
} from '../src/world/homeward.ts'
import { createGlider } from '../src/world/glider.ts'
import { harbour } from '../src/world/harbour.ts'
import { harbourOrigin } from '../src/world/bench.ts'
import { returnFrame, follow } from '../src/world/views.ts'

function departure() {
  const f = createFlight()
  launchNear(f, 'quay')
  startReturn(f)
  return f
}

test('the cutter follows the tangent into the berth and loses its wake at rest', () => {
  const port = harbour(() => 5)
  const boat = port.group.getObjectByName('归港的小渔船')
  const point = new Vector3()
  const hull = boat.geometry.attributes.position
  for (let i = 0; i < 190; i++) {
    const h = 16.54 + i / 150
    const d = passage(h),
      next = passage(h + 0.00001)
    const angle = hullYaw(h, d)
    const dx = hullX(next) - hullX(d),
      dz = hullZ(next) - hullZ(d)
    assert.ok((dx * Math.cos(angle) - dz * Math.sin(angle)) / Math.hypot(dx, dz) > 0.9999)
    // The narrow bow, not the full width of the deck, turns towards the pier.
    if (d < 0.15) {
      port.update(i / 10, h, 0)
      port.group.updateMatrixWorld()
      for (let j = 0; j < hull.count; j++) {
        point.fromBufferAttribute(hull, j).applyMatrix4(boat.matrixWorld)
        if (point.y < 2.4) assert.ok(point.z > 8)
      }
    }
  }
  assert.ok(wakeStrength(17.1) > 0.94)
  for (const h of [0, 5, 12, 18, 23]) assert.equal(wakeStrength(h), 0)
  assert.equal(hullYaw(18, passage(18)), hullYaw(6, passage(6)))
})

test('slow glide, pause and early takeovers keep the flight continuous', () => {
  const a = departure(),
    b = departure()
  advanceFlight(a, 10, 0, 0, true)
  advanceFlight(b, 4.8)
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-6)
  const paused = { ...a }
  advanceFlight(a, 0)
  assert.deepEqual(a, paused)
  toggleGuide(a)
  assert.equal(a.mode, 'manual')
  assert.equal(a.returning, false)
  advanceFlight(b, 0.05, 1)
  assert.equal(b.mode, 'manual')
  assert.ok(Math.hypot(b.x - a.x, b.z - a.z) < 0.5)
  const c = departure()
  navigate(c, 'sky')
  assert.equal(c.returning, false)
  assert.equal(c.course, 'sky')
  advanceFlight(c, 1.5)
  assert.equal(c.returnMix, 0)
})

test('the glider clears the roofs and pier and leaves the sunset flight without earning a letter', () => {
  for (const hz of [15, 60, 144]) {
    const f = departure()
    for (let i = 0; i < returnDuration * hz; i++) {
      const { x, y, z, heading } = f
      advanceFlight(f, 1 / hz)
      assert.ok(f.y > clearance(f.x, f.z) + 1)
      assert.ok(Math.hypot(f.x - x, f.y - y, f.z - z) < 8 / hz)
      assert.ok(Math.abs(f.heading - heading) < 2 / hz)
    }
    assert.equal(f.mode, 'manual')
    assert.equal(f.returnMix, 0)
    assert.equal(f.homecoming, 0)
    assert.equal(f.visited, 0)
    assert.ok(f.speed > 5)
    advanceFlight(f, 4)
    assert.equal(f.visited, 1)
  }
})

for (const aspect of [16 / 9, 3 / 4, 390 / 844, 360 / 900]) {
  test('the plane stays on screen and the hull is framed until mooring, aspect ' + aspect, () => {
    const f = departure(),
      glider = createGlider(),
      port = harbour(() => 5)
    port.group.position.set(harbourOrigin.x, 0, harbourOrigin.z)
    const boat = port.group.getObjectByName('归港的小渔船')
    const camera = new PerspectiveCamera(55, aspect, 0.1, 500)
    const eye = new Vector3(),
      aim = new Vector3(),
      p = new Vector3()
    const narrow = Math.min(1, Math.max(0, (1 - aspect) * 1.85))
    function check(mesh, limit) {
      const attr = mesh.geometry.attributes.position
      for (let k = 0; k < attr.count; k++) {
        p.fromBufferAttribute(attr, k).applyMatrix4(mesh.matrixWorld).project(camera)
        if (Math.max(Math.abs(p.x), Math.abs(p.y)) > limit || !(p.z > 0 && p.z < 1))
          assert.fail(JSON.stringify({ t: f.returnTime, p, limit, name: mesh.name }))
      }
    }
    let h = f.heading
    for (let i = 0; i <= 16 * 15; i++) {
      const t = i / 15
      if (i) advanceFlight(f, 1 / 15)
      h += (f.heading - h) * (1 - Math.exp(-6.4 / 15))
      const dx = Math.sin(h),
        dz = -Math.cos(h),
        dist = follow.distance + narrow * 3.1
      eye.set(f.x - dx * dist, f.y + follow.height + narrow * 0.72 - f.pitch * 2, f.z - dz * dist)
      eye.y = Math.max(eye.y, clearance(eye.x, eye.z) + 1.4)
      aim.set(f.x + dx * 3, f.y + 0.51 + f.pitch * 1.34, f.z + dz * 3)
      camera.fov = returnFrame(f, aspect, eye, aim, follow.fov + narrow * 7)
      camera.position.copy(eye)
      camera.lookAt(aim)
      camera.rotateZ(f.bank * 0.085)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      glider.update(f, t)
      check(glider.plane, 0.94)
      if (i % 3 === 0 && t <= 12) {
        port.update(t, returnHour(t), 0)
        port.group.updateMatrixWorld()
        check(boat, 0.96)
      }
    }
  })
}
