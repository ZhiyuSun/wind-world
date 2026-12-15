import { barSeconds, preludeSeconds } from '../world/prelude.ts'

// 把星期三折成飞机 · The first four pitches return in the high register
// over the town, then the piano alone takes them home.
export const harmony = [
  [43, 50, 59, 62, 69],
  [42, 50, 57, 62, 66],
  [40, 47, 55, 59, 66],
  [38, 45, 54, 59, 62],
  [36, 43, 52, 55, 62],
  [38, 45, 54, 60, 64],
  [43, 50, 59, 62, 69],
  [42, 49, 57, 62, 66],
  [40, 47, 55, 59, 66],
  [36, 43, 52, 55, 62],
  [38, 45, 55, 57, 62],
  [43, 50, 59, 62, 67],
]
// Eighth-note offsets, MIDI key and sounding length.
export const song = [
  [
    [1, 62, 1],
    [2, 67, 1],
    [3, 69, 2],
    [5, 71, 1],
  ],
  [
    [0, 74, 3.5],
    [4, 71, 1],
    [5, 69, 1],
  ],
  [
    [0, 67, 3],
    [3, 66, 1],
    [4, 64, 2],
  ],
  [
    [0, 62, 2],
    [2.5, 59, 0.5],
    [3, 62, 3],
  ],
  [
    [0, 64, 2],
    [2, 67, 1],
    [3, 72, 2],
    [5, 71, 1],
  ],
  [
    [0, 69, 2.5],
    [3, 66, 1.5],
    [4.5, 67, 0.5],
    [5, 69, 1],
  ],
  [
    [0, 71, 3],
    [3, 74, 1],
    [4, 79, 1],
    [5, 81, 1],
  ],
  [
    [0, 83, 3.5],
    [4, 81, 1],
    [5, 78, 1],
  ],
  [
    [0, 79, 3],
    [3, 76, 1.5],
    [4.5, 74, 1.5],
  ],
  [
    [0, 72, 2],
    [2, 71, 1],
    [3, 67, 2],
    [5, 64, 1],
  ],
  [
    [0, 62, 2],
    [2, 67, 1],
    [3, 69, 1.5],
    [4.5, 66, 1.5],
  ],
  [[0, 67, 5]],
]
// The reply starts a register lower, leaving the first bar almost empty.
// The high voice answers the old D–G–A–B phrase as the planes draw away.
export const reprise = [
  [[3, 50, 2.5]],
  [
    [0, 55, 1.5],
    [2, 57, 1],
    [3, 59, 3],
  ],
  [
    [0, 62, 4],
    [5, 59, 1],
  ],
  [
    [0, 57, 2],
    [3, 54, 2],
    [5, 57, 1],
  ],
  [
    [0, 55, 3],
    [3, 64, 2],
    [5, 62, 1],
  ],
  [
    [0, 60, 2],
    [2, 57, 1],
    [3, 62, 3],
  ],
  [
    [0, 67, 3],
    [3, 69, 1],
    [4, 71, 2],
  ],
  [
    [0, 74, 3],
    [3, 71, 2],
    [5, 69, 1],
  ],
  [
    [0, 67, 2],
    [2, 64, 1],
    [3, 62, 3],
  ],
  [
    [0, 64, 3],
    [3, 67, 3],
  ],
  [
    [0, 62, 2],
    [2, 67, 1],
    [3, 69, 1],
    [4, 71, 2],
  ],
  [[0, 67, 4]],
]
export const scoreRate = 24000
const tau = 2 * Math.PI

