import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, PerspectiveCamera } from 'three'
import { advanceFlight, createFlight, launchNear, enterFlight } from '../src/world/flight.ts'
import { unsent, meetsBoat, seesSeat, travelTime } from '../src/world/unsent.ts'
import { keepsakes } from '../src/world/keepsakes.ts'
import { createIslands } from '../src/world/islands.ts'
import { createGlider } from '../src/world/glider.ts'
import { returnHour, startReturn } from '../src/world/homeward.ts'
import { catFrame, benchFrame, returnFrame, pierFrame } from '../src/world/views.ts'
import { reached } from '../src/world/journal.ts'

test('choosing to carry, reloading and delivering do not overwrite the old personal letter', () => {
  const key = 'wind-world.bay.letter.v2'
  const data = new Map([[key, 'old reply']])
  const port = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) }
  const a = unsent(port),
    b = unsent(port)
  assert.equal(a.deliver(), false)
  assert.equal(data.size, 1)
  assert.equal(a.take(), true)
  const current = unsent(port)
  assert.equal(current.place, 'wing')
  assert.equal(current.deliver(), true)
  assert.equal(current.deliver(), false)
  assert.equal(b.take(), false)
  assert.equal(b.place, 'boat')
  assert.equal(unsent(port).place, 'boat')
  assert.equal(data.get(key), 'old reply')
  assert.equal(data.size, 2)
})
test('a corrupt entry or unavailable storage leaves the story playable', () => {
  const bad = () => {
    throw Error('storage blocked')
  }
  for (const getItem of [bad, () => '{']) {
    const mail = unsent({ getItem, setItem: bad })
    assert.equal(mail.place, 'bench')
    assert.ok(mail.take())
    assert.ok(mail.temporary)
    assert.ok(mail.deliver())
    assert.equal(mail.place, 'boat')
  }
})

const islands = createIslands(),
  town = islands.town,
  glider = createGlider()
const props = keepsakes(town, glider.plane)
const paper = town.getObjectByName('小满的信'),
  cups = town.getObjectByName('两只搪瓷杯')
const cargo = glider.plane.getObjectByName('右翼上的信')
const loose = town.getObjectByName('送往船窗的信')
function frame(cam, aim, fov) {
  cam.fov = fov
  cam.lookAt(aim)
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
}
for (const aspect of [16 / 9, 390 / 844, 0.75]) {
  test(
    'the bench has a usable hit area and an optional discovery on a low flight ' + aspect,
    () => {
      const cam = new PerspectiveCamera(55, aspect, 0.1, 500),
        aim = new Vector3()
      const f = createFlight()
      props.update('bench', 2, -1)
      assert.ok(paper.visible && !cups.visible && !cargo.visible && !loose.visible)
      frame(cam, aim, catFrame(2, aspect, cam.position, aim))
      const pos = paper.getWorldPosition(new Vector3()).project(cam)
      assert.ok(Math.abs(pos.x) < 0.9 && Math.abs(pos.y) < 0.6)
      assert.ok(props.hit(cam, (1 + pos.x) * aspect * 400, (1 - pos.y) * 400, aspect * 800, 800))
      assert.ok(!props.hit(cam, 3, 4, aspect * 800, 800))
      assert.equal(seesSeat(f, cam), false)
      launchNear(f, 'cat')
      advanceFlight(f, 3.1)
      frame(cam, aim, benchFrame(f, aspect, cam.position, aim, 57))
      assert.ok(seesSeat(f, cam))
    },
  )
  test('only a nearby visible fishing boat receives the letter ' + aspect, () => {
    const f = createFlight()
    const cam = new PerspectiveCamera(55, aspect, 0.1, 500),
      aim = new Vector3()
    enterFlight(f)
    let h = 0
    for (let i = 0; i < 258; i++) {
      advanceFlight(f, 1 / 60)
      h += (f.heading - h) * (1 - Math.exp(-6.4 / 60))
    }
    const k = Math.min(1, Math.max(0, (1 - aspect) * 1.85))
    const dx = Math.sin(h),
      dz = -Math.cos(h),
      r = 8.2 + 3.1 * k
    cam.position.set(f.x - dx * r, f.y + 2.32 + k * 0.72 - f.pitch * 2, f.z - dz * r)
    aim.set(f.x + dx * 3, f.y + 0.51 + f.pitch * 1.34, f.z + dz * 3)
    frame(cam, aim, pierFrame(f, h, aspect, cam.position, aim, 60 + 7 * k))
    const sunset = 17 + 40 / 60
    assert.ok(meetsBoat(f, sunset, cam))
    assert.ok(!meetsBoat(f, 12, cam))
    assert.ok(!meetsBoat({ ...f, mode: 'ready' }, sunset, cam))
    assert.ok(!meetsBoat({ ...f, y: 55 }, sunset, cam))
    assert.ok(!meetsBoat({ ...f, speed: 0 }, sunset, cam))
    cam.rotateY(Math.PI)
    cam.updateMatrixWorld()
    assert.ok(!meetsBoat(f, sunset, cam))
  })
  test(
    'the letter leaves the moving wing and reaches the cabin on an assisted return ' + aspect,
    () => {
      const f = createFlight(),
        cam = new PerspectiveCamera(55, aspect, 0.1, 500),
        aim = new Vector3()
      launchNear(f, 'quay')
      startReturn(f)
      props.update('wing', 0, -1)
      assert.ok(cargo.visible && !paper.visible && !cups.visible)
      for (let i = 0; i < 360; i++) {
        advanceFlight(f, 1 / 30)
        const hour = returnHour(f.returnTime)
        islands.update(f.clock, false, 0.5, hour)
        glider.update(f, f.clock)
        frame(cam, aim, returnFrame(f, aspect, cam.position, aim, 55))
        if (meetsBoat(f, hour, cam)) break
      }
      assert.ok(f.returnTime > 6 && f.returnTime < 9)
      assert.equal(reached(f, 'tea'), false)
      props.release()
      props.update('wing', 0, 0)
      assert.ok(!cargo.visible && loose.visible)
      const world = (obj) => obj.getWorldPosition(new Vector3())
      assert.ok(world(loose).distanceTo(world(cargo)) < 0.0001)
      advanceFlight(f, travelTime * 0.999)
      islands.update(f.clock, false, 0.5, returnHour(f.returnTime))
      props.update('wing', f.clock, travelTime * 0.999)
      const window = town.getObjectByName('归港的小渔船').localToWorld(new Vector3(-0.54, 2.21, 0))
      assert.ok(world(loose).distanceTo(window) < 0.03)
      props.update('boat', f.clock, travelTime)
      assert.ok(!loose.visible && !paper.visible && !cargo.visible && cups.visible)
      f.deliveredMail = true
      assert.ok(reached(f, 'tea'))
      assert.ok(!reached(createFlight(), 'tea'))
    },
  )
}
