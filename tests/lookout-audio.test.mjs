import assert from 'node:assert/strict'
import test from 'node:test'
import { traceCoast } from '../src/audio/coast.ts'
import { renderLookout } from '../src/audio/lookout.ts'
import { soundtrack } from '../src/audio/lookoutPlayer.ts'
import { scoreRate } from '../src/audio/summer.ts'
import { lengthSeconds, scoutFlight } from '../src/world/lookout.ts'
import { shotAt } from '../src/world/prelude.ts'

test('the private route meets the bell, arch, cloud, mailboat and wing in the scored bars', () => {
  const { cues, speed } = traceCoast()
  for (const [name, at] of Object.entries({
    bell: 14,
    gate: 18.6,
    cloud: 27.7,
    mail: 30.97,
    wing: 36.92,
  })) {
    assert.ok(Math.abs(cues[name] - at) < 1 / 30, name)
  }
  assert.ok(speed[26 * 60] > speed[32 * 60])
  assert.ok(speed[38 * 60] < speed[35 * 60])
})

test('the camera settles without slowing the cat, sea or flag, and never cuts early', () => {
  const run = scoutFlight()
  for (const [start, initial, scale] of [
    [4, 0, 1.45],
    [8, 6.22, 1.43],
  ]) {
    let previous = -1
    for (let i = 0; i < 240; i++) {
      const { film, worldTime } = run(start + i / 60)
      assert.equal(shotAt(film), start === 4 ? 0 : 1)
      assert.ok(Math.abs(worldTime - (initial + (i / 60) * scale)) < 1e-6)
      assert.ok(film > previous)
      previous = film
    }
    assert.ok(
      run(start + 3.99).film - run(start + 3.7).film < run(start + 2).film - run(start + 1.71).film,
    )
  }
})

const mix = renderLookout()
test('stereo mix repeats exactly, leaves headroom and survives a mono speaker', () => {
  const [left, right] = mix
  assert.equal(left.length, lengthSeconds * scoreRate)
  assert.equal(right.length, left.length)
  assert.deepEqual(renderLookout(), mix)
  let total = 0,
    mono = 0,
    peak = 0
  for (let i = 0; i < left.length; i++) {
    const l = left[i],
      r = right[i]
    total += (l * l + r * r) * 0.5
    mono += ((l + r) * 0.5) ** 2
    peak = Math.max(peak, Math.abs(l), Math.abs(r))
  }
  assert.ok(peak > 0.25 && peak < 0.75)
  assert.ok(mono / total > 0.85 && mono / total < 0.99)
  for (const side of mix) {
    assert.ok(side[0] === 0 && side.at(-1) === 0)
    for (const t of [3.98, 11.98, 23.98, 25.98, 33.98, 39.98, 47.1]) {
      const slice = side.subarray(Math.round(t * scoreRate), Math.round((t + 0.04) * scoreRate))
      assert.ok(
        slice.some((x) => Math.abs(x) > 0.01),
        'gap at ' + t,
      )
    }
  }
})

// Measure partials in the actual output. A cue table alone cannot tell us
// if the bell was lost in the mix or the two voices exchanged sides.
function amplitude(channel, t, frequency) {
  const start = Math.round(t * scoreRate),
    count = Math.round(0.17 * scoreRate)
  let real = 0,
    imaginary = 0
  for (let i = 0; i < count; i++) {
    const a = (i * frequency * 2 * Math.PI) / scoreRate
    real += channel[start + i] * Math.cos(a)
    imaginary += channel[start + i] * Math.sin(a)
  }
  return (Math.hypot(real, imaginary) * 2) / count
}
test('bell partials arrive on the left and the high answer enters with the wing on the right', () => {
  const [l, r] = mix
  const { bell, wing } = traceCoast().cues
  const bronze = amplitude(l, bell + 0.13, 1037)
  assert.ok(bronze > amplitude(r, bell + 0.13, 1037) * 1.3)
  assert.ok(bronze > amplitude(l, bell - 0.1, 1037) * 2)
  const note = amplitude(r, wing + 0.1, 880)
  assert.ok(note > amplitude(l, wing + 0.1, 880) * 1.25)
  assert.ok(note > amplitude(r, wing - 0.28, 880) * 4)
})

test('rapid seeks fade the old source from its current level and rebase the audio clock', async () => {
  const starts = [],
    stops = [],
    gains = []
  const ctx = {
    currentTime: 10,
    createBufferSource: () => ({
      connect(node) {
        return node
      },
      start(when, at) {
        starts.push([when, at])
      },
      stop(when) {
        stops.push(when)
      },
    }),
    createGain: () => ({
      connect() {},
      gain: {
        setValueAtTime(v) {
          gains.push(v)
        },
        cancelScheduledValues() {},
        linearRampToValueAtTime() {},
      },
    }),
    resume: async () => {},
    close: async () => {},
  }
  const track = soundtrack({}, ctx)
  track.start(23.61)
  ctx.currentTime += 0.005
  track.start(34)
  assert.ok(gains[1] > 0 && gains[1] < 0.5)
  assert.ok(stops[0] > ctx.currentTime && stops[0] < ctx.currentTime + 0.03)
  assert.deepEqual(starts, [
    [10, 23.61],
    [10.005, 34],
  ])
  ctx.currentTime += 3.5
  assert.equal(track.time(), 37.5)
  track.stop()
  track.stop()
  assert.equal(stops.length, 2)
  assert.equal(track.time(), undefined)
  ctx.resume = async () => {
    throw new Error('output denied')
  }
  track.start(40)
  await Promise.resolve()
  assert.equal(track.time(), undefined)
  track.dispose()
})
