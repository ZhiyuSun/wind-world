// Twelve bars of 6/8. A shot lasts three bars. Keep this clock separate
// from both the pilot and the six-minute day, including after a tab switch.
export const barSeconds = 2
export const shotSeconds = 3 * barSeconds
export const preludeSeconds = 4 * shotSeconds

export function shotAt(seconds: number) {
  return Math.min(3, Math.floor(Math.max(0, seconds) / shotSeconds))
}

export function shotTime(seconds: number, still = false) {
  const index = shotAt(seconds)
  return still ? 0.5 : Math.min(1, Math.max(0, seconds / shotSeconds - index))
}

export function preludeHour(seconds: number, still = false) {
  const u = shotTime(seconds, still)
  switch (shotAt(seconds)) {
    case 0:
      return 6.72 + u * 0.42
    case 1:
      return 12.4 + u * 0.1
    case 2:
      return 17.19 + u * 0.39
    default:
      return 17 + 40 / 60
  }
}

export function preludeClock() {
  let start = 0,
    held = 0,
    playing = false
  return {
    get running() {
      return playing
    },
    time(now: number) {
      return Math.min(preludeSeconds, held + (playing ? Math.max(0, now - start) / 1000 : 0))
    },
    set(now: number, running: boolean) {
      held = this.time(now)
      start = now
      playing = running
    },
    reset(now: number) {
      held = 0
      start = now
      playing = true
    },
  }
}
