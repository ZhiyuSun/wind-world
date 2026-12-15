// The fin touches first, then the body folds under half a second later.
// Put the weight under the visible wave, leaving the earlier spray light.
import { impactTime } from '../world/lookout.ts'

export const bodyContact = impactTime + 0.5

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
  for (let i = first; i < Math.min(left.length, first + 2.75 * rate); i++) {
    const t = (i - first) / rate
    const n = random()
    bass += 0.031 * (n - bass)
    pool += 0.16 * (n - pool)
    foam += 0.56 * (n - foam)
    const fin = Math.min(1, t * 4) * Math.exp(-3.1 * t)
    const hit = Math.max(0, t - (bodyContact - impactTime) + 0.096)
    const weight = Math.min(1, hit * 10.4) ** 2 * Math.exp(-3.6 * (hit - 0.096))
    const spray = Math.max(0, Math.min(1, (hit - 0.12) * 3.1)) * Math.exp(-2.05 * (hit - 0.32))
    const recede = Math.min(1, (2.75 - t) * 4)
    const wave =
      weight * (0.9 * bass + 0.15 * pool) +
      fin * 0.058 * pool +
      (spray * 0.059 + fin * 0.031) * (foam - pool)
    left[i] += recede * (wave * (1.1 - 0.25 * hit) + spray * 0.008 * random())
    right[i] += recede * (wave * (0.89 + 0.25 * hit) + spray * 0.008 * random())
  }
}
