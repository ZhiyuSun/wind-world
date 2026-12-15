import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { renderSummer, scoreRate, summerPlayer } from '../src/audio/summer.ts'
import {
  preludeClock,
  preludeHour,
  preludeSeconds,
  shotAt,
  shotTime,
} from '../src/world/prelude.ts'
import { bench, seat } from '../src/world/bench.ts'
import { createFlight, route } from '../src/world/flight.ts'
import { createGlider } from '../src/world/glider.ts'
import { summerFrame, vista } from '../src/world/views.ts'

test('screening time holds across tab changes, resumes, ends and rewinds', () => {
  const clock = preludeClock()
  clock.reset(500)
  assert.equal(clock.time(492), 0)
  clock.set(6500, false)
  assert.equal(clock.running, false)
  clock.set(30000, false)
  assert.equal(clock.time(40000), 6)
  clock.set(40000, true)
  assert.equal(clock.time(41750), 7.75)
  assert.equal(clock.time(70000), 24)
  clock.reset(71000)
  assert.equal(clock.time(71000), 0)
})

test('cuts land on every third bar and reduced motion holds a still within each shot', () => {
  assert.deepEqual([0, 5.999, 6, 11.999, 12, 17.999, 18, 24].map(shotAt), [0, 0, 1, 1, 2, 2, 3, 3])
  for (const t of [0, 6, 12, 18]) {
    assert.equal(shotTime(t), 0)
    assert.equal(preludeHour(t, true), preludeHour(t + 5.99, true))
    const frame = (s) => {
      const eye = new Vector3(),
        target = new Vector3()
      return [summerFrame(s, 0.5, eye, target, true), eye, target]
    }
    assert.deepEqual(frame(t), frame(t + 5.99))
  }
})

for (const aspect of [16 / 9, 390 / 844, 768 / 1024, 1]) {
  test('summer keeps four subjects in frame and resolves to the post office at ' + aspect, () => {
    const camera = new PerspectiveCamera(45, aspect, 0.1, 400)
    const pilot = createFlight(),
      glider = createGlider(),
      target = new Vector3()
    for (let t = 0; t <= preludeSeconds; t += 0.125) {
      camera.fov = summerFrame(t, aspect, camera.position, target)
      camera.lookAt(target)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      const visible = (p) => {
        const { x, y, z } = p.project(camera)
        assert.ok(
          Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1,
          'at ' + t + 's: ' + [x, y, z],
        )
      }
      if (t < 6) {
        for (const point of [
          [3.69, 7.19, -6],
          [4.1, 0, -6],
          [0.8, 1, -5.35],
          [7.17, 0.9, -6.6],
        ])
          visible(new Vector3(...point))
      } else if (t < 12) {
        for (const x of [-0.61, 0.45]) visible(new Vector3(bench.x + x, seat.y + 0.35, bench.z))
      } else if (t < 18) {
        visible(new Vector3(route[2].x, 26, route[2].z))
      } else {
        glider.update(pilot, t)
        for (const point of [
          [0, 0.09, -1.97],
          [-1.64, 0.28, 1.29],
          [1.64, 0.28, 1.29],
          [0, -0.41, 0.88],
        ]) {
          visible(new Vector3(...point).applyMatrix4(glider.plane.matrixWorld))
        }
      }
    }
    assert.deepEqual(
      { eye: camera.position.toArray(), target: target.toArray(), fov: camera.fov },
      vista(aspect),
    )
    assert.deepEqual(pilot, createFlight())
  })
}

test('theme has stereo sound through all four shots, mix headroom and a silent tail', () => {
  const [left, right] = renderSummer()
  for (const data of [left, right]) {
    assert.equal(data.length, scoreRate * preludeSeconds)
    assert.ok(data.every((x) => Number.isFinite(x) && Math.abs(x) < 0.65))
    for (const t of [0, 6, 12, 18])
      assert.ok(data.subarray(t * scoreRate, (t + 6) * scoreRate).some((x) => Math.abs(x) > 0.1))
    assert.ok(data.subarray(-2400).every((x) => Math.abs(x) < 0.001))
  }
  assert.ok(left.some((x, i) => Math.abs(x - right[i]) > 0.03))
})

test('resuming reuses the stereo buffer and restarts at the visible time, without looping', () => {
  const starts = [],
    stops = []
  let buffers = 0
  const player = summerPlayer(
    {
      currentTime: 4,
      createBuffer() {
        buffers++
        return { copyToChannel() {} }
      },
      createBufferSource() {
        return {
          connect(node) {
            return node
          },
          start(_, offset) {
            starts.push(offset)
          },
          stop(t) {
            stops.push(t)
          },
        }
      },
      createGain() {
        return {
          connect() {},
          gain: {
            setValueAtTime() {},
            linearRampToValueAtTime() {},
            cancelScheduledValues() {},
            setTargetAtTime() {},
          },
        }
      },
    },
    {},
  )
  assert.equal(buffers, 0)
  player.play(0)
  player.stop()
  player.stop()
  player.play(9.75)
  player.play(preludeSeconds)
  assert.equal(buffers, 1)
  assert.deepEqual(starts, [0, 9.75])
  assert.deepEqual(stops, [4.14, 4.14])
})
