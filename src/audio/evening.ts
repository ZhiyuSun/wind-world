// Eight short bars in 6/8. Schedule against the audio clock, so changes in
// GPU frame rate do not change the rhythm. Leave room for the breaking surf.
const bars = [
  [43, 50, 57, 66, 69, 74],
  [42, 50, 57, 73, 0, 69],
  [40, 47, 55, 71, 69, 66],
  [38, 45, 54, 62, 0, 0],
  [43, 50, 59, 66, 69, 76],
  [45, 52, 57, 74, 73, 69],
  [47, 54, 62, 66, 64, 62],
  [38, 45, 57, 62, 0, 0],
]
export function createEvening(ctx: AudioContext, master: GainNode) {
  const keys = ctx.createGain()
  keys.gain.value = 0
  const lowpass = ctx.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = 2100
  keys.connect(lowpass).connect(master)
  const delay = ctx.createDelay(1),
    echo = ctx.createGain()
  delay.delayTime.value = 0.42
  echo.gain.value = 0.18
  lowpass.connect(delay).connect(echo).connect(master)
  function play(start: number) {
    const beat = 0.315
    bars.forEach((bar, i) =>
      bar.forEach((note, k) => {
        if (!note) return
        const time = start + beat * (i * 6 + k) + (k === 4 ? 0.032 : 0)
        const gain = [0.067, 0.042, 0.037, 0.081, 0.049, 0.061][k]
        for (const [harmonic, weight] of [
          [1, 1],
          [2.004, 0.23],
          [3.013, 0.066],
        ]) {
          const tone = ctx.createOscillator(),
            env = ctx.createGain()
          tone.frequency.value = 440 * 2 ** ((note - 69) / 12) * harmonic
          const end = time + (k === 0 ? 3.6 : 2.68) / Math.sqrt(harmonic)
          env.gain.setValueAtTime(0, time)
          env.gain.linearRampToValueAtTime(gain * weight, time + 0.021)
          env.gain.exponentialRampToValueAtTime(0.00004, end)
          tone.connect(env).connect(keys)
          tone.start(time)
          tone.stop(end + 0.02)
        }
      }),
    )
  }
  let active = false,
    next = 0
  return (hour: number, quietUntil = 0) => {
    const dusk = hour >= 16.82 && hour <= 19.4 && ctx.currentTime >= quietUntil
    if (dusk !== active) {
      keys.gain.setTargetAtTime(dusk ? 1 : 0, ctx.currentTime, dusk ? 0.55 : 0.19)
      active = dusk
    }
    if (dusk && ctx.currentTime >= next) {
      play(ctx.currentTime + 0.27)
      next = ctx.currentTime + 36
    }
  }
}
