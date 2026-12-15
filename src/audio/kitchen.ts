// The listener hears a soft pair of bread-board knocks, then the upper
// partials of two dishes touching. No loop runs while the shop is empty.
export function kitchen(ctx: AudioContext, master: GainNode, noise: AudioBuffer) {
  let delay = 0,
    stroke = 0
  function hit(hz: number, gain: number, life: number, fall: number) {
    const at = ctx.currentTime
    const tone = ctx.createOscillator(),
      env = ctx.createGain()
    tone.frequency.setValueAtTime(hz, at)
    tone.frequency.exponentialRampToValueAtTime(hz * fall, at + life)
    env.gain.setValueAtTime(0, at)
    env.gain.linearRampToValueAtTime(gain, at + 0.006)
    env.gain.exponentialRampToValueAtTime(0.00001, at + life)
    tone.connect(env).connect(master)
    tone.start(at)
    tone.stop(at + life + 0.01)
  }
  return (dt: number, near: number) => {
    if (near <= 0) {
      delay = 0
      stroke = 0
      return
    }
    if (dt <= 0) return
    delay -= dt
    if (delay > 0) return
    if (stroke < 2) {
      const at = ctx.currentTime
      const source = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        env = ctx.createGain()
      source.buffer = noise
      filter.type = 'lowpass'
      filter.frequency.value = 810
      env.gain.setValueAtTime(0, at)
      env.gain.linearRampToValueAtTime(near * 0.32, at + 0.015)
      env.gain.exponentialRampToValueAtTime(0.0001, at + 0.21)
      source.connect(filter).connect(env).connect(master)
      source.start(at, stroke * 0.41, 0.22)
      hit(stroke ? 131 : 155, near * 0.085, 0.17, 0.52)
    } else {
      const hz = stroke === 2 ? 1186 : 1341
      hit(hz, 0.018 * near, 0.37, 0.999)
      hit(hz * 2.44, 0.008 * near, 0.115, 1)
    }
    delay = [0.47, 2.13, 0.164, 7.6][stroke] + Math.random() * 0.09
    stroke = (stroke + 1) % 4
  }
}
