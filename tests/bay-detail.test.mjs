import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3, PerspectiveCamera } from 'three'
import { createFlight, enterFlight, navigate, advanceFlight, route } from '../src/world/flight.ts'
import { createHorizon } from '../src/world/horizon.ts'
import { lighting } from '../src/world/daylight.ts'
import { createGlider } from '../src/world/glider.ts'
import { sleepingCat } from '../src/world/cat.ts'
import { scoutFlight } from '../src/world/lookout.ts'
import { nightFrame } from '../src/world/views.ts'

test('the moon clears the lantern throughout the four-second night approach', () => {
  const run = scoutFlight()
  const c = new PerspectiveCamera(),
    target = new Vector3()
  for (const aspect of [16 / 9, 16 / 10, 4 / 3, 1, 390 / 844, 360 / 880]) {
    c.aspect = aspect
    for (let i = 0; i < 40; i++) {
      const { hour, shot } = run(i / 10)
      const { moonAz, moonY, night } = lighting(hour)
      assert.equal(night, 1)
      c.fov = nightFrame(shot.nightAge, aspect, c.position, target)
      c.lookAt(target)
      c.updateProjectionMatrix()
      c.updateMatrixWorld()
      const lantern = new Vector3(route[2].x, 25.64, route[2].z).project(c)
      const moon = new Vector3(Math.sin(moonAz), Math.tan(moonY), -Math.cos(moonAz))
        .multiplyScalar(100)
        .add(c.position)
        .project(c)
      assert.ok(lantern.x > -0.8 && lantern.x < -0.1 && lantern.y > 0.2 && lantern.y < 0.8)
      assert.ok(moon.x > 0.2 && moon.x < 0.85 && moon.y > 0.2 && moon.y < 0.8)
    }
  }
  assert.equal(run(4).key, 'sail')
  assert.equal(run(4).shot.nightAge, undefined)
  assert.equal(run(12).pilot.bellAge, -1)
  assert.ok(run(14.1).pilot.bellAge >= 0)
})

test('the preview leaves the two wings alone at sunset and restores all trails on seek or free flight', () => {
  const run = scoutFlight(),
    glider = createGlider()
  const [, left, right, pair] = glider.group.children
  const trails = [left, right, ...pair.children.slice(1)]
  let lastLift = 1,
    lastTrail = 1
  for (let i = 340; i <= 480; i++) {
    const { pilot, worldTime, shot } = run(i / 10)
    assert.ok(shot.lift <= lastLift && shot.trails <= lastTrail)
    lastLift = shot.lift
    lastTrail = shot.trails
    glider.update(pilot, worldTime, 0, -1, shot.trails)
    if (i >= 380) assert.equal(shot.lift, 0)
    if (i >= 430) {
      assert.ok(glider.plane.visible && pair.visible && pair.children[0].material.opacity === 1)
      assert.ok(trails.every((t) => !t.visible))
    }
  }
  const { pilot, worldTime, shot } = run(37.6)
  glider.update(pilot, worldTime, 0, -1, shot.trails)
  assert.ok(trails.every((t) => t.visible && t.material.opacity > 0))
  glider.update(pilot, worldTime, 0, -1, 0)
  glider.update(pilot, worldTime)
  assert.ok(trails.every((t) => t.visible && t.material.opacity > 0))
})

test('continuing straight after sky guidance leaves room beside the moving tail fin', () => {
  const f = createFlight(),
    horizon = createHorizon(),
    eye = new Vector3(),
    v = new Vector3()
  const ship = horizon.group.getObjectByName('云上邮船')
  const p = ship.geometry.attributes.position
  enterFlight(f)
  navigate(f, 'sky')
  let checks = 0
  for (let i = 1; i <= 90 * 34; i++) {
    advanceFlight(f, 1 / 90)
    if (!f.balloons || i % 9) continue
    eye.set(f.x, f.y, f.z)
    horizon.update(f.clock, eye)
    horizon.group.updateMatrixWorld()
    assert.ok(ship.visible)
    const dx = Math.sin(f.heading),
      dz = -Math.cos(f.heading)
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k).applyMatrix4(ship.matrixWorld).sub(eye)
      const ahead = v.x * dx + v.z * dz
      if (Math.abs(v.y) > 2.3 || ahead < -3 || ahead > 14) continue
      checks++
      assert.ok(Math.abs(v.x * dz - v.z * dx) > 2.1, 'tail crosses the wing at ' + f.clock)
    }
  }
  assert.ok(checks > 0)
  horizon.dispose()
})

test('indexed patches have finite positions and shading, and the moving parts replay exactly', () => {
  const { cat, update } = sleepingCat(),
    horizon = createHorizon()
  const ship = horizon.group.getObjectByName('云上邮船')
  const fleet = ship.parent
  assert.equal(fleet.children.length, 3)
  for (const model of [cat, fleet])
    model.traverse((node) => {
      if (!node.geometry) return
      const {
        index,
        attributes: { position, color },
      } = node.geometry
      assert.equal(position.count, color.count)
      assert.ok(position.array.every(Number.isFinite))
      assert.ok(color.array.every((n) => Number.isFinite(n) && n >= 0))
      assert.ok(index.array.every((n) => n < position.count))
    })
  const pose = (t) => {
    update(t)
    horizon.update(t, new Vector3(14, 118, -229))
    return [cat.children[1].children[0].rotation.z, ...ship.children.map((p) => p.rotation.x)]
  }
  const start = pose(0)
  const [ear, a, b] = pose(1.11)
  assert.ok(ear > 0.12 && a !== 0 && a === -b)
  assert.deepEqual(pose(0), start)
  horizon.dispose()
})
