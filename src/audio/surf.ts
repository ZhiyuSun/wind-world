import { summerPlayer } from './summer.ts'
import { kitchen } from './kitchen.ts'
import { createEvening } from './evening.ts'
// The engine is allocated only in response to a user gesture.
function buildSurf() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const noise = ctx.createBuffer(2, 6 * ctx.sampleRate, ctx.sampleRate)
  for (let i = 0; i < 2; i++) {
    const channel = noise.getChannelData(i)
    for (let j = 0; j < channel.length; j++) channel[j] = Math.random() * 2 - 1
  }
  const source = ctx.createBufferSource()
  source.buffer = noise
  source.loop = true
  for (const [frequency, level, period] of [
    [265, 0.24, 7.6],
    [960, 0.082, 6.1],
    [3680, 0.016, 4.9],
  ]) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = frequency
    filter.Q.value = 0.71
    const layer = ctx.createGain()
    layer.gain.value = level
    const swell = ctx.createOscillator(),
      depth = ctx.createGain()
    swell.frequency.value = 1 / period
    depth.gain.value = level * 0.73
    swell.connect(depth).connect(layer.gain)
    swell.start()
    source.connect(filter).connect(layer).connect(master)
  }
  // Air over the paper edge. Reuse the noise buffer and ease every change
  // on the audio clock so that slow render frames cannot click.
  const rush = ctx.createBiquadFilter(),
    level = ctx.createGain()
  rush.type = 'bandpass'
  rush.Q.value = 0.87
  level.gain.value = 0
  source.connect(rush).connect(level).connect(master)
  let lastSpeed = -1,
    lastLift = -1
  function wind(speed: number, lift: number) {
    if (
      Math.abs(speed - lastSpeed) < 0.07 &&
      Math.abs(lift - lastLift) < 0.012 &&
      (speed > 0 || lastSpeed === 0)
    )
      return
    lastSpeed = speed
    lastLift = lift
    const pace = Math.min(1, speed / 23)
    const now = ctx.currentTime
    rush.frequency.setTargetAtTime(340 + pace * 1210 + lift * 690, now, 0.14)
    level.gain.setTargetAtTime(
      speed > 0 ? 0.24 * pace * pace + 0.104 * lift : 0,
      now,
      speed > 0 ? 0.21 : 0.075,
    )
  }
  source.start()
  return {
    ctx,
    master,
    wind,
    noise,
    kitchen: kitchen(ctx, master, noise),
    summer: summerPlayer(ctx, master),
    evening: createEvening(ctx, master),
  }
}

