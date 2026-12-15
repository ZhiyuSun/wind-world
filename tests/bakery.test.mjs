import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3, Raycaster } from 'three'
import { beforeOpening, shopHours } from '../src/world/bakery.ts'
import { createClock, tickClock, clockLabel } from '../src/world/daylight.ts'
import { createIslands } from '../src/world/islands.ts'
import { bakeryFrame } from '../src/world/views.ts'
import { unsent } from '../src/world/unsent.ts'
import { kitchen } from '../src/audio/kitchen.ts'

test('waiting starts twelve bay minutes before either opening and respects a frozen clock', () => {
  for (const together of [false, true]) {
    const clock = createClock('morning')
    tickClock(clock, 3)
    assert.equal(clockLabel(clock.hour), '07:00')
    clock.hour = beforeOpening(together)
    assert.equal(clockLabel(clock.hour), together ? '07:48' : '05:48')
    clock.running = true
    tickClock(clock, 2.99)
    assert.equal(shopHours(clock.hour, together).kitchen, false)
    tickClock(clock, 0.02)
    assert.equal(clockLabel(clock.hour), together ? '08:00' : '06:00')
    assert.equal(shopHours(clock.hour, together).kitchen, true)
    assert.ok(shopHours(clock.hour, together).shutter > 0)
    assert.equal(shopHours(clock.hour, together).door, 0)
  }
})

const islands = createIslands()
const at = (hour, together = true) => islands.update(0, false, 0, hour, -1, together)
const find = (name) => islands.town.getObjectByName(name)
const count = () => [1, 2, 3].filter((i) => find('面包盘' + i).visible).length

test('at seven only the delivered v0.9.0 save changes the hours and closes the shop', () => {
  for (const place of ['bench', 'wing', 'boat']) {
    const mail = unsent({
      getItem: (key) => (key === 'wind-world.unsent.xiaoman.v1' ? place : null),
      setItem: () => assert.fail('visiting must never advance the letter'),
    })
    const changed = place === 'boat'
    assert.equal(at(7, mail.place === 'boat'), !changed)
    assert.equal(find('改过的八点').visible, changed)
    assert.equal(find('六点开门').visible, !changed)
    assert.equal(find('橱窗卷帘').visible, changed)
    assert.equal(find('面包店木门').rotation.y < 0, !changed)
    assert.equal(find('条纹遮阳篷').scale.z < 1, changed)
    assert.equal(count(), changed ? 0 : 3)
    assert.equal(shopHours(7, changed).oven, changed ? 0 : 1)
  }
})

test('door, canvas and three trays follow the dial even across closing and a rewind', () => {
  at(8.05)
  assert.ok(find('橱窗卷帘').scale.y < 1)
  assert.ok(find('面包店木门').rotation.y < 0)
  assert.equal(count(), 0)
  for (const [minute, expected] of [
    [11, 1],
    [16, 2],
    [22, 3],
    [14, 2],
    [0, 0],
  ]) {
    at(8 + minute / 60)
    assert.equal(count(), expected)
  }
  at(12)
  assert.equal(find('条纹遮阳篷').scale.z, 1)
  assert.equal(at(19), false)
  assert.equal(count(), 0)
  assert.equal(find('橱窗卷帘').scale.y, 1)
  assert.deepEqual(shopHours(24 + 7, true), shopHours(7, true))
})

test('the flower box and stair rail leave both chalk times in view on wide and narrow screens', () => {
  at(7)
  islands.town.updateMatrixWorld(true)
  const board = find('改过的八点')
  const ray = new Raycaster()
  const meshes = []
  islands.town.traverseVisible((o) => {
    if (o.isMesh) meshes.push(o)
  })
  for (const aspect of [16 / 9, 768 / 1024, 390 / 844]) {
    const eye = new Vector3(),
      aim = new Vector3()
    const camera = new PerspectiveCamera(bakeryFrame(0, aspect, eye, aim), aspect, 0.1, 1000)
    camera.position.copy(eye)
    camera.lookAt(aim)
    camera.updateMatrixWorld()
    for (const x of [-0.32, 0, 0.32])
      for (const y of [-0.36, -0.05]) {
        const point = board.localToWorld(new Vector3(x, y, 0))
        const screen = point.clone().project(camera)
        assert.ok(Math.abs(screen.x) < 0.94 && Math.abs(screen.y) < 0.6 && screen.z < 1)
        ray.set(eye, point.clone().sub(eye).normalize())
        ray.far = eye.distanceTo(point) + 0.01
        assert.ok(
          ray.intersectObjects(meshes, false)[0]?.object === board,
          'obstructed at ' + [aspect, x, y],
        )
      }
  }
})

test('kitchen pauses, plays two soft knocks and two clinks, and resets outside earshot', () => {
  const hits = []
  const param = {
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  }
  const node = (kind) => () => ({
    frequency: param,
    gain: param,
    connect: (target) => target,
    start: () => hits.push(kind),
    stop() {},
  })
  const sound = kitchen(
    {
      currentTime: 0,
      createOscillator: node('tone'),
      createBufferSource: node('noise'),
      createGain: node(),
      createBiquadFilter: node(),
    },
    {},
    {},
  )
  sound(1, 0)
  sound(0, 1)
  assert.equal(hits.length, 0)
  for (const delta of [0.01, 0.6, 2.3, 0.3, 5]) sound(delta, 1)
  assert.deepEqual(hits, ['noise', 'tone', 'noise', 'tone', 'tone', 'tone', 'tone', 'tone'])
  sound(0.01, 0)
  sound(0.01, 1)
  assert.deepEqual(hits.slice(-2), ['noise', 'tone'])
})
