import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3, MathUtils } from 'three'
import { scoutFlight, locate, scenes, lengthSeconds, impactTime } from '../src/world/lookout.ts'
import { landing, bodyContact } from '../src/audio/landing.ts'
import { scoreRate } from '../src/audio/summer.ts'
import { preludeSeconds, barSeconds } from '../src/world/prelude.ts'
import { drift, whaleFrame, scoutFrame, follow, windPull } from '../src/world/views.ts'
import { createHorizon } from '../src/world/horizon.ts'
import { createPod } from '../src/world/whales.ts'
import { lighting } from '../src/world/daylight.ts'
import { depth } from '../src/world/arch.ts'
import { advanceFlight, createFlight, enterFlight, excursions } from '../src/world/flight.ts'

test('all chapter buttons land on a downbeat and share the same bounded clock', () => {
  assert.equal(lengthSeconds, preludeSeconds * 2)
  assert.equal(locate(-1).time, 0)
  assert.equal(locate(NaN).time, 0)
  assert.equal(locate(125).time, lengthSeconds)
  assert.equal(locate(lengthSeconds).key, 'dusk')
  for (const [i, s] of scenes.entries()) {
    assert.equal(s.start % barSeconds, 0)
    assert.equal(locate(s.start).index, i)
    assert.equal(locate(s.start).age, 0)
    if (i) assert.equal(locate(s.start - 0.01).index, i - 1)
  }
})

test('continuous play, seeking backwards and jumping directly agree on physics and camera', () => {
  const run = scoutFlight()
  for (let i = 0; i <= lengthSeconds * 30; i++) {
    const t = i / 30
    const pose = run(t)
    if (i % 67 === 0) assert.deepEqual(pose, scoutFlight()(t))
  }
  for (const t of [45.5, 35.19, 32.5, 16.57, 22.31, 39.39, 3, 8, 11, 10, 10.5]) {
    assert.deepEqual(run(t), scoutFlight()(t))
  }
  for (const scene of scenes) {
    const shot = structuredClone(run(scene.start, true))
    assert.deepEqual(run(locate(scene.start).end - 0.01, true), shot)
  }
})

test('the gate, ascent and wing answer are actual flight events and the final pullback never teleports', () => {
  const run = scoutFlight()
  assert.ok(depth(run(16).pilot) > 18)
  assert.ok(run(19.5).pilot.passed)
  assert.ok(run(26).pilot.y < 85)
  assert.ok(run(33.7).pilot.balloons)
  assert.equal(run(36).pilot.companion.answerAt, -1)
  assert.ok(run(38).pilot.companion.answerAt > 0)
  const before = structuredClone(run(39.995))
  const after = run(40.005)
  assert.ok(Math.abs(before.hour - after.hour) < 0.001)
  for (const p of ['x', 'y', 'z']) assert.ok(Math.abs(before.pilot[p] - after.pilot[p]) < 0.1)
  assert.equal(after.pilot.companion.phase, 'beside')
})

test('the white wing stays alongside through the last frame only in the sunset take', () => {
  const run = scoutFlight()
  for (let i = 40 * 90; i <= lengthSeconds * 90; i++) {
    const { pilot: f } = run(i / 90)
    const c = f.companion
    assert.equal(c.phase, 'beside', 'wing leaves at ' + i / 90)
    assert.equal(c.exit, 0)
    assert.ok(Math.abs(c.heading - f.heading) < 0.08)
    const gap = Math.hypot(c.x - f.x, c.z - f.z)
    assert.ok(gap > 2.8 && gap < 4.1 && Math.abs(c.y - f.y) < 0.9)
  }
  for (const t of [47.9, 34, 48, 46.6, 48]) assert.deepEqual(run(t), scoutFlight()(t))

  // The same slow-flight reply still ends naturally on a player's outing.
  const flight = createFlight()
  enterFlight(flight)
  advanceFlight(flight, 13)
  advanceFlight(flight, 3.55, 0, 0, true)
  advanceFlight(flight, 8)
  assert.ok(flight.companion.answerAt >= 0)
  assert.equal(flight.companion.phase, 'leaving')
})

test('the sunset falls between the two silhouettes at the end of the pullback', () => {
  const { pilot, hour } = scoutFlight()(lengthSeconds)
  const { sunAz, sunY } = lighting(hour)
  for (const aspect of [16 / 9, 1, 390 / 844, 360 / 880]) {
    const camera = new PerspectiveCamera(45, aspect, 0.1, 500)
    const aim = new Vector3()
    camera.fov = scoutFrame(pilot, aspect, camera.position, aim, follow.fov)
    camera.lookAt(aim)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const sun = new Vector3(Math.sin(sunAz), Math.tan(sunY), -Math.cos(sunAz))
      .multiplyScalar(100)
      .add(camera.position)
      .project(camera)
    const red = new Vector3().copy(pilot).project(camera)
    const white = new Vector3().copy(pilot.companion).project(camera)
    const gap = white.x - red.x
    assert.ok(gap * aspect > 0.12 && gap * aspect < 0.24)
    assert.ok(sun.x > red.x + gap * 0.35 && sun.x < white.x - gap * 0.35)
  }
})

