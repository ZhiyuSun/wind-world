import { depth } from '../world/arch.ts'
import { lengthSeconds, scoutFlight } from '../world/lookout.ts'
import { landing } from './landing.ts'
import { scoreRate as rate } from './summer.ts'
import type { Stereo } from './chamber.ts'

const frames = 60
// Sample the actual route, never the player's flight. The camera can then
// skip frames or jump into the middle of a bell decay without losing a cue.
export function traceCoast() {
  const scout = scoutFlight()
  const speed = new Float32Array(lengthSeconds * frames + 1)
  const cues = { bell: Infinity, gate: Infinity, cloud: Infinity, mail: Infinity, wing: Infinity }
  for (let i = 0; i < speed.length; i++) {
    const t = i / frames
    const { pilot: p, key } = scout(t)
    if (key === 'pier' && p.bellAge >= 0) cues.bell = Math.min(cues.bell, t)
    if (key === 'gate' && depth(p) <= 0) cues.gate = Math.min(cues.gate, t)
    if (key === 'sky' && p.clouds) cues.cloud = Math.min(cues.cloud, t)
    if (key === 'sky' && p.balloons) cues.mail = Math.min(cues.mail, t)
    if (key === 'pair' && p.companion.answerAt >= 0) cues.wing = Math.min(cues.wing, t)
    speed[i] = p.speed
  }
  return { speed, cues }
}

function bell([l, r]: Stereo, at: number) {
  // Same bronze as the pier bell. Let the two fundamentals beat on the left.
  for (const [freq, amp, fall] of [
    [392, 0.023, 1.6],
    [393.6, 0.017, 1.9],
    [782, 0.014, 2.35],
    [1037, 0.009, 3.7],
    [1581, 0.006, 5],
    [2085, 0.0027, 8],
  ]) {
    const start = Math.round(rate * at)
    for (let i = 0; i < rate * 3 && start + i + 19 < l.length; i++) {
      const t = i / rate
      const v =
        1.48 *
        amp *
        Math.min(1, t * 270, (3 - t) * 4) *
        Math.exp(-fall * t) *
        Math.sin(t * 2 * Math.PI * freq)
      l[start + i] += v
      r[start + i + 19] += v * 0.64
    }
  }
}

function tide(t: number, start: number, crest: number, end: number) {
  // A missing event has an infinite cue time. Skip its envelope entirely.
  if (t <= start || t >= end || !Number.isFinite(crest)) return 0
  const s = Math.min((t - start) / (crest - start), (end - t) / (end - crest))
  return s * s * (3 - 2 * s)
}

export function coast(stereo: Stereo, { speed, cues }: ReturnType<typeof traceCoast>) {
  const [left, right] = stereo
  landing(left, right, rate)
  bell(stereo, cues.bell + 0.115)
  // Air and water have separate colours. Render gains at the physics sampling
  // cadence and filter between them, even at a hard picture cut.
  let seed = 74297,
    sea = 0,
    air = 0,
    airSide = 0,
    foam = 0,
    surf = 0,
    side = 0,
    wind = 0
  let previous = 0,
    rustle = 0,
    paper = 0,
    stone = 0
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return seed / 2147483648
  }
  const block = rate / frames
  for (let f = 0; f < speed.length - 1; f++) {
    const t = f / frames
    const waves =
      0.43 +
      0.6 * tide(t, -1, 0.82, 3.62) +
      0.85 * tide(t, 2.45, 4.47, 7.53) +
      0.34 * tide(t, 6.49, 7.56, 9.49) +
      0.42 * tide(t, 11.1, 12.9, 15.9) +
      0.74 * tide(t, 15.5, 17.85, 20.6) +
      1.1 * tide(t, 20.26, 21.43, 22.61) +
      0.86 * tide(t, 23.36, 23.96, 26.7)
    const wash =
      waves * (1 - 0.75 * tide(t, 7.38, 9.8, 12.48)) * Math.min(1, Math.max(0, 26.7 - t)) +
      0.43 * tide(t, 40.4, 45.22, 48.86)
    const arch = tide(t, cues.gate - 1.14, cues.gate, cues.gate + 1.16)
    const breeze =
      (0.09 +
        0.055 * speed[f] +
        0.38 * tide(t, 10.92, 12.14, 13.55) +
        arch * 0.61 +
        0.28 * tide(t, 25.28, 26.52, cues.cloud + 0.48)) *
      (1 - tide(Math.min(44, t), 38.8, 44, 48))
    // Two folds close to the lens. A lighter pair answers from the right.
    const leaf = tide(t, 11.26, 11.33, 11.49) + 0.52 * tide(t, 11.48, 11.53, 11.69)
    const reply =
      tide(t, cues.wing + 0.07, cues.wing + 0.16, cues.wing + 0.31) +
      0.65 * tide(t, cues.wing + 0.96, cues.wing + 1.06, cues.wing + 1.18)
    const texture = 0.01 * leaf + 0.005 * reply
    for (let i = f * block; i < (f + 1) * block; i++) {
      surf += 0.00038 * (wash - surf)
      wind += 0.00043 * (breeze - wind)
      stone += 0.001 * (arch - stone)
      paper += 0.006 * (texture - paper)
      const n = noise(),
        m = noise(),
        a = noise()
      sea += 0.057 * (n - sea)
      foam += 0.32 * (n - foam)
      side += 0.18 * (m - side)
      air += 0.021 * (a - air)
      airSide += 0.039 * (m - airSide)
      rustle += 0.65 * (a - rustle)
      const water = (0.081 * sea + 0.017 * foam) * surf
      const low = (0.145 * air + 0.048 * airSide) * wind
      const stereoAir = airSide * wind * 0.04
      const fold = paper * (rustle - previous * 0.43) * (0.9 + 0.61 * n)
      previous = rustle
      const mid = water + low + fold
      const spread = side * 0.044 * surf + stereoAir + fold * (t < 20 ? 0.33 : -0.53)
      left[i] += mid + spread
      right[i] += mid - spread
      // The narrow throat reflects the passing plane on opposite walls.
      if (stone > 0.001) {
        left[i] += 0.21 * stone * right[i - 821]
        right[i] += 0.19 * stone * left[i - 1259]
      }
    }
  }
}
