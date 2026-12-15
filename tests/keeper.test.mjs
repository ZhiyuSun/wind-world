import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, PerspectiveCamera, Raycaster } from 'three'
import { keeperWindow, watchSequence, seesKeeper, sill, replyFlash } from '../src/world/keeper.ts'
import { keeperFrame } from '../src/world/views.ts'
import { createIslands } from '../src/world/islands.ts'
import { createFlight, enterFlight, navigate, advanceFlight } from '../src/world/flight.ts'
import { createJournal } from '../src/world/journal.ts'

test('a reply waits for two knocks in each direction, respects pause and can be interrupted', () => {
  const seq = watchSequence(),
    hits = []
  const play = (v) => hits.push(v)
  seq.start()
  assert.equal(seq.tick(0, play), false)
  assert.deepEqual(hits, [])
  seq.tick(0.4, play)
  assert.deepEqual(hits, [false, false])
  seq.stop()
  assert.equal(seq.tick(3, play), false)
  assert.equal(seq.flash, 0)
  seq.start()
  hits.length = 0
  assert.equal(seq.tick(1.22, play), false)
  assert.ok(seq.flash > 0.99)
  assert.ok(replyFlash(1.74) > 0.99)
  assert.equal(seq.tick(1, play), true)
  assert.deepEqual(hits, [false, false, true, true])
  assert.equal(seq.tick(1, play), false)
})
test('new log entry preserves the first photo, time and handwritten note', () => {
  const data = new Map()
  const port = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) }
  const book = createJournal(port)
  assert.equal(
    book.answer(() => 'data:image/jpeg;base64,first'),
    true,
  )
  const original = book.records.get('keeper')
  original.note = '明天再来'
  book.save(original)
  const next = createJournal(port)
  assert.equal(
    next.answer(() => assert.fail('second photograph')),
    false,
  )
  assert.deepEqual(next.records.get('keeper'), original)
})
test('the returning night flight can see the window, changing time in a still view does not count', () => {
  const f = createFlight(),
    camera = new PerspectiveCamera(57, 16 / 9, 0.1, 500)
  assert.equal(seesKeeper(f, camera, 1), false)
  enterFlight(f)
  let seen = 0
  for (let i = 0; i < 60 * 31; i++) {
    if (i === 360) navigate(f, 'bay')
    advanceFlight(f, 1 / 60)
    const dx = Math.sin(f.heading),
      dz = -Math.cos(f.heading)
    camera.position.set(f.x - dx * 8.2, f.y + 2.32, f.z - dz * 8.2)
    camera.lookAt(f.x + 3 * dx, f.y + 0.51, f.z + 3 * dz)
    camera.updateMatrixWorld()
    assert.equal(seesKeeper(f, camera, 0), false)
    if (seesKeeper(f, camera, 1)) seen++
  }
  assert.ok(seen > 90)
})
test('the desk is visible from sea to sill, with room around the frame in portrait', () => {
  const islands = createIslands(),
    window = keeperWindow()
  islands.town.add(window.group)
  islands.update(0, false, 1, 22)
  window.update(1, 1, true, 0)
  islands.town.updateMatrixWorld(true)
  const targets = []
  islands.town.traverseVisible((m) => {
    if (m.isMesh && !m.material.transparent) targets.push(m)
  })
  const eye = new Vector3(),
    aim = new Vector3(),
    ray = new Raycaster()
  for (const aspect of [16 / 9, 390 / 844, 768 / 1024])
    for (const age of [0, 1, 2, 3, 4, 5, 6]) {
      const camera = new PerspectiveCamera(
        keeperFrame(age, aspect, eye, aim, age),
        aspect,
        0.1,
        500,
      )
      camera.position.copy(eye)
      camera.lookAt(aim)
      camera.updateMatrixWorld()
      const clip = sill.clone().project(camera)
      assert.ok(Math.abs(clip.x) < 0.8 && Math.abs(clip.y) < 0.6 && clip.z < 1)
      ray.set(eye, sill.clone().sub(eye).normalize())
      assert.equal(ray.intersectObjects(targets, false)[0]?.object.name, '窗边的红飞机')
      if (age === 6)
        for (const x of [-0.77, 0.77]) {
          const point = window.group.localToWorld(new Vector3(x, 0, 0.045)).project(camera)
          assert.ok(Math.abs(point.x) < 0.9)
        }
    }
})

test('the wall clock follows bay time while the glider remembers the reply', () => {
  const w = keeperWindow()
  const get = (name) => w.group.getObjectByName(name)
  w.update(0, 1, false, 0, 22)
  assert.ok(get('值夜的老周').visible)
  assert.ok(!get('窗边的红飞机').visible)
  w.update(3, 0, true, 0, 7.5)
  assert.ok(!get('值夜的老周').visible)
  assert.ok(get('窗边的红飞机').visible)
  assert.ok(Math.abs(Math.cos(get('值班室分针').rotation.z) + 1) < 1e-6)
  assert.ok(Math.abs(get('值班室时针').rotation.z + 1.25 * Math.PI) < 1e-6)
})