test('the whale nose clears the top and the mailship stays in frame in both orientations', () => {
  const pod = createPod(),
    horizon = createHorizon()
  const sky = horizon.group.children.find((g) => g.position.z === excursions.sky.z)
  const v = new Vector3(),
    eye = new Vector3(),
    target = new Vector3()
  for (const aspect of [16 / 9, 16 / 10, 1.5, 4 / 3, 1, 390 / 844, 360 / 880]) {
    const camera = new PerspectiveCamera(44, aspect, 0.1, 500)
    const sample = scoutFlight()
    for (const key of ['whale', 'sky']) {
      for (let i = 0; i <= 60; i++) {
        const {
          pilot: f,
          worldTime: t,
          shot: { heading: h },
        } = sample(key === 'whale' ? Math.min(25.999, 20 + i / 10) : Math.min(33.999, 29 + i / 12))
        let mesh
        if (key === 'whale') {
          camera.fov = whaleFrame(t, aspect, eye, target, f.breach)
          drift(eye, t)
          pod.update(t, f.breach)
          pod.group.updateMatrixWorld()
          mesh = pod.adult.body
        } else {
          const n = MathUtils.clamp((1 - aspect) * 1.85, 0, 1),
            pull = windPull(f)
          const dist = follow.distance + n * 3.1 + pull * 1.52
          eye.set(
            f.x - Math.sin(h) * dist,
            f.y + follow.height + n * 0.72 - f.pitch * 2 + pull * 0.51,
            f.z + Math.cos(h) * dist,
          )
          target.set(
            f.x + Math.sin(h) * 3,
            f.y + 0.51 + f.pitch * 1.34 + pull * 0.47,
            f.z - Math.cos(h) * 3,
          )
          camera.fov = scoutFrame(
            f,
            aspect,
            eye,
            target,
            follow.fov + Math.min(16, Math.max(0, f.speed - 7) * 1.29) + n * 7 + 5.2 * pull,
          )
          horizon.update(t, eye)
          horizon.group.updateMatrixWorld()
          mesh = sky.children[0]
        }
        camera.position.copy(eye)
        camera.lookAt(target)
        camera.updateMatrixWorld()
        camera.updateProjectionMatrix()
        const wing = v.set(f.x, f.y, f.z).project(camera).y
        if (key === 'sky' && aspect >= 4 / 3) {
          for (const balloon of sky.children.slice(1)) {
            const p = balloon.geometry.attributes.position
            for (let j = 0; j < p.count; j += 7) {
              v.fromBufferAttribute(p, j).applyMatrix4(balloon.matrixWorld).project(camera)
              assert.ok(Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98, 'balloon cropped at ' + t)
            }
          }
        }
        const pos = mesh.geometry.attributes.position
        for (let j = 0; j < pos.count; j += 7) {
          v.fromBufferAttribute(pos, j).applyMatrix4(mesh.matrixWorld)
          if (v.y < 0) continue
          v.project(camera)
          if (key === 'sky' && aspect < 1 && Math.abs(v.x) < 0.31 && v.y - wing < 0.15)
            assert.fail('gondola overlaps the wing at ' + t)
          if (Math.abs(v.x) > 0.985 || v.y > 0.92)
            assert.fail(key + ' ' + aspect + ' at ' + t + ' ' + v.toArray())
        }
      }
    }
  }
  horizon.dispose()
})

test('the fin breaks the surface before the heavier body contact', () => {
  const l = new Float32Array(lengthSeconds * scoreRate),
    r = l.slice()
  landing(l, r, scoreRate)
  assert.ok(Math.abs(scoutFlight()(impactTime).pilot.breach - 2.55) < 0.001)
  const first = Math.round(impactTime * scoreRate)
  assert.equal(
    l.findIndex((x) => x !== 0),
    first + 1,
  )
  assert.ok(l.slice(first, first + scoreRate).some((x) => Math.abs(x) > 0.05))
  const rms = (at) => {
    const start = Math.round(at * scoreRate)
    const window = l.subarray(start, start + scoreRate * 0.12)
    return Math.sqrt(window.reduce((sum, sample) => sum + sample * sample, 0) / window.length)
  }
  assert.ok(Math.abs(bodyContact - 23.68) < 0.01)
  assert.ok(rms(bodyContact) > rms(impactTime + 0.19) * 3)
  assert.ok(rms(bodyContact) > rms(bodyContact + 0.36) * 1.5)
})
