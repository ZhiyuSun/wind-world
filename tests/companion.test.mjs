import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, PerspectiveCamera, MathUtils } from 'three'
import { advanceFlight, createFlight, enterFlight } from '../src/world/flight.ts'
import { observePair } from '../src/world/companion.ts'
import { createJournal, reached } from '../src/world/journal.ts'
import { createGlider } from '../src/world/glider.ts'
import { companionFrame, pairInFrame, follow } from '../src/world/views.ts'
import { writeLetter } from '../src/world/letters.ts'

function start(seconds) {
  const f = createFlight()
  enterFlight(f)
  advanceFlight(f, seconds)
  return f
}

test('the encounter is spatial, opt-in to manual flight and limited to one per outing', () => {
  const f = start(8)
  f.mode = 'guide'
  advanceFlight(f, 5)
  assert.equal(f.companion.phase, 'waiting')
  Object.assign(f, { mode: 'manual', x: -4, y: 65, z: -58 })
  advanceFlight(f, 0.1)
  assert.equal(f.companion.phase, 'waiting')
  f.y = 11
  advanceFlight(f, 0.1)
  assert.equal(f.companion.phase, 'joining')
  advanceFlight(f, 1, -1)
  assert.equal(f.companion.phase, 'leaving')
  advanceFlight(f, 6)
  Object.assign(f, { x: -4, y: 11, z: -58 })
  advanceFlight(f, 0.2)
  assert.equal(f.companion.phase, 'gone')
  assert.ok(!reached(f, 'white'))
  enterFlight(f, true)
  advanceFlight(f, 14)
  assert.equal(f.companion.phase, 'beside')
})

test('a turn breaks formation without changing how the pilot flies', () => {
  const f = start(14),
    solo = start(14)
  solo.companion.phase = 'gone'
  for (const plane of [f, solo]) advanceFlight(plane, 1.2, 1, 0.2)
  assert.equal(f.companion.phase, 'leaving')
  const { companion: a, ...pilot } = f
  const { companion: b, ...reference } = solo
  assert.deepEqual(pilot, reference)
})

test('brief braking and an interrupted wave do not give the child a false memory', () => {
  const f = start(14)
  observePair(f, true, 0.5)
  advanceFlight(f, 0.25, 0, 0, true)
  advanceFlight(f, 0.2)
  advanceFlight(f, 0.25, 0, 0, true)
  assert.equal(f.companion.answerAt, -1)
  advanceFlight(f, 0.4, 0, 0, true)
  assert.ok(f.companion.answerAt > 0)
  f.mode = 'guide'
  advanceFlight(f, 3)
  observePair(f, true, 3)
  assert.equal(f.companion.sawWave, false)
  assert.match(writeLetter(f).paragraphs[2], /望远镜/)
})

test('a missed wing gesture is not credited for later time in formation', () => {
  const f = start(14)
  for (let frame = 0; frame < 240; frame++) {
    advanceFlight(f, 1 / 60, 0, 0, true)
    observePair(f, frame < 60 || frame > 85, 1 / 60)
  }
  assert.ok(f.companion.seen)
  assert.equal(f.companion.sawWave, false)
})

test('slowing brings two wing beats, extra time together and a different letter', () => {
  for (const hz of [24, 60, 120]) {
    const f = start(14)
    let min = 0,
      max = 0
    for (let i = 0; i < 6 * hz; i++) {
      advanceFlight(f, 1 / hz, 0, 0, true)
      observePair(f, true, 1 / hz)
      min = Math.min(min, f.companion.bank)
      max = Math.max(max, f.companion.bank)
    }
    assert.ok(min < -0.22 && max > 0.22)
    assert.equal(f.companion.phase, 'beside')
    assert.equal(f.companion.sawWave, true)
    f.mode = 'guide'
    advanceFlight(f, 35)
    assert.equal(f.homecoming, 1)
    assert.match(writeLetter(f).paragraphs[2], /格子外面/)
    enterFlight(f)
    assert.equal(f.companion.sawWave, false)
  }
  assert.equal(start(20).companion.phase, 'leaving')
})

test('first actual pairing survives a reload, with the original note and photo', () => {
  const map = new Map(),
    storage = { getItem: (key) => map.get(key), setItem: (key, value) => map.set(key, value) }
  const journal = createJournal(storage)
  const f = start(14)
  observePair(f, true, 0.4)
  observePair(f, false, 0.1)
  observePair(f, true, 0.2)
  journal.collect(f, () => undefined)
  assert.ok(!journal.records.has('white'))
  observePair(f, true, 0.3)
  const photo = 'data:image/jpeg;base64,Zmlyc3Q='
  journal.collect(f, () => photo)
  const row = { ...journal.records.get('white'), note: '星期三' }
  journal.save(row)
  const second = createJournal(storage)
  second.collect(f, () => undefined)
  assert.equal(row.photo, photo)
  assert.deepEqual(second.records.get('white'), row)
})

for (const aspect of [16 / 9, 390 / 844, 768 / 1024]) {
  test('both folded wings fit in the chase view at aspect ' + aspect, () => {
    const f = start(12)
    const glider = createGlider()
    const camera = new PerspectiveCamera(60, aspect, 0.1, 1000)
    const narrow = MathUtils.clamp((1 - aspect) * 1.85, 0, 1)
    for (let i = 0; i < 6 * 30; i++) {
      advanceFlight(f, 1 / 30, 0, 0, i > 75)
      if (f.companion.phase !== 'beside') continue
      const h = f.heading,
        s = Math.sin(h),
        c = Math.cos(h),
        d = follow.distance + narrow * 3.1
      const eye = new Vector3(
        f.x - s * d,
        f.y + follow.height + narrow * 0.72 - f.pitch * 2,
        f.z + c * d,
      )
      const target = new Vector3(f.x + s * 3, f.y + 0.51 + f.pitch * 1.34, f.z - c * 3)
      companionFrame(f, aspect, h, eye, target)
      camera.position.copy(eye)
      camera.fov = follow.fov + narrow * 7 + Math.max(0, f.speed - 7) * 1.29
      camera.updateProjectionMatrix()
      camera.lookAt(target)
      camera.updateMatrixWorld()
      glider.update(f, f.clock)
      assert.ok(pairInFrame(f, camera))
      const white = glider.group.getObjectByName('白色纸飞机')
      const tip = (plane, side) =>
        new Vector3(side * 1.64, 0.28, 1.29).applyMatrix4(plane.matrixWorld).project(camera).x
      assert.ok(tip(glider.plane, -1) > -0.98 && tip(white, 1) < 0.98)
      assert.ok(tip(glider.plane, 1) < tip(white, -1))
      observePair(f, true, 1 / 30)
    }
    assert.ok(reached(f, 'white'))
    camera.rotateY(Math.PI)
    camera.updateMatrixWorld()
    assert.ok(!pairInFrame(f, camera))
  })
}