export function createSound() {
  let surf: ReturnType<typeof buildSurf> | undefined
  let enabled = false
  let screening = false
  let audibleFilm = false
  let suspendTimer = 0
  async function sync() {
    if (!surf) return
    const { ctx, master } = surf
    window.clearTimeout(suspendTimer)
    const audible = (screening ? audibleFilm : enabled) && !document.hidden
    master.gain.setTargetAtTime(audible ? 0.65 : 0, ctx.currentTime, 0.11)
    if (audible) await ctx.resume()
    else suspendTimer = window.setTimeout(() => void ctx.suspend(), 560)
  }
  return {
    // A user explicitly requests sound for this screening. Restore the
    // original ambient mix when control returns to the pilot.
    film(offset: number, playing: boolean, audible: boolean, ending = false) {
      screening = offset >= 0
      audibleFilm = audible
      if (screening && audible) surf ??= buildSurf()
      if (!surf) return
      if (screening) surf.evening(0)
      if (screening && playing && audible) surf.summer.play(offset, ending)
      else surf.summer.stop()
      void sync().catch(() => {})
    },
    async toggle() {
      surf ??= buildSurf()
      enabled = !enabled
      await sync()
      return enabled
    },
    sync,
    wind(speed: number, lift: number) {
      if (enabled && !document.hidden) surf?.wind(speed, lift)
    },
    bakery(dt: number, near: number) {
      if (enabled && !document.hidden) surf?.kitchen(dt, near)
    },
    evening(hour: number) {
      if (enabled && !document.hidden) surf?.evening(hour)
    },
    paper() {
      if (!surf || !enabled || document.hidden) return
      const { ctx, master, noise } = surf
      for (const [offset, pitch, level] of [[0, 2600, 0.075], [0.13, 1480, 0.05]]) {
        const rustle = ctx.createBufferSource(), band = ctx.createBiquadFilter(), env = ctx.createGain()
        const t = ctx.currentTime + offset
        rustle.buffer = noise
        band.type = 'bandpass'
        band.frequency.setValueAtTime(pitch, t)
        band.frequency.exponentialRampToValueAtTime(pitch * 0.42, t + 0.23)
        env.gain.setValueAtTime(0, t)
        env.gain.linearRampToValueAtTime(level, t + 0.045)
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
        rustle.connect(band).connect(env).connect(master)
        rustle.start(t, offset, 0.29)
      }
    },
    knock(inside: boolean) {
      if (!surf || !enabled || document.hidden) return
      const { ctx, master } = surf
      const at = ctx.currentTime
      for (const ratio of [1, 2.83]) {
        const tone = ctx.createOscillator(),
          volume = ctx.createGain()
        tone.frequency.value = ratio * (inside ? 468 : 685)
        const peak = (inside ? 0.054 : 0.078) / ratio
        volume.gain.setValueAtTime(0, at)
        volume.gain.linearRampToValueAtTime(peak, at + 0.004)
        volume.gain.exponentialRampToValueAtTime(0.00001, at + 0.19)
        tone.connect(volume).connect(master)
        tone.start(at)
        tone.stop(at + 0.2)
      }
    },
    pier(side: number) {
      if (!surf || !enabled || document.hidden) return
      const { ctx, master } = surf
      const pan = ctx.createStereoPanner()
      pan.pan.value = Math.max(-0.78, Math.min(0.78, side / 19))
      pan.connect(master)
      // A single bronze strike. The bright partials fade ahead of the low pair.
      const start = ctx.currentTime + 0.035
      for (const [hz, level, life] of [
        [392, 0.043, 2.6],
        [393.6, 0.024, 2.15],
        [782, 0.038, 1.73],
        [1037, 0.018, 1.04],
        [1581, 0.01, 0.48],
        [2085, 0.005, 0.19],
      ]) {
        const oscillator = ctx.createOscillator(),
          gain = ctx.createGain()
        oscillator.frequency.value = hz
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(level, start + 0.009)
        gain.gain.exponentialRampToValueAtTime(0.00005, start + life)
        oscillator.connect(gain).connect(pan)
        oscillator.start(start)
        oscillator.stop(start + life + 0.01)
      }
    },
    chime(index: number) {
      if (!surf || !enabled || document.hidden) return
      const { ctx, master } = surf
      const motifs = [
        [62, 69, 74, 76],
        [69, 74, 78],
        [71, 74, 81],
        [66, 69, 73, 76, 74],
        [50, 57, 62, 66, 69],
        [74, 81, 85, 90],
        [69, 76, 81, 83, 88],
        [45, 52, 57, 62, 66, 69, 73, 76, 74, 69, 64, 66, 62],
        [90, 97, 93],
        [93, 100, 102, 97, 90, 95, 97, 88],
        [76, 81],
        [81, 76],
      ]
      motifs[index].forEach((note, i) => {
        const start =
          ctx.currentTime +
          i * (index === 7 ? 0.34 : index >= 8 ? 0.285 : 0.235) +
          (index >= 8 ? 0.092 * Math.sin(i * 2) : 0)
        for (const [ratio, amount] of [
          [1, index >= 8 ? 0.046 : 0.105],
          [index >= 8 ? 2.68 : 2.01, index >= 8 ? 0.005 : 0.019],
          [3.98, index >= 8 ? 0.001 : 0.007],
        ]) {
          const tone = ctx.createOscillator(),
            env = ctx.createGain()
          tone.frequency.value = 440 * 2 ** ((note - 69) / 12) * ratio
          env.gain.setValueAtTime(0, start)
          env.gain.linearRampToValueAtTime(amount, start + (index === 7 ? 0.18 : 0.024))
          env.gain.exponentialRampToValueAtTime(0.0001, start + 2.6 / Math.sqrt(ratio))
          tone.connect(env).connect(master)
          tone.start(start)
          tone.stop(start + 2.7)
        }
      })
    },
    dispose() {
      window.clearTimeout(suspendTimer)
      void surf?.ctx.close()
    },
  }
}
