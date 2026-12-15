// A private pilot runs only in the shot viewer. Keep the full flight model
// (including the pier, the updraft and the white wing's response to Shift).
import { MathUtils } from 'three'
import { createFlight, enterFlight, launchNear, advanceFlight, navigate } from './flight.ts'
import { preludeSeconds } from './prelude.ts'

export const scenes = [
  { start: 0, key: 'night', title: '守夜的灯' },
  { start: 4, key: 'sail', title: '晨帆' },
  { start: 8, key: 'bench', title: '午睡长椅' },
  { start: 12, key: 'pier', title: '飞越栈桥' },
  { start: 16, key: 'gate', title: '回声石门' },
  { start: 20, key: 'whale', title: '鲸息海峡' },
  { start: 26, key: 'sky', title: '云上邮船' },
  { start: 34, key: 'pair', title: '并肩飞行' },
  { start: 40, key: 'dusk', title: '海的尽头' },
] as const
export const lengthSeconds = 2 * preludeSeconds
const breachDelay = 0.63
export const impactTime = scenes.find((s) => s.key === 'whale')!.start + breachDelay + 2.55

export function locate(seconds: number) {
  const time = Number.isFinite(seconds) ? Math.min(lengthSeconds, Math.max(0, seconds)) : 0
  let index = 0
  while (index + 1 < scenes.length && time >= scenes[index + 1].start) index++
  const { start, key, title } = scenes[index]
  const end = scenes[index + 1]?.start ?? lengthSeconds
  return { time, index, start, end, key, title, age: time - start }
}

export function scoutFlight() {
  const pilot = createFlight()
  let current = ''
  let steps = 0
  let heading = 0
  return (seconds: number, still = false) => {
    const { index, start, end, key, age } = locate(seconds)
    const u = still ? (end - start) * 0.5 : age
    const flightTime =
      key === 'gate'
        ? 4.65 + u
        : key === 'sky'
          ? 10.25 + u * 1.6
          : key === 'pair' || key === 'dusk'
            ? 10.55 + start - 34 + u
            : key === 'pier'
              ? 1.7 + u
              : 0
    // Replay a fixed number of physics steps. Seeking backwards, a slow GPU
    // and a 120 Hz display must all give the same pose and chase direction.
    const target = Math.round(flightTime * 90)
    const paired = key === 'pair' || key === 'dusk'
    const route = paired ? 'pair' : key
    if (current !== route || target < steps) {
      current = route
      steps = 0
      Object.assign(pilot, createFlight())
      if (key === 'gate') launchNear(pilot, 'arch')
      if (key === 'sky' || key === 'pier' || paired) enterFlight(pilot)
      // The cut ends while they are still travelling together. Skip only
      // the encounter timeout on this private pilot, including direct seeks.
      if (paired) pilot.companion.holdFormation = true
      if (key === 'sky') {
        navigate(pilot, 'sky')
        // Preserve the original approach and its timing in the score.
        pilot.skyApproach = 'direct'
      }
      heading = pilot.clock >= 5 ? pilot.heading : 0
    }
    while (steps < target) {
      advanceFlight(pilot, 1 / 90, 0, 0, paired && steps >= 13 * 90 && steps < 16.55 * 90)
      const difference = pilot.heading - heading
      heading += Math.atan2(Math.sin(difference), Math.cos(difference)) * (1 - Math.exp(-6.4 / 90))
      steps++
    }
    let hour = 12,
      worldTime = pilot.clock,
      film = -1
    switch (key) {
      case 'night':
        hour = 22
        worldTime = u
        break
      case 'sail':
        // Carry the night push through the cut, then settle at the sail.
        worldTime = u * 1.45
        film = worldTime + 0.18 * u * (4 - u)
        hour = 6.85 + 0.14 * u
        break
      case 'bench':
        // Ease the lens to a near stop for the ear twitch and the paper rustle.
        // Keep the breeze, cat and shadows on their original clock.
        worldTime = 6.22 + u * 1.43
        film = worldTime + 0.079 * u * u * (4 - u)
        break
      case 'whale':
        worldTime = 16.2 + u
        pilot.breach = Math.max(0, u - breachDelay)
        hour = 15.55
        break
      case 'sky':
        hour = 15.9
        break
      case 'pair':
        hour = 17.25 + u * 0.021
        break
      case 'dusk':
        hour = 17.376 + 0.053 * u
        break
    }
    // Keep the final fourteen seconds on one clock, including jumps from the chapter rail.
    const at = start + u
    const shot = {
      heading,
      nightAge: key === 'night' ? u : undefined,
      lift: 1 - MathUtils.smootherstep(at, 34, 38),
      trails: 1 - MathUtils.smootherstep(at, 38, 43),
    }
    return { pilot, hour, worldTime, film, key, index, shot }
  }
}
