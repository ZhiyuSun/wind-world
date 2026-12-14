import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createFlight,
  enterFlight,
  launchNear,
  navigate,
  advanceFlight,
  route,
  excursions,
} from '../src/world/flight.ts'
import { archPoint, inbound, depth, lateral } from '../src/world/arch.ts'
import { createJournal, parsePage, reached } from '../src/world/journal.ts'
import { createPod } from '../src/world/whales.ts'

test('both entrances fit through the opening, and wind only starts beyond the exit', () => {
  for (const direction of [-1, 1]) {
    const f = createFlight()
    enterFlight(f, true)
    Object.assign(f, archPoint(direction * 55, 2.6), {
      y: 9,
      heading: inbound + (direction < 0 ? Math.PI : 0),
    })
    for (let i = 0; i < 20 * 60 && !f.wind; i++) {
      advanceFlight(f, 1 / 60)
      if (Math.abs(depth(f)) < 5) {
        assert.ok(Math.abs(lateral(f)) < 1.2)
        assert.ok(f.y < 5.7 && f.y > 1.3)
        assert.ok(f.inside && !f.passed)
      }
    }
    assert.ok(f.passed && f.wind > 5)
    assert.ok(direction * depth(f) < -5)
    assert.equal(f.visited, 0)
    advanceFlight(f, 3.5)
    assert.ok(f.y > 10 && f.speed > 10)
    advanceFlight(f, 4)
    assert.equal(f.wind, 0)
    assert.equal(f.passage, 0)
  }
})

test('flying over the landmark records the cliff, never the passage', () => {
  const f = createFlight()
  enterFlight(f, true)
  Object.assign(f, archPoint(62), { y: 31, heading: inbound })
  advanceFlight(f, 10)
  assert.ok(f.reachedArch && !f.passed && !f.wind)
})
test('arch guide recovers from high, oblique approaches and returns control', () => {
  for (let j = 0; j < 24; j++) {
    const f = createFlight()
    enterFlight(f, true)
    Object.assign(f, archPoint(Math.sin(j * 3.9) * 125, Math.cos(j * 2.54) * 140), {
      y: 5 + ((j * 27) % 165),
      heading: j * 0.43,
    })
    navigate(f, 'arch')
    for (let i = 0; i < 650 && !f.passed; i++) advanceFlight(f, 0.1)
    assert.ok(f.passed, 'missed approach ' + j)
    assert.equal(f.mode, 'manual')
  }
})
test('the two offshore departures reach different events across frame rates', () => {
  for (const hz of [15, 30, 60, 144]) {
    const f = createFlight()
    launchNear(f, 'arch')
    for (let i = 0; i < hz * 9; i++) advanceFlight(f, 1 / hz)
    assert.ok(f.passed && !f.whales && !f.sawLeap)
    launchNear(f, 'ocean')
    for (let i = 0; i < hz * 3; i++) advanceFlight(f, 1 / hz)
    assert.ok(f.whales && !f.sawLeap && f.breach < 0)
    for (let i = 0; i < hz * 5; i++) advanceFlight(f, 1 / hz)
    assert.ok(f.sawLeap && !f.passed && !f.departed)
  }
})
test('leaving the strait early cancels the encounter, re-entry can trigger it', () => {
  const f = createFlight()
  launchNear(f, 'ocean')
  advanceFlight(f, 3.5)
  assert.ok(f.company > 0)
  f.z += 90
  advanceFlight(f, 1)
  assert.equal(f.company, 0)
  assert.equal(f.breach, -1)
  Object.assign(f, { z: excursions.ocean.z + 57, y: 12 })
  advanceFlight(f, 6)
  assert.ok(f.sawLeap)
  const pod = createPod()
  pod.update(20, 2.1)
  assert.ok(pod.adult.body.position.y > 6 && !pod.adult.spray.visible)
  pod.update(25, 7.1)
  assert.ok(pod.adult.body.position.y < 1)
})

test('only flown places are recorded, including out-of-order visits, with one original photo and note', () => {
  const db = new Map()
  const storage = { getItem: (k) => db.get(k), setItem: (k, v) => db.set(k, v) }
  const book = createJournal(storage)
  const f = createFlight()
  let shots = 0
  const capture = () => 'data:image/jpeg;base64,' + ++shots
  assert.equal(book.collect(f, capture), false)
  Object.assign(f, { mode: 'manual', x: route[1].x, z: route[1].z, y: 33 })
  advanceFlight(f, 0.02)
  assert.equal(f.visited, 0)
  assert.ok(reached(f, 'mill') && !reached(f, 'sail'))
  assert.ok(book.collect(f, capture))
  const row = book.records.get('mill')
  book.save({ ...row, note: '下回还来。' })
  assert.equal(book.collect(f, capture), false)
  const reopened = createJournal(storage)
  assert.deepEqual(reopened.records.get('mill'), { ...row, note: '下回还来。' })
  assert.equal(shots, 1)
  assert.equal(reopened.records.size, 1)
})
test('corrupt records, disabled storage and full storage keep the game playable', () => {
  for (const raw of ['null', '{}', '{', '{"id":"sky","time":"bad"}'])
    assert.equal(parsePage('sky', raw), undefined)
  const fail = () => {
    throw Error('denied')
  }
  const f = createFlight()
  launchNear(f, 'ocean')
  advanceFlight(f, 9)
  const book = createJournal({ getItem: fail, setItem: fail })
  book.collect(f, () => undefined)
  assert.deepEqual([...book.pending], ['ocean', 'leap'])
  assert.equal(book.records.size, 2)
  const db = new Map()
  const storage = {
    getItem: (k) => db.get(k),
    setItem: (k, v) => (JSON.parse(v).photo ? fail() : db.set(k, v)),
  }
  const limited = createJournal(storage)
  limited.collect(f, () => 'data:image/jpeg;base64,large')
  assert.equal(createJournal(storage).records.size, 2)
})

test('the gull page waits until both birds have joined the glider', () => {
  const f = createFlight()
  Object.assign(f, { x: 80, y: 3, z: 70, heading: 0, mode: 'manual', speed: 8 })
  advanceFlight(f, 2.1)
  assert.ok(f.metGulls && !reached(f, 'gulls'))
  advanceFlight(f, 2.5)
  assert.ok(reached(f, 'gulls'))
})
