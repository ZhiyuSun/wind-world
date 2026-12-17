import { barSeconds } from '../world/prelude.ts'

// The paper plane takes the first bar of the score with it. The reply
// descends and settles on G, one octave below the last shot.
export const phrases = {
  takeoff: [
    [0, 62],
    [1, 67],
    [2, 69],
    [4, 71],
  ],
  reply: [
    [0, 71],
    [1, 69],
    [2, 62],
    [4, 55],
  ],
}
export function paperPhrase(ctx: AudioContext, output: GainNode) {
  let last: GainNode | undefined
  function release() {
    last?.gain.setTargetAtTime(0, ctx.currentTime, 0.09)
    last = undefined
  }
  function play(kind: keyof typeof phrases) {
    release()
    const bus = ctx.createGain()
    bus.connect(output)
    last = bus
    const at = ctx.currentTime + (kind === 'reply' ? 0.31 : 0.12)
    for (const [beat, key] of phrases[kind]) {
      const t = at + (beat * barSeconds) / 6
      const hz = 440 * 2 ** ((key - 69) / 12)
      const strength = (kind === 'reply' ? 0.062 : 0.086) * (beat === 1 ? 0.75 : 1)
      for (const [partial, weight, life] of [
        [1, 1, 2.82],
        [1.002, 0.28, 2.35],
        [2.003, 0.29, 1.41],
        [3.012, 0.11, 0.62],
      ]) {
        const osc = ctx.createOscillator(),
          env = ctx.createGain()
        osc.frequency.value = hz * partial
        const end = t + life * (beat === 4 ? 1.32 : 1)
        env.gain.setValueAtTime(0, t)
        env.gain.linearRampToValueAtTime(strength * weight, t + 0.012)
        env.gain.exponentialRampToValueAtTime(0.00001, end)
        osc.connect(env).connect(bus)
        osc.start(t)
        osc.stop(end + 0.02)
      }
    }
  }
  return { play, release }
}
