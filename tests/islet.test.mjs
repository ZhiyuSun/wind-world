import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { islet, kiteX, kiteY, kiteZ } from '../src/world/chimes.ts'
import {
  createFlight,
  advanceFlight,
  enterFlight,
  launchNear,
  navigate,
  clearance,
} from '../src/world/flight.ts'
import { createWindIslet } from '../src/world/windIslet.ts'
import { isletFrame, kiteFrame } from '../src/world/views.ts'
import { reached, createJournal } from '../src/world/journal.ts'
import { writeLetter } from '../src/world/letters.ts'

test('both natural lines lead past a visible kite before the islet, without a forced turn', () => {
  for (const hz of [15, 60, 144])
    for (const fromBay of [true, false]) {
      const f = createFlight()
      if (fromBay) enterFlight(f)
      else launchNear(f, 'ocean')
      let cue = 0
      for (let i = 1; i < 85 * hz && !f.island; i++) {
        advanceFlight(f, 1 / hz)
        if (f.kiteSeen && !cue) cue = i / hz
      }
      assert.ok(f.sawLeap && f.island && cue)
      assert.ok(reached(f, 'islet') && !reached(f, 'chime'))
      assert.equal(f.mode, 'manual')
      const heading = f.heading
      advanceFlight(f, 20)
      assert.equal(f.heading, heading)
      assert.ok(f.z < islet.z && !f.nearIsland && f.ringing < 0)
      assert.match(writeLetter(f).paragraphs[2], /木桩/)
    }
})
test('viewing the scene and crossing at cloud height leave no island memories', () => {
  const f = createFlight()
  Object.assign(f, { x: islet.x, z: islet.z, y: 24 })
  advanceFlight(f, 5)
  assert.ok(!reached(f, 'islet') && !reached(f, 'chime'))
  launchNear(f, 'islet')
  f.y = 128
  advanceFlight(f, 12)
  assert.ok(!f.island && !f.kiteSeen && f.ringing < 0)
})
test('a deliberate climb catches the kite, saves separate photos and keeps the first note', () => {
  for (const hz of [15, 60, 144]) {
    const db = new Map()
    const storage = { getItem: (k) => db.get(k), setItem: (k, v) => db.set(k, v) }
    const journal = createJournal(storage)
    const f = createFlight()
    launchNear(f, 'islet')
    let captures = 0
    for (let i = 0; i < 16 * hz; i++) {
      advanceFlight(f, 1 / hz, 0, i >= 5 * hz && i < 9 * hz ? 1 : 0)
      journal.collect(f, () => 'data:image/jpeg;base64,' + ++captures)
    }
    assert.ok(f.ringing > 2 && f.island)
    assert.match(writeLetter(f).paragraphs[2], /铃声/)
    assert.equal(captures, 2)
    journal.save({ ...journal.records.get('islet'), note: '听见了。' })
    const book = createJournal(storage)
    assert.equal(book.records.get('islet').note, '听见了。')
    assert.notEqual(book.records.get('islet').photo, book.records.get('chime').photo)
    assert.equal(
      book.collect(f, () => 'another'),
      false,
    )
    navigate(f, 'bay')
    advanceFlight(f, 95)
    assert.equal(f.homecoming, 1)
    assert.match(writeLetter(f).paragraphs[2], /铃声/)
  }
})
test('journal guidance approaches from arbitrary headings and hands back control', () => {
  for (let i = 0; i < 16; i++) {
    const f = createFlight()
    enterFlight(f, true)
    Object.assign(f, {
      x: islet.x + Math.sin(i) * 165,
      z: islet.z + Math.cos(i) * 165,
      y: i * 11 + 4,
      heading: i * 0.4,
      visited: 1,
    })
    navigate(f, 'islet')
    for (let j = 0; j < 600 && !f.island; j++) advanceFlight(f, 0.1)
    assert.ok(f.island, 'approach ' + i)
    assert.equal(f.mode, 'manual')
    assert.equal(f.course, 'bay')
    assert.equal(f.visited, 1)
  }
})
const model = createWindIslet()
test('every static vertex clears the plane and the tether follows the gust', () => {
  const p = model.land.geometry.attributes.position
  for (let i = 0; i < p.count; i++)
    assert.ok(clearance(islet.x + p.getX(i), islet.z + p.getZ(i)) > p.getY(i) + 0.8)
  const eye = new Vector3(islet.x, 15, islet.z + 50)
  for (let i = 0; i < 60; i++) {
    model.update(i * 0.1, eye, 0, i * 0.1, 4, 2)
    const tip = new Vector3(0, 0, 1)
      .multiply(model.string.scale)
      .applyEuler(model.string.rotation)
      .add(model.string.position)
    assert.ok(tip.distanceTo(model.kite.position) < 1e-6)
    assert.equal(model.windows.visible, false)
  }
  model.update(3, eye, 1, 1)
  assert.ok(model.windows.visible && model.sparks.some((s) => s.visible))
  model.update(4, new Vector3(), 1, 2)
  assert.equal(model.group.visible, false)
})
test('kite and pier fit the island view, and the chase shot holds both wings at the stamp', () => {
  for (const aspect of [390 / 844, 768 / 1024, 16 / 9]) {
    const camera = new PerspectiveCamera(45, aspect, 0.1, 500),
      focus = new Vector3()
    const frame = (point) => {
      camera.updateProjectionMatrix()
      camera.lookAt(focus)
      camera.updateMatrixWorld()
      const p = point.project(camera)
      assert.ok(
        Math.abs(p.x) < 0.99 && Math.abs(p.y) < 0.99 && Math.abs(p.z) < 1,
        aspect + ' ' + p.toArray(),
      )
      return p
    }
    for (let t = 0; t < 60; t += 0.5) {
      camera.fov = isletFrame(t, aspect, camera.position, focus)
      frame(new Vector3(islet.x + kiteX(t), kiteY(t) + 2.8, islet.z + kiteZ))
      frame(new Vector3(islet.x + 2, 0.8, islet.z + 23.5))
    }
    const f = createFlight()
    launchNear(f, 'islet')
    advanceFlight(f, 5)
    advanceFlight(f, 4, 0, 1)
    while (!reached(f, 'chime') && f.clock < 24) advanceFlight(f, 0.01)
    model.update(f.clock, camera.position, 0, f.ringing, f.driftX, f.driftZ)
    camera.position.set(f.x, f.y + 2.32, f.z + 8.2)
    focus.set(f.x, f.y + 0.51, f.z - 3)
    camera.fov = 57
    kiteFrame(f, aspect, f.heading, camera.position, focus)
    const paper = frame(new Vector3(f.x, f.y, f.z))
    const diamond = frame(model.kite.position.clone().add(model.group.position))
    assert.ok(Math.abs(diamond.x - paper.x) * aspect > 0.19)
  }
})