// Render once, independently of the frame rate. Each voice has its own
// decay and stereo position. No samples, network requests or audio worklets.
export function renderSummer(ending = false) {
  const count = scoreRate * preludeSeconds
  const left = new Float32Array(count),
    right = new Float32Array(count)
  const beat = barSeconds / 6
  const sine = new Float32Array(8192)
  for (let i = 0; i < sine.length; i++) sine[i] = Math.sin((tau * i) / sine.length)
  const sin = (p: number) => sine[(p | 0) & 8191]
  function voice(
    at: number,
    key: number,
    length: number,
    volume: number,
    pan: number,
    kind: 'key' | 'bow' | 'air',
  ) {
    const start = Math.round(at * scoreRate)
    const pitch = (440 * 2 ** ((key - 69) / 12) * 8192) / scoreRate
    const piano = kind === 'key'
    const span = length + (piano ? 1.15 : 0.45)
    const size = Math.min(count - start, Math.floor(scoreRate * span))
    const l = volume * Math.sqrt(1 - pan),
      r = volume * Math.sqrt(1 + pan)
    const decay = Math.exp(-(1.2 + Math.max(0, key - 59) * 0.035) / scoreRate)
    const damp = Math.exp(-5.4 / scoreRate)
    let amplitude = 1,
      brightness = 1
    for (let n = 0; n < size; n++) {
      const t = n / scoreRate
      const x = n * pitch
      let sample
      if (piano) {
        const tone =
          sin(x) +
          0.29 * sin(x * 1.0019) +
          0.32 * amplitude * sin(x * 2.002) +
          brightness * (0.21 * sin(x * 3.008) + 0.12 * sin(x * 4.013) + 0.045 * sin(x * 6.04))
        sample = tone * amplitude * Math.min(1, t * 175) * Math.min(1, (span - t) / 1.15) ** 2
        amplitude *= decay
        brightness *= damp
      } else {
        const p = x + Math.min(1, t * 2.5) * 195 * sin(8192 * t * 5.1)
        const tone =
          kind === 'bow'
            ? 0.46 * (sin(p) + sin(x * 0.997) + sin(x * 1.003)) +
              0.2 * sin(p * 2) +
              0.11 * sin(p * 3) +
              0.05 * sin(p * 4)
            : sin(p) + 0.15 * sin(2 * p) + 0.065 * sin(3 * p)
        sample =
          tone *
          Math.min(1, t / (kind === 'bow' ? 0.53 : 0.125)) *
          Math.min(1, (span - t) / 0.47) *
          (0.86 + 0.14 * sin((4096 * t) / length))
      }
      left[start + n] += sample * l
      right[start + n] += sample * r
    }
  }
  for (const [i, chord] of harmony.entries()) {
    const base = i * barSeconds
    if (ending) {
      const notes = reprise[i]
      const swell = i < 6 ? 0.56 : i < 9 ? 1 : 0.67
      if (i > 0) {
        voice(base, chord[0], 1.85, 0.117 * swell, -0.3, 'key')
        voice(base + beat, chord[1], 1.5, 0.077 * swell, -0.16, 'key')
        voice(base + beat * 3, chord[3], 1.19, 0.058 * swell, 0.26, 'key')
      }
      if (i >= 3 && i < 10) {
        voice(base, chord[1], 2, 0.074 * swell, -0.35, 'bow')
        voice(base + 0.055, chord[2], 1.94, 0.062 * swell, 0.42, 'bow')
      }
      for (const [offset, key, length] of notes) {
        const at = base + offset * beat + 0.016
        voice(at, key, length * beat, i < 6 ? 0.145 : 0.169, 0.07, 'key')
        if (i >= 6 && i <= 8) voice(at + 0.035, key + 12, length * beat * 0.86, 0.061, 0.36, 'air')
      }
      continue
    }
    const level = i === 11 ? 0.66 : 1
    const order = i === 11 ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 2]
    for (const [j, k] of order.entries()) {
      const offset = i === 11 ? j * 0.044 : j * beat + (j === 2 || j === 5 ? 0.019 : 0)
      voice(
        base + offset,
        chord[k],
        j === 0 ? 1.75 : 0.89,
        level * (j === 0 ? 0.136 : j === 3 ? 0.086 : 0.062),
        -0.31 + k * 0.11,
        'key',
      )
    }
    if (i >= 2 && i < 11) {
      const swell = i >= 6 && i <= 8 ? 1 : 0.61
      voice(base, chord[1], 1.99, 0.064 * swell, -0.38, 'bow')
      voice(base + 0.06, chord[2], 1.93, 0.046 * swell, 0.46, 'bow')
    }
    for (const [j, [offset, key, duration]] of song[i].entries()) {
      const at = base + offset * beat + (j ? 0.016 : 0.005)
      const air = i >= 4 && i <= 8
      voice(at, key, beat * duration, air ? 0.116 : 0.195, 0.12, 'key')
      if (air) voice(at, key - 12, beat * duration * 0.91, 0.126, 0.23, 'air')
    }
  }
  let peak = 0
  for (let i = 0; i < count; i++) {
    if (i > 7127) {
      left[i] += 0.15 * right[i - 4289] + 0.11 * left[i - 7127]
      right[i] += 0.14 * left[i - 5011] + 0.1 * right[i - 6713]
    }
    const fade = Math.min(1, (count - i) / (scoreRate * 1.35)) ** 2
    left[i] *= fade
    right[i] *= fade
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
  }
  const gain = 0.61 / peak
  for (let i = 0; i < count; i++) {
    left[i] *= gain
    right[i] *= gain
  }
  return [left, right] as const
}

export function summerPlayer(ctx: AudioContext, master: GainNode) {
  const buffers = new Map<boolean, AudioBuffer>()
  let current: { source: AudioBufferSourceNode; gain: GainNode } | undefined
  function stop(leaveToBay = false) {
    if (!current) return
    const { source, gain } = current
    const now = ctx.currentTime
    // Skipping a film mid-chord gets a longer release than muting or pausing.
    if (gain.gain.cancelAndHoldAtTime) gain.gain.cancelAndHoldAtTime(now)
    else gain.gain.cancelScheduledValues(now)
    gain.gain.setTargetAtTime(0, now, leaveToBay ? 0.135 : 0.024)
    source.stop(now + (leaveToBay ? 0.86 : 0.14))
    current = undefined
  }
  function play(at: number, ending = false) {
    stop()
    if (at >= preludeSeconds) return
    let buffer = buffers.get(ending)
    if (!buffer) {
      const channels = renderSummer(ending)
      buffer = ctx.createBuffer(2, channels[0].length, scoreRate)
      channels.forEach((data, i) => buffer!.copyToChannel(data, i))
      buffers.set(ending, buffer)
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = buffer
    source.connect(gain).connect(master)
    gain.gain.setValueAtTime(0, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0.605, ctx.currentTime + 0.09)
    source.start(ctx.currentTime, at)
    current = { source, gain }
  }
  return { play, stop }
}
