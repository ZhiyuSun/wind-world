import test from 'node:test'
import assert from 'node:assert/strict'
import { createFlight, enterFlight, navigate, advanceFlight } from '../src/world/flight.ts'
import { bayLevels, filmLevels, levels, mixer } from '../src/audio/mix.ts'
import { paperPhrase } from '../src/audio/phrase.ts'
import { createSound } from '../src/audio/surf.ts'

test('skim, climb, mist, clear sky and descent follow current height even after discovering clouds', () => {
  const f = createFlight()
  enterFlight(f, true)
  f.speed = 15
  const at = (y) => bayLevels(levels(), { ...f, y }, false, false)
  const skim = at(2),
    bay = at(17),
    mist = at(78),
    sky = at(119)
  assert.ok(skim.foam > bay.foam && bay.foam > mist.foam && sky.foam === 0)
  assert.ok(mist.sea < bay.sea && mist.air < sky.air && mist.hz < bay.hz && bay.hz < sky.hz)
  f.clouds = true
  assert.deepEqual(at(2), skim)
  f.bank = 0.58
  assert.ok(at(2).pan > 0)
  f.bank = -0.58
  assert.ok(at(2).pan < 0)
  f.speed = 22
  assert.ok(at(2).air > skim.air)
  f.current = 1
  assert.ok(at(2).hz > skim.hz)
})

test('real sky and return courses stay continuous through the two cloud boundaries', () => {
  const f = createFlight()
  enterFlight(f)
  navigate(f, 'sky')
  let prev = levels()
  for (let i = 0; i < 4800 && !f.homecoming; i++) {
    advanceFlight(f, 1 / 60)
    if (f.balloons && f.mode === 'manual') navigate(f, 'bay')
    const mix = bayLevels(levels(), f, false, false)
    for (const [key, n] of Object.entries(mix)) {
      assert.ok(Number.isFinite(n))
      if (key !== 'pan') assert.ok(n >= 0)
      if (i && key !== 'pan') assert.ok(Math.abs(n - prev[key]) < (key === 'hz' ? 110 : 0.1), key)
    }
    prev = mix
  }
  assert.ok(f.clouds && f.balloons && f.homecoming === 1)
})

test('reading quiets the bay, holding a photo stops wing noise, and the films hand back the sea', () => {
  const f = createFlight()
  enterFlight(f, true)
  const open = bayLevels(levels(), f, false, false)
  const book = bayLevels(levels(), f, true, false)
  assert.equal(book.air, 0)
  assert.equal(book.keys, 0)
  assert.ok(book.sea > 0 && book.sea < open.sea && book.effects < open.effects)
  assert.equal(bayLevels(levels(), f, false, true).air, 0)
  for (const ending of [false, true]) {
    const middle = filmLevels(levels(), 15, ending)
    const tail = filmLevels(levels(), 23.95, ending)
    assert.ok(tail.sea > middle.sea && tail.foam > middle.foam)
    assert.equal(tail.air, 0)
    assert.equal(middle.effects, 0)
    assert.equal(middle.keys, 0)
    assert.equal(middle.air > 0, ending)
  }
})

// Only record the public Web Audio calls. No device or wall clock is needed.
function graph() {
  const calls = [],
    notes = [],
    gains = [],
    stops = []
  const param = () => ({
    value: 0,
    setTargetAtTime(...args) {
      calls.push(args)
    },
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
    linearRampToValueAtTime() {},
    cancelScheduledValues() {},
  })
  const node = () => ({
    gain: param(),
    pan: param(),
    frequency: param(),
    Q: param(),
    delayTime: param(),
    connect(to) {
      return to
    },
    start() {},
    stop(t) {
      stops.push(t)
    },
  })
  const ctx = {
    currentTime: 1,
    sampleRate: 24000,
    destination: node(),
    createGain() {
      const g = node()
      gains.push(g)
      return g
    },
    createBuffer() {
      return { getChannelData: () => new Float32Array(32), copyToChannel() {} }
    },
    createStereoPanner: node,
    createBiquadFilter: node,
    createDelay: node,
    createBufferSource: node,
    createOscillator() {
      const osc = node()
      osc.start = (t) => notes.push([t, osc.frequency.value])
      return osc
    },
    async resume() {},
    async suspend() {},
    async close() {},
  }
  return { ctx, calls, notes, gains, stops }
}

