import assert from 'node:assert/strict'
import test from 'node:test'
import {
  advanceFlight,
  clearance,
  createFlight,
  enterFlight,
  navigate,
  destination,
  excursions,
  introDuration,
  route,
  toggleGuide,
} from '../src/world/flight.ts'
import { PerspectiveCamera, Vector3 } from 'three'
import { vista } from '../src/world/views.ts'
import { createGlider } from '../src/world/glider.ts'
import { writeLetter, parseLetter } from '../src/world/letters.ts'
import { reefAt, spacing } from '../src/world/waters.ts'
import { createHorizon } from '../src/world/horizon.ts'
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

test('manual flight remains on course past the old edge on every bearing', () => {
  for (let i = 0; i < 16; i++) {
    const f = createFlight()
    enterFlight(f, true)
    const h = (f.heading = (i * Math.PI) / 8)
    const { x, z } = f
    advanceFlight(f, 64)
    assert.equal(f.mode, 'manual')
    assert.ok((f.x - x) * Math.sin(h) - (f.z - z) * Math.cos(h) > 600)
    assert.ok(Math.abs((f.x - x) * Math.cos(h) + (f.z - z) * Math.sin(h)) < 0.001)
    advanceFlight(f, 0.4, 1)
    assert.ok(f.turn > 0.6)
    navigate(f, 'bay')
    advanceFlight(f, 120)
    assert.equal(f.visited, route.length)
    assert.equal(f.homecoming, 1)
  }
})

test('the natural departure line finds whales without accepting navigation', () => {
  const f = createFlight()
  enterFlight(f)
  advanceFlight(f, 50)
  assert.ok(f.whales && !f.clouds)
  assert.equal(f.mode, 'manual')
  assert.ok(f.farthest > 395)
})

test('a long climb clears the deck, softens, then responds to diving', () => {
  const f = createFlight()
  enterFlight(f, true)
  advanceFlight(f, 32, 0, 1)
  assert.ok(f.y > 165 && f.y < 179 && f.clouds)
  assert.ok(f.pitch < 0.05)
  advanceFlight(f, 6, 0, -1)
  assert.ok(f.y < 139)
})

test('a detour can be taken in either order and at different frame rates', () => {
  for (const hz of [15, 30, 60, 144])
    for (const order of [
      ['sky', 'ocean'],
      ['ocean', 'sky'],
    ]) {
      const f = createFlight()
      enterFlight(f)
      advanceFlight(f, 6.3)
      for (const course of [...order, 'bay']) {
        navigate(f, course)
        assert.equal(f.mode, 'guide')
        const point = destination(f)
        if (course !== 'bay') assert.equal(point, excursions[course])
        for (let i = 0; i < hz * 70 && f.mode === 'guide'; i++) advanceFlight(f, 1 / hz)
        assert.equal(f.mode, 'manual')
        if (course !== 'bay') {
          assert.ok(Math.hypot(f.x - point.x, f.z - point.z) <= point.radius + 0.5)
          assert.equal(f.visited, 1)
          assert.equal(f.homecoming, 0)
        }
      }
      assert.ok(f.balloons && f.whales)
      assert.equal(f.skyFirst, order[0] === 'sky')
      assert.equal(f.homecoming, 1)
      assert.equal(f.visited, 3)
    }
})

test('the guide can be cancelled or resumed, including after receiving a letter', () => {
  const f = createFlight()
  enterFlight(f)
  navigate(f, 'bay')
  advanceFlight(f, 31)
  assert.equal(f.homecoming, 1)
  navigate(f, 'ocean')
  advanceFlight(f, 0.4, 0, 1)
  assert.equal(f.mode, 'manual')
  assert.equal(destination(f), excursions.ocean)
  toggleGuide(f)
  advanceFlight(f, 50)
  assert.ok(f.whales)
  assert.equal(f.mode, 'manual')
  assert.equal(destination(f), route[2])
  toggleGuide(f)
  advanceFlight(f, 52)
  assert.equal(f.homecoming, 2)
})

test('flying above the harbour or below the airship does not count as a visit', () => {
  const f = createFlight()
  Object.assign(f, route[2], { mode: 'manual', visited: 2, y: 120 })
  advanceFlight(f, 0.05)
  assert.equal(f.homecoming, 0)
  f.x = excursions.sky.x
  f.z = excursions.sky.z
  f.y = 9
  advanceFlight(f, 0.05)
  assert.equal(f.balloons, false)
  navigate(f, 'sky')
  advanceFlight(f, 40)
  assert.ok(f.balloons)
})

test('letters remember detours, carry a reply only when supplied, and accept damaged saves', () => {
  const f = createFlight()
  const plain = writeLetter(f)
  const versions = [
    {},
    { clouds: true },
    { metGulls: true },
    { whales: true },
    { balloons: true },
    { balloons: true, whales: true },
    { farthest: 750 },
  ]
  assert.equal(
    new Set(versions.map((flags) => writeLetter({ ...f, ...flags }).paragraphs[2])).size,
    versions.length,
  )
  const message = '我今天把那个下午留了下来。'
  plain.reply = message
  const restored = parseLetter(JSON.stringify(plain))
  assert.deepEqual(restored, plain)
  const next = writeLetter(f, restored.reply)
  assert.ok(next.paragraphs.join('').includes(message))
  assert.equal(next.reply, '')
  for (const value of [null, 'received', '{}', '{"paragraphs":[1]}', 'not json'])
    assert.equal(parseLetter(value), undefined)
})

test('offshore cells are deterministic, clearable and reused in all quadrants', () => {
  const coast = createHorizon()
  const count = coast.group.children.length
  for (const i of [-200, -3, 0, 3, 200]) {
    const cell = reefAt(i, 3)
    assert.ok(cell.present)
    assert.ok(clearance(cell.x, cell.z) > cell.scale * 14)
    coast.update(i + 201, new Vector3(i * spacing, 14, 3 * spacing))
    assert.equal(coast.group.children.length, count)
    assert.ok(
      coast.group.children.some((m) => m.visible && m.position.x === cell.x && m.position.z === cell.z),
    )
    assert.deepEqual(reefAt(i, 3), cell)
  }
  coast.group.traverse((obj) => {
    if (obj.isMesh) assert.ok(obj.geometry.getAttribute('position').array.every(Number.isFinite))
  })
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
