import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createClock,
  tickClock,
  clockLabel,
  lighting,
  daySeconds,
  stops,
} from '../src/world/daylight.ts'
import { advanceFlight, createFlight, enterFlight, navigate, observeLight } from '../src/world/flight.ts'
import { reached } from '../src/world/journal.ts'
import { writeLetter } from '../src/world/letters.ts'
import { createIslands } from '../src/world/islands.ts'
import { beacon } from '../src/world/lighting.ts'

test('the bay clock is frame-rate independent, wrapping at midnight and holding a selected time', () => {
  for (const hz of [15, 60, 144]) {
    const clock = createClock(null)
    assert.ok(clock.running)
    for (let i = 0; i < daySeconds * hz; i++) tickClock(clock, 1 / hz)
    assert.ok(Math.abs(clock.hour - 8.6) < 1e-7)
  }
  for (const stop of stops) {
    const c = createClock(stop.key)
    tickClock(c, 145)
    assert.equal(c.hour, stop.hour)
    assert.equal(c.running, false)
  }
  assert.equal(clockLabel(createClock('sunset').hour), '17:40')
  assert.equal(clockLabel(23 + 59 / 60), '23:59')
  assert.equal(clockLabel(24), '00:00')
  assert.equal(clockLabel(-1), '23:00')
  assert.ok(createClock('invalid').running)
})
test('sun, moon and night colours stay continuous at midnight and lights fade around dusk', () => {
  const before = lighting(23.999999),
    after = lighting(0)
  for (const key of ['night', 'lamps', 'moonY', 'moonAz'])
    assert.ok(Math.abs(before[key] - after[key]) < 1e-5)
  for (let i = 0; i < 1440; i++) {
    const l = lighting(i / 60)
    for (const value of [l.night, l.gold, l.lamps]) assert.ok(value >= 0 && value <= 1)
  }
  assert.equal(lighting(12).gold, 0)
  assert.equal(lighting(12).lamps, 0)
  assert.equal(lighting(22).night, 1)
  assert.ok(lighting(17.6).lamps < lighting(18).lamps)
  assert.ok(lighting(18).lamps < lighting(19).lamps)
  assert.ok(lighting(17.7).sunY > 0 && lighting(18.3).sunY < 0)
})
test('lamps are independent from keeping a letter, and the light sweeps with scene time', () => {
  const { town, update } = createIslands()
  const lit = () => town.children.filter((m) => m.userData.emissive && m.visible).length
  update(0, false, 0)
  assert.equal(lit(), 0)
  update(0, true, 0)
  assert.equal(lit(), 1)
  update(0, false, 0.25)
  const early = lit()
  update(0, false, 1)
  assert.ok(early > 1 && early < lit())
  const tower = beacon()
  tower.update(0, 0)
  assert.ok(!tower.shaft.visible && !tower.halo.visible)
  tower.update(4, 1)
  const angle = tower.shaft.material.uniforms.angle.value
  assert.ok(tower.shaft.visible && tower.halo.visible)
  tower.update(5, 1)
  assert.notEqual(tower.shaft.material.uniforms.angle.value, angle)
})
test('switching presets alone never unlocks a journal page and turning resets sunset time', () => {
  const f = createFlight()
  observeLight(f, lighting(17.5), 4)
  assert.ok(!reached(f, 'sunset') && !reached(f, 'beacon'))
  enterFlight(f, true)
  f.heading = lighting(17.5).sunAz
  observeLight(f, lighting(17.5), 2)
  f.heading += Math.PI
  observeLight(f, lighting(17.5), 1)
  assert.equal(f.sunsetSeconds, 0)
  assert.ok(!f.sawSunset)
})
test('sunset departure and a guided night return leave separate photos and letter memories', () => {
  for (const hz of [15, 60, 144]) {
    for (const hour of [12, 17.66, 22]) {
      const f = createFlight()
      enterFlight(f)
      const light = lighting(hour)
      for (let i = 0; i < 40 * hz && !f.homecoming; i++) {
        if (i === hz * 6) navigate(f, 'bay')
        advanceFlight(f, 1 / hz)
        observeLight(f, light, 1 / hz)
      }
      assert.equal(f.homecoming, 1)
      assert.equal(reached(f, 'sunset'), hour === 17.66)
      assert.equal(reached(f, 'beacon'), hour === 22)
      const memory = writeLetter(f).paragraphs[2]
      if (hour === 22) assert.match(memory, /再等它转一圈/)
      if (hour === 17.66) assert.match(memory, /太阳/)
    }
  }
})
