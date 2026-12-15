import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Raycaster, Vector3 } from 'three'
import { bench, nearBench, requestPass } from '../src/world/bench.ts'
import {
  advanceFlight,
  clearance,
  createFlight,
  enterFlight,
  launchNear,
  navigate,
  route,
  toggleGuide,
} from '../src/world/flight.ts'
import { benchFrame } from '../src/world/views.ts'
import { createGlider } from '../src/world/glider.ts'
import { createIslands } from '../src/world/islands.ts'

test('bench pass starts at the steps and gives manual flight back over the water', () => {
  for (const hz of [15, 60, 144]) {
    const f = createFlight()
    launchNear(f, 'cat')
    assert.ok(f.x < bench.x && f.y < 7)
    for (let i = 0; i < 10 * hz; i++) {
      const last = { ...f }
      advanceFlight(f, 1 / hz)
      assert.ok(f.y >= clearance(f.x, f.z))
      assert.ok(Math.hypot(f.x - last.x, f.z - last.z, f.y - last.y) < 6 / hz)
      if (i === 4 * hz) assert.ok(Math.abs(f.x - bench.x) < 0.6 && f.benchMix === 1)
    }
    advanceFlight(f, 0.1)
    assert.equal(f.benchRun, '')
    assert.equal(f.mode, 'manual')
    assert.ok(f.x > bench.x + 10 && f.y > 7 && f.benchMix === 0)
  }
})
test('the detour is optional, reachable and preserves the route and letter', () => {
  for (const origin of ['post', 'town', 'quay']) {
    const f = createFlight()
    if (origin === 'post') enterFlight(f)
    else launchNear(f, origin)
    assert.ok(nearBench(f))
    f.visited = 2
    const before = { ...f }
    requestPass(f)
    assert.equal(f.benchRun, 'approach')
    assert.equal(f.x, before.x)
    let seen = 0
    for (let i = 0; i < 1000 && f.benchRun; i++) {
      const last = { ...f }
      advanceFlight(f, 1 / 30)
      if (f.benchMix === 1 && Math.hypot(f.x - bench.x, f.z - bench.z) < 4) seen++
      assert.ok(f.y >= clearance(f.x, f.z) - 1e-6)
      assert.ok(Math.hypot(f.x - last.x, f.z - last.z, f.y - last.y) < 0.65)
    }
    assert.ok(seen > 135)
    assert.equal(f.benchRun, '')
    assert.equal(f.visited, 2)
    assert.equal(f.homecoming, 0)
  }
  const far = createFlight()
  launchNear(far, 'ocean')
  const saved = { ...far }
  requestPass(far)
  assert.deepEqual(far, saved)
})
test('slow extends the pass, steering, G or a new course cancel it', () => {
  const f = createFlight()
  launchNear(f, 'cat')
  advanceFlight(f, 7, 0, 0, true)
  assert.ok(f.benchMix === 1 && Math.abs(f.x - bench.x) < 0.3)
  const paused = { ...f }
  advanceFlight(f, 0)
  assert.deepEqual(f, paused)
  advanceFlight(f, 0.05, 1)
  assert.equal(f.mode, 'manual')
  assert.equal(f.benchRun, '')
  assert.ok(f.turn > 0 && f.benchMix > 0)
  advanceFlight(f, 1)
  assert.equal(f.benchMix, 0)
  toggleGuide(paused)
  assert.equal(paused.mode, 'manual')
  requestPass(paused)
  navigate(paused, 'sky')
  assert.equal(paused.benchRun, '')
  assert.equal(paused.course, 'sky')
})
test('low flight keeps the cat and the glider in frame together, with an unobstructed view', () => {
  const { town } = createIslands()
  town.updateMatrixWorld()
  const cat = town.getObjectByName('橘子树下的猫')
  const head = cat.children[1].getWorldPosition(new Vector3())
  const ray = new Raycaster()
  const glider = createGlider()
  const eye = new Vector3(),
    target = new Vector3()
  for (const aspect of [16 / 9, 390 / 844, 0.75]) {
    const f = createFlight()
    launchNear(f, 'cat')
    const camera = new PerspectiveCamera(57, aspect, 0.1, 500)
    let both = 0
    for (let i = 0; i <= 24; i++) {
      if (i) advanceFlight(f, 0.25)
      glider.update(f, i * 0.25)
      eye.set(f.x - 8, f.y + 2, f.z)
      target.set(f.x + 3, f.y, f.z)
      camera.fov = benchFrame(f, aspect, eye, target, 57)
      camera.position.copy(eye)
      camera.lookAt(target)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      const wing = glider.plane.geometry.getAttribute('position')
      for (let k = 0; k < wing.count; k++) {
        const v = new Vector3()
          .fromBufferAttribute(wing, k)
          .applyMatrix4(glider.plane.matrixWorld)
          .project(camera)
        assert.ok(Math.abs(v.x) < 1 && Math.abs(v.y) < 1, 'wing ' + [aspect, i, v.x, v.y])
      }
      const face = head.clone().project(camera)
      if (Math.abs(face.x) < 0.87 && Math.abs(face.y) < 0.73) {
        ray.set(eye, head.clone().sub(eye).normalize())
        assert.equal(ray.intersectObject(town, true)[0]?.object.parent, cat, 'cat view ' + [aspect, i])
        const plane = glider.plane.position.clone().project(camera)
        assert.ok(plane.y < face.y - 0.17)
        both++
      }
    }
    assert.ok(both >= 16, 'at least four seconds at ' + aspect + ' got ' + both)
  }
})
test('the corridor preserves the lighthouse and the neighbouring roof', () => {
  assert.ok(clearance(route[2].x, route[2].z) >= 33)
  assert.ok(clearance(bench.x, bench.z + 3) < 6)
  assert.ok(clearance(route[2].x + 11.27, route[2].z + 21.55) > 10)
  assert.ok(clearance(route[2].x + 18, route[2].z + 13.2) > 12)
})
