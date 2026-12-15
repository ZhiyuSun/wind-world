import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, PerspectiveCamera, MathUtils } from 'three'
import {
  advanceFlight,
  createFlight,
  enterFlight,
  launchNear,
  clearance,
} from '../src/world/flight.ts'
import { pierBell, passPier, seePier, pierDetails } from '../src/world/pier.ts'
import { parts } from '../src/world/geometry.ts'
import { follow, pierFrame, returnFrame } from '../src/world/views.ts'
import { passage, hullX, hullZ, startReturn } from '../src/world/homeward.ts'
import { createJournal, reached } from '../src/world/journal.ts'
import { writeLetter } from '../src/world/letters.ts'

test('the bell answers a low approach just once until the plane leaves the pier', () => {
  const f = createFlight()
  Object.assign(f, pierBell, { z: pierBell.z + 12, speed: 8, heading: 0 })
  passPier(f, 0.01)
  assert.equal(f.bellAge, -1)
  enterFlight(f)
  Object.assign(f, pierBell, { z: pierBell.z + 12, speed: 8, heading: Math.PI })
  passPier(f, 0.01)
  assert.equal(f.bellAge, -1)
  f.heading = 0
  f.y += 30
  passPier(f, 0.01)
  assert.equal(f.bellAge, -1)
  f.y = pierBell.y
  passPier(f, 0.01)
  assert.equal(f.bellAge, 0)
  passPier(f, 0.4)
  assert.equal(f.bellAge, 0.4)
  assert.equal(reached(f, 'pier'), false)
  f.z += 30
  passPier(f, 0.2)
  f.z -= 30
  passPier(f, 0.2)
  assert.equal(f.bellAge, 0)
})

test('the pennants move with the wind, stay attached and freeze with the bell', () => {
  const pier = pierDetails(parts())
  const bell = pier.group.getObjectByName('栈桥的铜钟')
  const positions = pier.group.getObjectByName('栈桥的彩旗').geometry.attributes.position.array
  pier.update(0, -1)
  const start = positions.slice()
  pier.update(1, 0.18)
  const moving = positions.slice()
  assert.ok(moving.every(Number.isFinite))
  assert.notDeepEqual(moving, start)
  for (let i = 0; i < start.length; i += 90)
    for (let j = i; j < i + 6; j++) assert.ok(Math.abs(start[j] - moving[j]) < 0.00001)
  const tilt = bell.rotation.z
  pier.update(1, 0.18)
  assert.deepEqual(positions, moving)
  assert.equal(bell.rotation.z, tilt)
  pier.update(1, -1)
  assert.ok(Math.abs(bell.rotation.z - tilt) > 0.25)
})

for (const aspect of [16 / 9, 390 / 844, 768 / 1024]) {
  test(
    'post office departure keeps glider, flags and boat above controls at aspect ' + aspect,
    () => {
      const f = createFlight()
      enterFlight(f)
      let h = 0
      for (let i = 0; i < 240; i++) {
        advanceFlight(f, 1 / 60)
        h += (f.heading - h) * (1 - Math.exp(-6.4 / 60))
      }
      const narrow = MathUtils.clamp((1 - aspect) * 1.85, 0, 1)
      const dx = Math.sin(h),
        dz = -Math.cos(h),
        dist = follow.distance + 3.1 * narrow
      const eye = new Vector3(
        f.x - dx * dist,
        f.y + follow.height + narrow * 0.72 - f.pitch * 2,
        f.z - dz * dist,
      )
      eye.y = Math.max(eye.y, clearance(eye.x, eye.z) + 1.4)
      const aim = new Vector3(f.x + dx * 3, f.y + 0.51 + f.pitch * 1.34, f.z + dz * 3)
      const before = structuredClone(f)
      const fov = pierFrame(
        f,
        h,
        aspect,
        eye,
        aim,
        follow.fov + narrow * 7 + Math.min(16, Math.max(0, f.speed - 7) * 1.29),
      )
      assert.deepEqual(f, before)
      const camera = new PerspectiveCamera(fov, aspect, 0.1, 500)
      camera.position.copy(eye)
      camera.lookAt(aim)
      camera.rotateZ(f.bank * 0.085)
      camera.updateMatrixWorld()
      assert.ok(seePier(f, camera))
      const d = passage(17 + 40 / 60)
      for (const p of [new Vector3(f.x, f.y, f.z), new Vector3(hullX(d), 1, hullZ(d))]) {
        p.project(camera)
        assert.ok(Math.abs(p.x) < 0.75 && Math.abs(p.y) < 0.5 && p.z < 1 && p.z > 0)
      }
      camera.rotateY(Math.PI)
      camera.updateMatrixWorld()
      assert.equal(seePier(f, camera), false)
    },
  )
  test('the homeward camera can also witness the bell at aspect ' + aspect, () => {
    const f = createFlight()
    launchNear(f, 'quay')
    startReturn(f)
    const cam = new PerspectiveCamera(55, aspect, 0.1, 500)
    const aim = new Vector3()
    for (let i = 0; i < 16 * 30; i++) {
      advanceFlight(f, 1 / 30)
      if (f.returnMix !== 1) continue
      cam.fov = returnFrame(f, aspect, cam.position, aim, 55)
      cam.lookAt(aim)
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
      if (seePier(f, cam)) return
    }
    assert.fail('no sight of the ringing bell')
  })
}
test('the first pier photograph and note survive a new flight and reload', () => {
  const f = createFlight()
  const data = new Map()
  const storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) }
  const book = createJournal(storage)
  launchNear(f, 'quay')
  assert.equal(reached(f, 'pier'), false)
  f.sawPier = true
  const photo = 'data:image/jpeg;base64,cGllcg=='
  book.collect(f, () => photo)
  const row = { ...book.records.get('pier'), note: '我先听见了钟声。' }
  book.save(row)
  const reopened = createJournal(storage)
  reopened.collect(f, () => assert.fail('duplicate photo'))
  assert.equal(row.photo, photo)
  assert.deepEqual(reopened.records.get('pier'), row)
  assert.match(writeLetter(f).paragraphs[2], /彩旗/)
})
