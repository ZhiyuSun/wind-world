import test from 'node:test'
import assert from 'node:assert/strict'
import { advanceFlight, createFlight, enterFlight, navigate } from '../src/world/flight.ts'
import { returnLetter, parseLetter } from '../src/world/letters.ts'
import { withReply } from '../src/world/wednesday.ts'
import { createGlider } from '../src/world/glider.ts'
import { PerspectiveCamera, Vector3 } from 'three'
import { vista } from '../src/world/views.ts'
import { beacon } from '../src/world/lighting.ts'
import { bookmark, welcomeFlight, bayHint, lanternGlint } from '../src/world/welcome.ts'

test('a single first-flight cue leaves steering, the white plane and free exploration alone', () => {
  const f = createFlight()
  enterFlight(f)
  assert.equal(welcomeFlight(f, true), false)
  advanceFlight(f, 5)
  assert.equal(welcomeFlight(f, true), true)
  assert.equal(welcomeFlight(f, false), false)
  advanceFlight(f, 4.1)
  assert.equal(welcomeFlight(f, true), false)
  for (let i = 0; i < 150 && f.companion.phase === 'waiting'; i++) advanceFlight(f, 0.1)
  assert.match(bayHint(f), /白纸飞机.*慢飞/)
  assert.equal(f.mode, 'manual')
  navigate(f, 'ocean')
  assert.equal(bayHint(f), undefined)
  assert.equal(f.course, 'ocean')
})

test('the letter route reveals one landmark at a time and stops at the lighthouse', () => {
  const f = createFlight()
  enterFlight(f)
  navigate(f, 'bay')
  const cues = new Map()
  for (let i = 0; i < 600 && !f.homecoming; i++) {
    cues.set(f.visited, bayHint(f))
    assert.equal(welcomeFlight(f, true), false)
    advanceFlight(f, 0.1)
  }
  assert.match(cues.get(0), /白帆/)
  assert.match(cues.get(1), /风车/)
  assert.match(cues.get(2), /灯塔/)
  assert.equal(f.homecoming, 1)
  assert.equal(bayHint(f), undefined)
})

test('a bookmark only leads to the back after a real reply and a previous page turn', () => {
  const incoming = returnLetter(createFlight())
  assert.equal(bookmark(undefined, true), undefined)
  assert.equal(bookmark(incoming, false), 'reply')
  assert.equal(bookmark(withReply(incoming, '   ', false), true), 'reply')
  const sent = withReply(incoming, '还有下个星期三。', false)
  assert.equal(bookmark(sent, false), 'front')
  const next = parseLetter(JSON.stringify(returnLetter(createFlight(), sent)))
  assert.equal(bookmark(next, true), 'back')
  assert.equal(bookmark(withReply(sent, '', false), true), 'reply')
})

test('the red wing and blue marks open together, preserving the other wing and flight pose', () => {
  const f = createFlight()
  const g = createGlider()
  const plane = g.plane.geometry.getAttribute('position')
  const ink = g.squares.geometry.getAttribute('position')
  const original = plane.array.slice(),
    marks = ink.array.slice()
  g.update(f, 1, 0, 0.85)
  assert.ok(ink.getY(0) < marks[1] - 0.1)
  let opened = false
  for (let i = 0; i < plane.count; i++) {
    if (original[i * 3] < -1.5) opened ||= plane.getY(i) < original[i * 3 + 1] - 0.4
    if (original[i * 3] >= -0.1351) assert.equal(plane.getY(i), original[i * 3 + 1])
  }
  assert.ok(opened)
  g.update(f, 3, 0, 2.61)
  assert.deepEqual(plane.array, original)
  assert.deepEqual(ink.array, marks)
  g.update(f, 4, 0, 0.7)
  enterFlight(f)
  g.update(f, 4.1, 0, 0.8)
  assert.deepEqual(plane.array, original)
  assert.deepEqual(ink.array, marks)
})

test('a daylight reflection guides the final approach without lighting the night beam', () => {
  const f = createFlight()
  enterFlight(f)
  navigate(f, 'bay')
  let peak = 0
  for (let i = 0; i < 600 && !f.homecoming; i++) {
    advanceFlight(f, 0.1)
    const glint = lanternGlint(f)
    if (f.visited !== 2) assert.equal(glint, 0)
    peak = Math.max(peak, glint)
    if (glint > 0) {
      assert.equal(lanternGlint({ ...f, heading: f.heading + Math.PI }), 0)
      assert.equal(lanternGlint({ ...f, course: 'sky' }), 0)
    }
  }
  assert.ok(peak > 0.48 && peak <= 0.75, String(peak))
  const tower = beacon()
  tower.update(5, 0, peak)
  assert.ok(tower.halo.visible && !tower.shaft.visible)
  assert.equal(tower.halo.material.uniforms.power.value, peak)
  tower.update(6, 0)
  assert.ok(!tower.halo.visible)
})

test('the opening fold stays inside the postal view in landscape and portrait', () => {
  const g = createGlider()
  const f = createFlight()
  const vertex = new Vector3()
  for (const aspect of [16 / 9, 960 / 550, 390 / 844, 320 / 680]) {
    const { eye, target, fov } = vista(aspect)
    const camera = new PerspectiveCamera(fov, aspect, 0.1, 500)
    camera.position.fromArray(eye)
    camera.lookAt(...target)
    camera.updateMatrixWorld()
    for (const age of [0, 0.4, 0.85, 1.65, 2.6]) {
      g.update(f, age, 0, age)
      const points = g.plane.geometry.getAttribute('position')
      for (let i = 0; i < points.count; i++) {
        vertex.fromBufferAttribute(points, i).applyMatrix4(g.plane.matrixWorld).project(camera)
        assert.ok(Math.abs(vertex.x) < 1 && Math.abs(vertex.y) < 1 && Math.abs(vertex.z) < 1)
      }
    }
  }
})
