// Small ensemble for the 48 s cut. All pitches are MIDI keys, times in seconds.
// The table is local to the render. No oscillators or effects run during playback.
import { scoreRate as rate } from './summer.ts'

export type Stereo = [Float32Array, Float32Array]
export function chamber([left, right]: Stereo) {
  const cycle = 16384
  const table = Float32Array.from({ length: cycle }, (_, i) => Math.sin((2 * Math.PI * i) / cycle))
  const sin = (x: number) => table[(x | 0) & (cycle - 1)]
  const pitch = (key: number) => (440 * 2 ** ((key - 69) / 12) * cycle) / rate

  function piano(at: number, key: number, hold: number, level: number, pan = -0.12) {
    const start = Math.round(at * rate),
      step = pitch(key)
    const l = level * Math.sqrt(1 - pan),
      r = level * Math.sqrt(1 + pan)
    const size = Math.min(left.length - start, Math.ceil((hold + 1.35) * rate))
    const decay = Math.exp(-(0.9 + Math.max(0, key - 54) * 0.039) / rate)
    const felt = Math.exp(-7.2 / rate)
    const touch = 0.46 + 5.4 * level
    // The two strings beat slowly. The short, stretched upper partials carry
    // the attack, leaving the soundboard ringing after the hammer lifts.
    let ring = 1,
      bright = 1
    for (let i = 0; i < size; i++) {
      const t = i / rate,
        p = i * step
      const tone =
        0.71 * sin(p) +
        0.32 * sin(1.0013 * p) +
        (0.31 * ring + 0.11 * bright) * sin(p * 2.0012) +
        touch *
          ((0.17 * ring + 0.19 * bright) * sin(p * 3.0058) +
            bright * (0.17 * sin(p * 4.014) + 0.085 * sin(p * 5.027) + 0.056 * sin(p * 7.08)))
      const damper = Math.min(1, (hold + 1.35 - t) / 1.35)
      const sample = tone * ring * Math.min(1, t * 235) * damper * damper
      left[start + i] += l * sample
      right[start + i] += r * sample
      ring *= decay
      bright *= felt
    }
  }

  // Long strokes share a breath but the two desks do not vibrate in sync.
  function sustain(
    at: number,
    key: number,
    hold: number,
    level: number,
    pan: number,
    flute = false,
  ) {
    const start = Math.round(at * rate),
      step = pitch(key)
    const l = level * Math.sqrt(1 - pan),
      r = level * Math.sqrt(1 + pan)
    const attack = flute ? 0.092 : Math.min(0.68, hold * 0.36)
    const tail = flute ? 0.18 : 0.54
    const size = Math.min(left.length - start, Math.ceil((hold + tail) * rate))
    const index = step * rate * (flute ? 0.000054 : 0.000092)
    const trill = (4.82 + (key % 7) * 0.09) * cycle
    for (let i = 0; i < size; i++) {
      const t = i / rate,
        phase = i * step
      const rise = Math.min(1, t / attack, (size - i) / (rate * tail))
      const envelope = rise * rise * (3 - 2 * rise) * (0.78 + 0.22 * sin((cycle * 0.48 * t) / hold))
      const p = phase + index * sin(t * trill) * Math.min(1, t * 3.6)
      const tone = flute
        ? sin(p) + 0.19 * sin(p * 2) + 0.08 * sin(p * 3) + 0.026 * sin(p * 5)
        : 0.62 * sin(p) +
          0.51 * sin(phase * 0.9981 + index * sin(t * cycle * 5.63 + key * 800)) +
          0.47 * sin(2 * p) +
          0.32 * sin(3 * phase * 1.0014) +
          0.17 * sin(p * 4) +
          0.12 * sin(phase * 4.996) +
          0.057 * sin(p * 7)
      const sample = tone * envelope
      left[start + i] += l * sample
      right[start + i] += r * sample
    }
  }
  return { piano, sustain }
}

// Four low-passed, cross-fed reflections. Render the room before adding the
// outdoor sounds so the piano's tail crosses the cut without echoing the surf.
export function room([l, r]: Stereo) {
  const a = new Float32Array(1093),
    b = new Float32Array(1429)
  const c = new Float32Array(1733),
    d = new Float32Array(1997)
  let v = 0,
    w = 0,
    x = 0,
    y = 0
  for (let i = 0; i < l.length; i++) {
    const j = i % a.length,
      k = i % b.length,
      m = i % c.length,
      n = i % d.length
    v += 0.48 * (a[j] - v)
    w += 0.46 * (b[k] - w)
    x += 0.52 * (c[m] - x)
    y += 0.49 * (d[n] - y)
    const sum = 0.35 * (v + w + x + y)
    a[j] = l[i] + sum - 0.7 * v
    b[k] = r[i] + sum - 0.7 * w
    c[m] = l[i] + sum - 0.7 * x
    d[n] = -r[i] + sum - 0.7 * y
    l[i] += 0.105 * (v + y + 0.55 * w)
    r[i] += 0.105 * (w + x - 0.55 * v)
  }
}
