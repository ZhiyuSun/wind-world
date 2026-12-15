import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { renderSummer, scoreRate, summerPlayer } from '../src/audio/summer.ts'
import { closingFrame } from '../src/world/views.ts'
import {
  closingHour,
  closingLine,
  closingTime,
  departure,
  paperPath,
} from '../src/world/epilogue.ts'
import { createFlight } from '../src/world/flight.ts'
import { createGlider } from '../src/world/glider.ts'
import { sill } from '../src/world/keeper.ts'
import { preludeSeconds, shotSeconds } from '../src/world/prelude.ts'
import { previousPage, withReply } from '../src/world/wednesday.ts'
import { returnLetter } from '../src/world/letters.ts'

test('the ending remembers the outing attached to the reply, not the latest flight', () => {
  const f = createFlight()
  f.companion.sawWave = true
  const first = withReply(returnLetter(f), '  下次一起去看海。  ', false)
  const next = returnLetter(createFlight(), first)
  assert.deepEqual(previousPage(next), { line: '下次一起去看海。', scene: 'wave' })
  assert.match(closingLine(previousPage(next).scene), /翅膀/)
  assert.equal(previousPage(returnLetter(f)), undefined)
})

test('only an actual encounter brings the white plane back and only a wave earns a reply', () => {
  const f = createFlight(),
    scenes = ['wave', 'pair', 'whale', 'bell', 'sea', 'window']
  assert.equal(new Set(scenes.map(closingLine)).size, 6)
  for (const scene of scenes) {
    paperPath(f, 14.75, scene)
    const c = f.companion
    assert.equal(c.phase === 'beside', ['wave', 'pair'].includes(scene))
    if (c.phase === 'beside') assert.equal(Math.abs(c.bank - f.bank * 0.8) > 0.1, scene === 'wave')
    assert.equal(c.seen, false)
    assert.equal(c.sawWave, false)
    paperPath(f, 8, scene)
    assert.equal(c.phase, 'waiting')
  }
})

test('reduced motion holds three shots and their lighting through the last six bars', () => {
  assert.deepEqual(
    [0, 5.9, 6, 11.9, 12, 17.9, 18, 24].map((t) => closingTime(t, true)),
    [3, 3, 9, 9, 15, 15, 15, 15],
  )
  assert.equal(closingHour(closingTime(12, true)), closingHour(closingTime(23, true)))
  assert.equal(closingTime(20.125), 20.125)
})

for (const [width, height] of [
  [960, 550],
  [390, 844],
  [320, 740],
  [768, 1024],
]) {
  test(
    'window, blue squares and both wings fit the closing shots at ' + width + ' × ' + height,
    () => {
      const f = createFlight(),
        glider = createGlider(),
        aspect = width / height
      const white = glider.group.getObjectByName('白色纸飞机')
      const camera = new PerspectiveCamera(46, aspect, 0.1, 500),
        target = new Vector3(),
        p = new Vector3()
      for (const scene of ['sea', 'wave']) {
        for (let t = 0; t <= preludeSeconds; t += 0.125) {
          paperPath(f, t, scene)
          camera.fov = closingFrame(t, aspect, camera.position, target, f)
          camera.lookAt(target)
          camera.updateMatrixWorld()
          camera.updateProjectionMatrix()
          glider.update(f, t)
          if (t < shotSeconds) {
            p.copy(sill).project(camera)
            assert.ok(p.z > 0 && p.z < 1 && Math.abs(p.x) < 0.8 && Math.abs(p.y) < 0.65)
            if (aspect < 1) assert.ok(p.y > 0.26)
            else assert.ok(p.x > 0.24)
            continue
          }
          const meshes =
            t < departure
              ? [glider.squares]
              : scene === 'wave'
                ? [glider.plane, white]
                : [glider.plane]
          for (const m of meshes) {
            const attr = m.geometry.attributes.position
            for (let i = 0; i < attr.count; i++) {
              p.fromBufferAttribute(attr, i).applyMatrix4(m.matrixWorld).project(camera)
              assert.ok(
                Math.abs(p.x) < 0.96 && Math.abs(p.y) < 0.85 && p.z > 0 && p.z < 1,
                'at ' + t + 's ' + m.name + ' ' + p.toArray(),
              )
            }
          }
        }
      }
    },
  )
}

test('the reprise rests before entering, peaks below clipping and fades out', () => {
  const [left, right] = renderSummer(true)
  for (const ch of [left, right]) {
    assert.equal(ch.length, preludeSeconds * scoreRate)
    assert.ok(ch.every((n) => Number.isFinite(n) && Math.abs(n) < 0.62))
    assert.ok(ch.subarray(0, scoreRate).every((n) => n === 0))
    assert.ok(ch.subarray(12 * scoreRate, 18 * scoreRate).some((n) => Math.abs(n) > 0.22))
    assert.ok(ch.subarray(-2400).every((n) => Math.abs(n) < 0.001))
  }
})

test('switching films never plays the other score on resume or replay', () => {
  const heard = []
  let id = 0
  const player = summerPlayer(
    {
      currentTime: 0,
      createBuffer() {
        return { id: ++id, copyToChannel() {} }
      },
      createBufferSource() {
        return {
          connect(n) {
            return n
          },
          start(_, at) {
            heard.push([this.buffer.id, at])
          },
          stop() {},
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
  player.play(0)
  player.play(0, true)
  player.stop()
  player.play(16.8, true)
  player.play(0)
  assert.deepEqual(heard, [
    [1, 0],
    [2, 0],
    [2, 16.8],
    [1, 0],
  ])
})
