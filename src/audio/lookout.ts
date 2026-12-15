import { barSeconds } from '../world/prelude.ts'
import { lengthSeconds } from '../world/lookout.ts'
import { bodyContact } from './landing.ts'
import { chamber, room, type Stereo } from './chamber.ts'
import { coast, traceCoast } from './coast.ts'
import { harmony, song, reprise, scoreRate } from './summer.ts'

const beat = barSeconds / 6
const dynamics = [
  0.79, 0.89, 0.93, 0.72, 0.72, 0.83, 1.03, 0.85, 0.95, 0.93, 0.83, 0.6, 0.71, 0.94, 1, 0.9, 0.87,
  0.88, 1, 1, 0.87, 0.81, 0.83, 0.77,
]

// 把星期三折成飞机 · 24 bars for the lookout. A piano to the left,
// a second voice to the right. Leave the last four notes to the piano.
export function renderLookout() {
  const size = scoreRate * lengthSeconds
  const mix: Stereo = [new Float32Array(size), new Float32Array(size)]
  const path = traceCoast()
  const { piano, sustain } = chamber(mix)
  const { wing, cloud, mail } = path.cues

  for (const [i, notes] of [...song, ...reprise].entries()) {
    const bar = i * barSeconds,
      chord = harmony[i % harmony.length]
    const strength = dynamics[i]
    for (const [offset, key, beats] of notes) {
      const accent = offset === 0 ? 1.03 : offset === 3 ? 1 : beats <= 1 ? 0.79 : 0.91
      const delay = i === 0 ? 0.16 * (1 - offset / 6) : i === 22 ? 0.022 * offset : 0
      const at = bar + offset * beat + delay + (offset === 0 ? 0.01 : 0.026)
      if ((i === 18 && offset > 0) || i === 19) continue
      piano(
        at,
        key,
        beat * beats,
        (key >= 78 ? 0.101 : 0.118) * strength * accent,
        i >= 17 && i <= 20 ? -0.29 : -0.09,
      )
    }
    // Sparse left hand at the bench and on the water. A rolling six starts
    // when the red plane leaves the pier and returns for the climb.
    if (i === 0 || i === 12 || i === 22) continue
    const roll = (i >= 6 && i <= 9) || (i >= 14 && i <= 16)
    piano(bar, chord[0], 1.85, 0.079 * strength, -0.34)
    if (i === 11 || i === 23) continue
    if (i !== 4 && i !== 13) piano(bar + beat + 0.01, chord[1], 1.22, 0.045 * strength, -0.18)
    if (roll) {
      piano(bar + 2 * beat + 0.026, chord[2], 0.95, 0.038 * strength, 0.09)
      piano(bar + 4 * beat + 0.02, chord[4], 0.76, 0.027 * strength, 0.21)
      piano(bar + 5 * beat, chord[2], 0.55, 0.028 * strength, 0.07)
    }
    if (i !== 10 && i !== 13) piano(bar + 3 * beat, chord[3], 0.96, 0.036 * strength, 0.16)
  }

  // Keep the D in the room across night/day, and again underneath the
  // whale's landing. The second phrase starts inside the spray.
  sustain(1.64, 50, 4.2, 0.032, -0.4)
  sustain(3.48, 59, 2.5, 0.028, 0.38)
  sustain(5.91, 54, 1.76, 0.02, 0.32)
  for (const i of [5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21]) {
    const bar = i * barSeconds,
      chord = harmony[i % harmony.length]
    const swell = i === 5 || i === 11 || i === 21 ? 0.58 : i >= 17 && i <= 20 ? 1.16 : 0.89
    sustain(bar - 0.31, chord[0], 2, 0.047 * swell, -0.35)
    sustain(bar - 0.18, chord[2], 1.95, 0.039 * swell, 0.43)
  }
  sustain(11.86, 71, 1.02, 0.043, 0.18, true)
  sustain(12.9, 74, 0.93, 0.042, 0.19, true)
  sustain(15.86, 71, 1.1, 0.036, 0.19, true)
  sustain(16.96, 67, 0.96, 0.038, 0.19, true)
  sustain(17.94, 60, 0.91, 0.029, -0.16, true)
  sustain(18.87, 59, 0.89, 0.025, 0.26, true)
  sustain(19.74, 57, 1.94, 0.036, 0.24)
  sustain(21.36, 62, bodyContact + 1.18 - 21.36, 0.047, 0.04)
  piano(24.52, 74, 1.62, 0.043, 0.32)
  sustain(cloud - 0.61, 66, 0.79, 0.026, -0.24)
  sustain(cloud - 0.36, 74, 1.97, 0.036, 0.32)
  sustain(mail - 1.2, 69, 1.24, 0.03, 0.38)
  piano(mail, 78, 1.28, 0.043, 0.4)
  piano(mail + beat, 81, 1.2, 0.036, 0.37)
  piano(mail + beat * 2, 86, 1.72, 0.034, 0.36)
  sustain(33.66, 62, 2.78, 0.041, 0.25)
  // The answering wing takes the lead in the next octave. Its final G
  // overlaps the piano as the lens starts to fall behind.
  for (const i of [6, 7, 8]) {
    for (const [offset, key, beats] of reprise[i]) {
      if (i === 6 && offset === 0) continue
      const at = wing + (i - 6) * barSeconds + (offset - 3) * beat
      sustain(at, key + 12, beats * beat * 0.91, i === 8 ? 0.04 : 0.075, 0.39, true)
      if (i !== 8) piano(at + 0.079, key, beats * beat, 0.064, -0.22)
    }
  }
  sustain(39.71, 71, 1.97, 0.031, 0.28)
  piano(46.072, 50, 1.72, 0.043, -0.22)
  piano(46.123, 59, 1.66, 0.029, 0.14)
  room(mix)
  coast(mix, path)
  for (const channel of mix) {
    for (let i = 0; i < size; i++) {
      const fade = Math.min(1, i / (scoreRate * 0.16), (size - 1 - i) / (scoreRate * 0.85))
      channel[i] *= 1.17 * fade * fade * (3 - 2 * fade)
    }
  }
  return mix
}
