import type { Essay } from './wednesday.ts'
import type { Flight } from './flight.ts'
import { shotAt, shotSeconds, shotTime } from './prelude.ts'

// The last six bars are a single take. The camera lets the paper get ahead.
export const departure = 2 * shotSeconds

export function closingLine(scene: Essay['scene']) {
  return {
    wave: '下个星期三，我还给你摇两下翅膀。',
    pair: '下次我把望远镜倒过来，就装得下我们俩了。',
    window: '下次也敲两下。我听得出来。',
    whale: '蓝铅笔给你留了一支。下次你来画海。',
    bell: '下次钟一响，咱们就从栈桥这头跑。',
    sea: '下个星期三，还是这个钟点。',
  }[scene]
}

export function closingTime(t: number, still = false) {
  if (!still) return t
  return t < departure ? (shotAt(t) + 0.5) * shotSeconds : departure + 3
}

export function closingHour(t: number) {
  if (t < shotSeconds) return 21.25
  if (t < departure) return 15.25 + shotTime(t) * 0.6
  return 17.32 + ((t - departure) / 12) * 0.49
}

// This pilot belongs to the film alone. Neither an encounter nor a reply
// should get credited by watching a memory from the journal.
export function paperPath(f: Flight, t: number, scene: Essay['scene']) {
  const c = f.companion
  c.phase = 'waiting'
  if (t < departure) {
    f.x = -18
    f.y = 19
    f.z = 13
    f.heading = 0.38
    f.pitch = 0
    f.bank = -0.12
    return
  }
  const s = t - departure
  f.x = -13 + s * 0.95 + 2.7 * Math.sin(s * 0.61)
  f.z = 21 - s * 7.8
  f.y = 13.4 + 0.36 * s + 1.26 * Math.sin(s * 0.84)
  f.heading = Math.atan2(0.95 + 1.647 * Math.cos(s * 0.61), 7.8)
  f.pitch = Math.atan2(0.36 + 1.06 * Math.cos(s * 0.84), 7.8)
  f.bank = 0.23 * Math.sin(s * 0.61)
  if (scene !== 'pair' && scene !== 'wave') return
  c.phase = 'beside'
  c.age = s + 1
  c.x = f.x + 4.2 + 0.7 * Math.cos(s * 0.73)
  c.z = f.z - 1.6 + Math.sin(0.89 * s)
  c.y = f.y + 0.85 - 0.53 * Math.sin(s * 0.93)
  c.heading = f.heading
  c.pitch = f.pitch * 0.8
  const wave =
    scene === 'wave' && s > 2 && s < 4
      ? Math.sin(Math.PI * (s - 2) * 0.5) * Math.sin(2 * Math.PI * (s - 2))
      : 0
  c.bank = f.bank * 0.8 + 0.51 * wave
}
