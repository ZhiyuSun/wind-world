import { seat } from '../src/world/bench.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3, Raycaster } from 'three'
import { pilotInput } from '../src/ui/pilot.ts'
import { advanceFlight, createFlight, launchNear, route, toggleGuide } from '../src/world/flight.ts'
import { curtains, sleepingCat } from '../src/world/lane.ts'
import { catFrame, catView, photoArc } from '../src/world/views.ts'
import { createIslands } from '../src/world/islands.ts'
import { photoRig } from '../src/world/photo.ts'

test('slow glide eases in and out, without changing course or retiming the world', () => {
  const normal = createFlight()
  launchNear(normal, 'town')
  const slow = { ...normal }
  advanceFlight(normal, 3)
  advanceFlight(slow, 3, 0, 0, true)
  assert.ok(slow.speed < normal.speed * 0.55 && slow.speed > 2)
  assert.equal(normal.heading, slow.heading)
  assert.equal(normal.clock, slow.clock)
  const before = slow.speed
  advanceFlight(slow, 0.016)
  assert.ok(slow.speed > before && slow.speed < before + 0.3)
  advanceFlight(slow, 3)
  assert.ok(slow.speed > before * 1.8)
  toggleGuide(slow)
  const guide = { ...slow }
  advanceFlight(guide, 1)
  advanceFlight(slow, 1, 0, 0, true)
  assert.deepEqual(guide, slow)
})
test('both Shift keys, the slow toggle and steering reset independently', () => {
  const input = pilotInput({ querySelector: () => ({}) })
  input.key('ShiftRight', true)
  input.key('ShiftLeft', true)
  input.key('ShiftRight', false)
  assert.ok(input.slow())
  input.key('ShiftLeft', false)
  assert.ok(!input.slow())
  input.toggleSlow()
  input.key('KeyA', true)
  assert.ok(input.slow() && input.turn() < 0)
  input.clear()
  assert.ok(!input.slow() && !input.turn())
})
test('photo mode keeps the incoming bank, orbits, translates and releases its keys', () => {
  const camera = new PerspectiveCamera()
  const center = new Vector3(0, 3, -1)
  camera.position.set(0, 5, 8)
  camera.lookAt(center)
  camera.rotateZ(0.084)
  const q = camera.quaternion.clone(),
    start = camera.position.clone(),
    r = start.distanceTo(center)
  const rig = photoRig(camera)
  rig.begin(center)
  rig.apply(0)
  assert.ok(camera.position.distanceTo(start) < 1e-9 && camera.quaternion.angleTo(q) < 1e-6)
  rig.toggle()
  rig.apply(1)
  assert.ok(camera.position.distanceTo(start) > 1)
  assert.ok(Math.abs(camera.position.distanceTo(center) - r) < 1e-9)
  rig.drag(-100, 30)
  assert.ok(!rig.auto)
  rig.zoom(2)
  rig.apply(0)
  assert.ok(Math.abs(camera.position.distanceTo(center) - r * 0.5) < 1e-9)
  const still = camera.position.clone()
  assert.ok(rig.key('KeyE', true))
  rig.apply(0.5)
  assert.ok(camera.position.y > still.y)
  rig.clear()
  rig.key('KeyW', true)
  rig.apply(0.5)
  assert.ok(camera.position.z < still.z)
  rig.end()
  assert.ok(!rig.active && !rig.moving && !rig.key('KeyA', true))
})
test('cat breath and curtain motion are reproducible at a frozen time', () => {
  const { cat, update } = sleepingCat()
  const [body, head, tail] = cat.children
  const pose = () => [body.scale.y, head.rotation.z, tail.rotation.y]
  update(0)
  const rest = pose()
  update(2)
  pose().forEach((n, i) => assert.notEqual(n, rest[i]))
  update(0)
  assert.deepEqual(pose(), rest)
  const cloth = curtains(4)
  const attr = cloth.mesh.geometry.getAttribute('position')
  const still = attr.array.slice()
  cloth.update(3, 0.8)
  assert.notDeepEqual(attr.array, still)
  cloth.update(7, 0)
  assert.deepEqual(attr.array, still)
})
test('the bakery rail stays clear of the sleeping cat through the photo arc', () => {
  const { town } = createIslands()
  town.updateMatrixWorld()
  const cat = town.getObjectByName('橘子树下的猫')
  assert.ok(cat)
  const center = new Vector3(),
    camera = new PerspectiveCamera(),
    ray = new Raycaster()
  const rig = photoRig(camera)
  for (const aspect of [1280 / 720, 390 / 844, 0.75]) {
    camera.aspect = aspect
    camera.fov = catFrame(0, aspect, camera.position, center)
    camera.lookAt(center)
    camera.updateProjectionMatrix()
    rig.begin(center, photoArc(catView))
    rig.toggle()
    for (let i = 0; i < 9; i++) {
      rig.apply(i ? Math.PI / 0.32 / 4 : 0)
      camera.updateMatrixWorld()
      for (const x of [-0.62, 0.23, 0.47]) {
        const point = new Vector3(
          route[2].x + seat.x + x,
          seat.y + 0.22,
          route[2].z + seat.z + 0.14,
        ).project(camera)
        assert.ok(Math.abs(point.x) < 0.94 && Math.abs(point.y) < 0.8)
      }
      const head = cat.children[1].getWorldPosition(new Vector3())
      ray.set(camera.position, head.sub(camera.position).normalize())
      const hit = ray.intersectObject(town, true)[0]
      assert.equal(hit?.object.parent, cat, 'line of sight to cat at ' + aspect + ' / ' + i)
    }
  }
})
