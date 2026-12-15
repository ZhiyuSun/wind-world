// A moving wall of water under the last piano notes. Mix into the viewer's
// score once, so a seek into the splash finds the same droplets every time.
import { impactTime } from '../world/lookout.ts'

export function landing(left: Float32Array, right: Float32Array, rate: number) {
  let seed = 9148
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  const first = Math.round(impactTime * rate)
  let bass = 0,
    pool = 0,
    foam = 0
  for (let i = first; i < Math.min(left.length, first + 2.1 * rate); i++) {
    const t = (i - first) / rate
    const n = random()
    bass += 0.039 * (n - bass)
    pool += 0.16 * (n - pool)
    foam += 0.56 * (n - foam)
    const impact = Math.min(1, t * 9) ** 2 * Math.exp(-3.1 * t)
    const spray = Math.max(0, Math.min(1, (t - 0.13) * 5)) * Math.exp(-2.4 * (t - 0.18))
    const recede = Math.min(1, (2.1 - t) * 4)
    const wave = impact * (0.73 * bass + 0.17 * pool) + spray * 0.064 * (foam - pool)
    left[i] += recede * (wave * (1.1 - 0.27 * t) + spray * 0.009 * random())
    right[i] += recede * (wave * (0.89 + 0.27 * t) + spray * 0.009 * random())
  }
}