test('unchanged scenes do not continuously schedule automation and a return to reading zeros the wind', () => {
  const { ctx, calls } = graph()
  const mix = mixer(ctx, ctx.createGain(), ctx.createBuffer())
  const f = createFlight()
  enterFlight(f, true)
  mix.bay(f, false, false)
  const count = calls.length
  for (let i = 0; i < 600; i++) mix.bay(f, false, false)
  assert.equal(calls.length, count)
  mix.bay(f, true, false)
  assert.ok(calls.slice(count).some(([value]) => value === 0))
  assert.ok(calls.every(([, time, tau]) => time === ctx.currentTime && tau > 0))
})

test('piano carries four notes out and answers lower, leaving room for the paper', () => {
  const { ctx, notes, calls } = graph()
  const p = paperPhrase(ctx, ctx.createGain())
  p.play('takeoff')
  p.play('reply')
  const keys = notes.filter((_, i) => i % 4 === 0)
  assert.deepEqual(
    keys.map(([, hz]) => Math.round(69 + 12 * Math.log2(hz / 440))),
    [62, 67, 69, 71, 71, 69, 62, 55],
  )
  assert.ok(keys[4][0] > keys[0][0])
  assert.equal(calls.length, 1)
  assert.equal(calls[0][0], 0)
})

test('ambient mute, hidden tab, paused film and early exit respect separate sound settings', async (t) => {
  const { ctx, notes, gains, stops } = graph()
  let built = 0
  const doc = { hidden: false }
  for (const [name, value] of Object.entries({
    window: {
      clearTimeout() {},
      setTimeout() {
        return 1
      },
    },
    document: doc,
    AudioContext: class {
      constructor() {
        built++
        return ctx
      }
    },
  })) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, value })
    t.after(() => {
      if (prior) Object.defineProperty(globalThis, name, prior)
      else delete globalThis[name]
    })
  }
  const sound = createSound()
  sound.phrase('reply')
  sound.bay(createFlight(), false, false, 17.5)
  assert.equal(built, 0)
  sound.film(0, true, true)
  const targets = []
  gains[0].gain.setTargetAtTime = (v) => targets.push(v)
  sound.film(3, false, false)
  sound.film(3, true, true)
  sound.film(-1, false, false)
  assert.deepEqual(targets, [0, 0.65, 0])
  await sound.toggle()
  sound.film(2, true, true)
  sound.film(-1, false, false)
  assert.ok(Math.abs(stops.at(-1) - ctx.currentTime - 0.86) < 0.001)
  assert.equal(targets.at(-1), 0.65)
  doc.hidden = true
  await sound.sync()
  const count = notes.length
  sound.phrase('takeoff')
  sound.chime(5)
  assert.equal(notes.length, count)
  assert.equal(targets.at(-1), 0)
  doc.hidden = false
  await sound.sync()
  assert.equal(targets.at(-1), 0.65)
  assert.equal(built, 1)
  sound.dispose()
})

test('blocked sound can be enabled on the next tap, interruptions retry only while audible', async (t) => {
  const { ctx } = graph()
  let attempts = 0
  ctx.state = 'suspended'
  ctx.resume = async () => {
    if (++attempts === 1) throw new Error('blocked')
    ctx.state = 'running'
  }
  const doc = { hidden: false }
  const session = { type: 'auto' }
  for (const [name, value] of Object.entries({
    window: { setTimeout, clearTimeout, AudioContext: class { constructor() { return ctx } } },
    navigator: { audioSession: session },
    document: doc,
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, value })
    t.after(() => {
      if (old) Object.defineProperty(globalThis, name, old)
      else delete globalThis[name]
    })
  }
  const sound = createSound(true)
  await assert.rejects(sound.toggle(), /blocked/)
  assert.equal(await sound.toggle(), true)
  assert.equal(session.type, 'playback')
  ctx.state = 'interrupted'
  doc.hidden = true
  sound.retry()
  assert.equal(attempts, 2)
  doc.hidden = false
  sound.retry()
  assert.equal(ctx.state, 'running')
  assert.equal(await sound.toggle(), false)
  ctx.state = 'suspended'
  sound.retry()
  assert.equal(attempts, 3)
  sound.dispose()
})
