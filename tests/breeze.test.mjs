import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import {
  columns,
  centerX,
  centerZ,
  spanX,
  spanZ,
  windStart,
  liftAt,
  east,
  south,
} from '../src/world/breeze.ts'
import { createFlight, launchNear, advanceFlight, navigate } from '../src/world/flight.ts'
import { createJournal } from '../src/world/journal.ts'
import { writeLetter } from '../src/world/letters.ts'
import { thermal } from '../src/world/wind.ts'
import { createGlider } from '../src/world/glider.ts'

function start() {
  const f = createFlight()
  launchNear(f, 'wind')
  return f
}

test('sea columns share their positions with the air strokes even far offshore', () => {
  for (const [i, col] of columns.entries()) {
    const strokes = thermal(i)
    const x = col.x + 5 * spanX,
      z = col.z - 8 * spanZ
    assert.equal(centerX(i, x - 10), x)
    assert.equal(centerZ(i, z + 10), z)
    assert.ok(liftAt(x, 20, z, 5) > 0.85)
    assert.ok(liftAt(x, 120, z, 5) < liftAt(x, 20, z, 5))
    assert.equal(liftAt(x, 142, z, 5), 0)
    assert.equal(liftAt(x + col.radius, 20, z, 5), 0)
    strokes.update(5, new Vector3(x, 10, z), 0)
    assert.deepEqual(strokes.mesh.position.toArray(), [x, 0, z])
    assert.ok(strokes.mesh.geometry.attributes.position.array.every(Number.isFinite))
    strokes.update(6, new Vector3(x, 10, z + 200), 0)
    assert.equal(strokes.mesh.visible, false)
  }
})

test('hands-off passage lifts the plane consistently without turning it', () => {
  for (const fps of [15, 30, 60, 144]) {
    const f = start()
    for (let i = 0; i < 12 * fps; i++) advanceFlight(f, 1 / fps)
    assert.ok(f.y > 32 && f.y < 36)
    assert.ok(Math.abs(f.heading - windStart.heading) < 1e-6)
    assert.equal(f.soared, true)
    assert.equal(f.rising, false)
  }
})

test('circling gains altitude and the first ascent stays in the journal', () => {
  const f = start(),
    store = new Map()
  const journal = createJournal({
    getItem: (key) => store.get(key),
    setItem: (key, v) => store.set(key, v),
  })
  advanceFlight(f, 8)
  journal.collect(f, () => undefined)
  assert.ok(f.rising && !journal.records.has('soaring'))
  advanceFlight(f, 15, 1)
  assert.ok(f.y > 55)
  journal.collect(f, () => 'first')
  journal.collect(f, () => 'later')
  assert.equal(journal.records.get('soaring').photo, 'first')
  assert.match(writeLetter(f).paragraphs[2], /拍几下翅膀/)
})

test('diving exits an updraft immediately and a short lift earns no entry', () => {
  const f = start()
  advanceFlight(f, 7)
  assert.ok(f.rising)
  const height = f.y
  advanceFlight(f, 2, 0, -1)
  assert.ok(f.y < height - 6)
  assert.ok(!f.rising && !f.soared)
  assert.equal(f.gained, 0)
})

test('headwind trades speed for lift and navigation can take over', () => {
  const into = Object.assign(start(), {
    x: columns[0].x,
    z: columns[0].z,
    y: 20,
    heading: Math.atan2(-east, south),
  })
  const along = { ...into, heading: into.heading + Math.PI }
  for (const f of [into, along]) advanceFlight(f, 1.2)
  assert.ok(into.speed < along.speed && into.y > along.y)
  navigate(into, 'bay')
  advanceFlight(into, 0.2)
  assert.ok(!into.rising && into.mode === 'guide')
})

test('a dive carries speed through release and pulling up spends it sooner', () => {
  const f = Object.assign(start(), { x: 900, y: 110, z: -300, heading: 0 })
  advanceFlight(f, 2, 0, -1)
  assert.ok(f.y < 95 && f.momentum > 4 && f.momentum <= 6.4)
  const climb = { ...f },
    speed = f.momentum
  advanceFlight(f, 1)
  advanceFlight(climb, 1, 0, 1)
  assert.ok(f.momentum < speed && f.momentum > 2)
  assert.ok(f.speed > climb.speed && f.momentum > climb.momentum)
  advanceFlight(f, 12)
  assert.ok(f.momentum < 0.05)
})

test('ten simulated minutes of open flight never force a return', () => {
  const f = start()
  advanceFlight(f, 600)
  assert.ok(f.z < -9000 && Number.isFinite(f.y))
  assert.ok(Math.abs(f.heading - windStart.heading) < 1e-6)
})

test('wingtip trail length depends on time rather than render frequency', () => {
  const lengths = [15, 60, 144].map((fps) => {
    const glider = createGlider(),
      f = start()
    Object.assign(f, { x: 0, y: 20, heading: 0 })
    for (let i = 0; i <= fps; i++) {
      const t = i / fps
      f.z = -10 * t
      f.clock = 8 + t
      glider.update(f, t)
    }
    const p = glider.group.children[1].geometry.attributes.position
    return p.getZ(p.count - 1) - p.getZ(0)
  })
  assert.ok(Math.min(...lengths) > 6 && Math.max(...lengths) - Math.min(...lengths) < 0.25)
})
