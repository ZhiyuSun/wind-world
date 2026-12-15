import { bearing, excursions, route, type Flight } from './flight.ts'
import type { Letter } from './letters.ts'
import { previousPage } from './wednesday.ts'

// A bookmark is a way back into a real letter. It never awards a journal entry.
export function bookmark(letter: Letter | undefined, unfolded: boolean) {
  if (!letter) return
  if (!previousPage(letter)) return 'reply'
  return unfolded ? 'back' : 'front'
}

export const bookmarks = {
  reply: '给小时候的我回一句',
  front: '展开红纸飞机的作文',
  back: '作文背面 · 有声尾声',
}

export function welcomeFlight(f: Flight, first: boolean) {
  return (
    first &&
    (f.mode === 'intro' || f.mode === 'manual') &&
    f.course === 'bay' &&
    !f.benchRun &&
    !f.returning &&
    f.visited === 0 &&
    f.clock >= 4.1 &&
    f.clock < 9
  )
}

// Once the guide lets go, give the encounter a few seconds on the HUD
// before pointing back to the next letter landmark. Never lock the controls.
export function sightseeing(f: Flight) {
  if (f.course !== 'bay' || f.mode !== 'manual' || f.returning || f.benchRun) return
  const { sky, ocean } = excursions
  if (f.balloons && f.y > 99 && Math.hypot(f.x - sky.x, f.z - sky.z + 28) < 78) return 'sky'
  if (f.whales && f.y < 52 && Math.hypot(f.x - ocean.x, f.z - ocean.z) < ocean.radius)
    return 'ocean'
}

export function bayHint(f: Flight) {
  if (f.course !== 'bay' || f.homecoming || f.benchRun || f.returning) return
  if (f.mode === 'guide') {
    if (f.visited === 0) return '先朝白帆飞，拖动就能自己飞'
    if (f.visited === 1) return '风车在山坡上，拖动可随时接管'
    return f.nightReturn ? '窗里还亮着灯，信就在那里' : '绕过风车，去灯塔下收信'
  }
  if (f.mode !== 'manual') return
  if (f.companion.phase === 'joining') return '右边有架白纸飞机，点「慢飞」等它靠近'
  if (f.visited === 2 && f.y < 65) return '朝灯塔飞低一点，那里有一封你的信'
  if (
    f.visited === 1 &&
    f.y < 32 &&
    !f.whales &&
    !f.balloons &&
    !f.metGulls &&
    f.companion.phase === 'waiting'
  )
    return '靠近浪尖飞一会儿，海鸥会跟上来'
  if (f.visited || f.balloons || f.whales || f.clouds) return '想回海湾时，点「去收信」让风带路'
}

// A reflection on the lantern glass, strongest when the pilot faces the tower.
// Distance drives the glint so pausing or circling never starts a timer.
export function lanternGlint(f: Flight) {
  if (f.course !== 'bay' || f.visited !== 2 || f.benchRun || f.returning || f.y >= 65) return 0
  const tower = route[2]
  const distance = Math.hypot(f.x - tower.x, f.z - tower.z)
  const near = Math.max(0, 1 - Math.abs(distance - 84) / 52)
  const aligned = Math.max(0, Math.cos(bearing(f, tower)))
  return 0.75 * near * near * aligned ** 6
}
