import { Vector3, type PerspectiveCamera } from 'three'
import { bench } from './bench.ts'
import { hullX, hullZ, passage } from './homeward.ts'
import type { Flight } from './flight.ts'

export type LetterPlace = 'bench' | 'wing' | 'boat'
const key = 'wind-world.unsent.xiaoman.v1'
export const travelTime = 1.38
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>

// Separate from the letter to the player's younger self. A flight can end
// at any point without putting the letter back or completing the errand.
export function unsent(storage: StoragePort) {
  let place: LetterPlace = 'bench'
  let temporary = false
  function load() {
    if (temporary) return
    try {
      const saved = storage.getItem(key)
      if (saved === 'boat' || (place === 'bench' && saved === 'wing')) place = saved
    } catch {
      temporary = true
    }
  }
  load()
  function move(from: LetterPlace, to: LetterPlace) {
    load()
    if (place !== from) return false
    place = to
    try {
      storage.setItem(key, place)
      temporary = false
    } catch {
      temporary = true
    }
    return true
  }
  return {
    get place() {
      return place
    },
    get temporary() {
      return temporary
    },
    changed: (k: string | null) => k === key,
    load,
    take: () => move('bench', 'wing'),
    deliver: () => move('wing', 'boat'),
  }
}

const point = new Vector3()
function inFrame(camera: PerspectiveCamera, x: number, y: number, z: number) {
  point.set(x, y, z).project(camera)
  return point.z > 0 && point.z < 1 && Math.abs(point.x) < 0.83 && Math.abs(point.y) < 0.69
}
export function seesSeat(f: Flight, camera: PerspectiveCamera) {
  return (
    f.mode !== 'ready' &&
    Math.hypot(f.x - bench.x, f.y - 6, f.z - bench.z) < 5 &&
    inFrame(camera, bench.x - 0.54, 6, bench.z)
  )
}
// An actual pass by the cutter. The time slider or a postcard alone
// cannot deliver a letter. Both manual and assisted pilots can reach it.
export function meetsBoat(f: Flight, hour: number, camera: PerspectiveCamera) {
  if (f.mode === 'ready' || f.benchRun || f.speed < 0.2) return false
  const d = passage(hour)
  if (d > 0.12) return false
  const x = hullX(d),
    z = hullZ(d)
  return Math.hypot(f.x - x, f.y - 2, f.z - z) < 14 && inFrame(camera, x, 2, z)
}
