import assert from 'node:assert/strict'
import test from 'node:test'
import {
  advanceFlight,
  clearance,
  createFlight,
  enterFlight,
  introDuration,
  route,
  toggleGuide,
} from '../src/world/flight.ts'
import { PerspectiveCamera, Vector3 } from 'three'
import { vista } from '../src/world/views.ts'
import { createGlider } from '../src/world/glider.ts'
import { createIslands } from '../src/world/islands.ts'

test('the opening yields to the pilot without a position reset', () => {
  const f = createFlight()
  advanceFlight(f, 4)
  assert.deepEqual(f, createFlight())
  enterFlight(f)
  advanceFlight(f, introDuration - 0.05)
  assert.equal(f.mode, 'intro')
  const { x, y, z } = f
  advanceFlight(f, 0.1)
  assert.equal(f.mode, 'manual')
  assert.ok(Math.hypot(x - f.x, y - f.y, z - f.z) < 1)
  assert.equal(f.visited, 0)
})

test('a pilot may take over during the intro or any guided leg', () => {
  const f = createFlight()
  enterFlight(f)
  toggleGuide(f)
  assert.equal(f.mode, 'guide')
  advanceFlight(f, 0.05, -1)
  assert.equal(f.mode, 'manual')
  assert.ok(f.turn < 0)
  toggleGuide(f)
  advanceFlight(f, 1, 0, 1)
  assert.equal(f.mode, 'manual')
  assert.ok(f.pitch > 0)
})

test('guide reaches the three landmarks in order, then releases control', () => {
  for (const hz of [15, 30, 60, 144]) {
    const f = createFlight()
    enterFlight(f)
    toggleGuide(f)
    let seen = 0
    for (let i = 0; i < 55 * hz && f.visited < route.length; i++) {
      advanceFlight(f, 1 / hz)
      assert.ok(f.y >= clearance(f.x, f.z))
      if (f.visited !== seen) {
        const target = route[seen++]
        assert.ok(Math.hypot(f.x - target.x, f.z - target.z) <= target.radius + 0.8)
      }
    }
    assert.equal(seen, route.length)
    assert.equal(f.mode, 'manual')
    assert.equal(f.metGulls, false)
    toggleGuide(f)
    assert.equal(f.mode, 'manual')
    enterFlight(f, true)
    assert.equal(f.visited, 0)
    assert.equal(f.mode, 'manual')
  }
})

test('a voluntary skim brings a passing pair of gulls, independent of the letter', () => {
  const f = createFlight()
  Object.assign(f, { x: 80, y: 3, z: 70, heading: 0, mode: 'manual', speed: 8 })
  advanceFlight(f, 1.95)
  assert.equal(f.escort, 0)
  advanceFlight(f, 0.1)
  assert.ok(f.escort > 11 && f.metGulls)
  assert.equal(f.visited, 0)
  advanceFlight(f, 13, 0, 1)
  assert.equal(f.escort, 0)
})

test('a dive trades altitude for speed and cannot pass beneath water', () => {
  const f = createFlight()
  Object.assign(f, { x: 98, y: 17, z: 68, heading: 0, mode: 'manual', speed: 7 })
  const climb = { ...f }
  advanceFlight(f, 4, 0, -1)
  advanceFlight(climb, 4, 0, 1)
  assert.ok(climb.y > f.y && climb.speed < f.speed)
  assert.ok(f.y >= 1.35 && f.y < 4.5)
})

test('flying out to sea turns back gently and allows resuming the route', () => {
  for (let i = 0; i < 20; i++) {
    const f = createFlight()
    enterFlight(f, true)
    f.heading = (i * Math.PI) / 10
    let returned = false
    for (let j = 0; j < 750; j++) {
      advanceFlight(f, 0.05)
      if (f.returning) returned = true
      assert.ok(Math.hypot(f.x, f.z + 34) < 192)
    }
    assert.equal(returned, true)
    if (f.visited < route.length) toggleGuide(f)
    advanceFlight(f, 110)
    assert.equal(f.visited, route.length)
  }
})

test('launch view contains the paper plane on desktop and phone', () => {
  const glider = createGlider()
  glider.update(createFlight(), 0)
  const { plane } = glider
  for (const aspect of [16 / 9, 390 / 844, 320 / 680]) {
    const { eye, target, fov } = vista(aspect)
    const camera = new PerspectiveCamera(fov, aspect, 0.1, 500)
    camera.position.fromArray(eye)
    camera.lookAt(...target)
    camera.updateMatrixWorld()
    const attr = plane.geometry.getAttribute('position')
    for (let i = 0; i < attr.count; i++) {
      const p = new Vector3()
        .fromBufferAttribute(attr, i)
        .applyMatrix4(plane.matrixWorld)
        .project(camera)
      assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1)
    }
  }
})

test('both islands build finite, renderable geometry at their landmarks', () => {
  const islands = createIslands()
  islands.update(3, true)
  for (const [island, marker] of [
    [islands.town, route[2]],
    [islands.mill, route[1]],
  ]) {
    assert.equal(island.position.x, marker.x)
    assert.equal(island.position.z, marker.z)
    island.traverse((obj) => {
      if (!obj.isMesh) return
      const positions = obj.geometry.getAttribute('position')
      assert.ok(positions.array.every(Number.isFinite))
      assert.equal(positions.count, obj.geometry.getAttribute('color').count)
    })
  }
})
