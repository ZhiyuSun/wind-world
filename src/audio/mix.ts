import { departure } from '../world/epilogue.ts'
import { preludeSeconds } from '../world/prelude.ts'
import type { Flight } from '../world/flight.ts'

const clamp = (x: number) => Math.min(1, Math.max(0, x))
function smooth(lo: number, hi: number, x: number) {
  const u = clamp((x - lo) / (hi - lo))
  return u * u * (3 - 2 * u)
}

export function levels() {
  return { sea: 0.76, foam: 0.42, air: 0, hz: 360, pan: 0, keys: 1, effects: 1 }
}
type Mix = ReturnType<typeof levels>

// One scratch record per audio context. Altitude follows the plane, never
// the orbit camera. The mist band follows the cloud deck in water.frag.
export function bayLevels(out: Mix, f: Flight, reading: boolean, paused: boolean) {
  const airborne = f.mode !== 'ready'
  const height = airborne ? f.y : 12
  const distance = smooth(3, 70, height)
  const skim = 1 - smooth(2, 13, height)
  const mist = smooth(62, 77, height) * (1 - smooth(83, 103, height))
  const above = smooth(87, 110, height)
  const pace = airborne && !paused ? clamp(f.speed / 23) : 0
  const lift = clamp(f.current + Math.sin((Math.PI * f.wind) / 5.5))
  out.sea = reading ? 0.28 : (0.78 - 0.71 * distance) * (1 - 0.52 * mist)
  out.foam = reading ? 0.055 : (0.42 + skim * (0.58 + pace * 0.5)) * (1 - distance)
  out.air = reading
    ? 0
    : (0.023 + pace * pace * 0.117 + lift * 0.052) *
      smooth(0, 0.15, pace) *
      (1 - 0.62 * mist - 0.31 * above)
  out.hz = (360 + 1110 * pace + 430 * lift + 380 * above) * (1 - 0.56 * mist)
  out.pan = pace && !reading ? Math.min(0.48, Math.max(-0.48, f.bank * 0.73)) : 0
  out.keys = reading ? 0 : paused ? 0.25 : airborne ? 0.62 - 0.41 * distance : 0.83
  out.effects = reading ? 0.24 : 1
  return out
}

// Film and bay share the actual rolling water. Let the last chord recede
// into a swell rather than starting a second wave loop at the edit.
export function filmLevels(out: Mix, seconds: number, ending: boolean) {
  const shore = smooth(preludeSeconds - 3.4, preludeSeconds - 0.35, seconds)
  const opening = 1 - smooth(0.55, 3, seconds)
  const flight = ending ? smooth(departure - 0.3, departure + 1.5, seconds) * (1 - shore) : 0
  out.sea = 0.29 + opening * (ending ? 0.41 : 0.25) + shore * 0.47
  out.foam = 0.1 + opening * 0.18 + shore * 0.32
  out.air = 0.024 * flight
  out.hz = 800
  out.pan = 0
  out.keys = out.effects = 0
  return out
}

export function mixer(ctx: AudioContext, master: GainNode, noise: AudioBuffer) {
  const mix = levels()
  function bus(gain: number) {
    const node = ctx.createGain()
    node.gain.value = gain
    node.connect(master)
    return node
  }
  const sea = bus(mix.sea),
    foam = bus(mix.foam),
    keys = bus(mix.keys),
    effects = bus(mix.effects)
  const source = ctx.createBufferSource()
  source.buffer = noise
  source.loop = true
  // Slower receding water, then the brighter crest. Independent periods
  // vary the shape of each wave without per-frame sound allocation.
  for (const [frequency, level, period] of [
    [225, 0.204, 7.6],
    [740, 0.061, 6.1],
    [2850, 0.034, 5.2],
  ]) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = frequency
    filter.Q.value = 0.79
    const layer = ctx.createGain()
    layer.gain.value = level
    const swell = ctx.createOscillator(),
      depth = ctx.createGain()
    swell.frequency.value = 1 / period
    depth.gain.value = level * (frequency > 2000 ? 0.92 : 0.68)
    swell.connect(depth).connect(layer.gain)
    swell.start()
    source
      .connect(filter)
      .connect(layer)
      .connect(frequency > 500 ? foam : sea)
  }
  const rush = ctx.createBiquadFilter(),
    air = ctx.createGain(),
    pan = ctx.createStereoPanner()
  rush.type = 'bandpass'
  rush.frequency.value = mix.hz
  rush.Q.value = 0.85
  air.gain.value = 0
  // Offset the moving air from the surf to avoid correlated peaks.
  const wind = ctx.createBufferSource()
  wind.buffer = noise
  wind.loop = true
  wind.connect(rush).connect(air).connect(pan).connect(master)
  wind.start(0, 2.73)
  source.start()
  function target(param: AudioParam, epsilon: number, rise: number, fall = rise) {
    let last = param.value
    return (value: number) => {
      if (last === value || (value !== 0 && Math.abs(last - value) < epsilon)) return
      param.setTargetAtTime(value, ctx.currentTime, value > last ? rise : fall)
      last = value
    }
  }
  const water = target(sea.gain, 0.003, 0.54, 0.29)
  const spray = target(foam.gain, 0.004, 0.23, 0.17)
  const gust = target(air.gain, 0.0006, 0.17, 0.105)
  const pitch = target(rush.frequency, 4, 0.13)
  const turn = target(pan.pan, 0.008, 0.22)
  const music = target(keys.gain, 0.005, 0.85, 0.18)
  const world = target(effects.gain, 0.005, 0.36, 0.1)
  function apply() {
    water(mix.sea)
    spray(mix.foam)
    gust(mix.air)
    pitch(mix.hz)
    turn(mix.pan)
    music(mix.keys)
    world(mix.effects)
  }
  return {
    effects,
    keys,
    bay(f: Flight, reading: boolean, paused: boolean) {
      bayLevels(mix, f, reading, paused)
      apply()
    },
    film(at: number, ending: boolean) {
      filmLevels(mix, at, ending)
      apply()
    },
  }
}
