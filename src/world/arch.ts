import { archReef } from './waters.ts'
import type { Flight } from './flight.ts'

// The arch spans local X. Signed depth is positive on the strait side.
const { x, z, angle } = archReef
const sin = Math.sin(angle),
  cos = Math.cos(angle)
export const depth = (p: { x: number; z: number }) => (p.x - x) * sin + (p.z - z) * cos
export const lateral = (p: { x: number; z: number }) => (p.x - x) * cos - (p.z - z) * sin
export function archPoint(d: number, side = 0) {
  return { x: x + sin * d + cos * side, z: z + cos * d - sin * side }
}
export const gate = { ...archPoint(0), height: 4.2, name: '回声石门', radius: 6 }
export const approachPoint = { ...archPoint(74), height: 6, name: '回声石门', radius: 14 }
export const inbound = -angle
export function alignGate(f: Flight) {
  const s = depth(f),
    u = lateral(f)
  const direction = Math.sign(s)
  const closeSpeed = direction * Math.cos(f.heading - inbound)
  if (
    Math.abs(s) < 58 &&
    Math.abs(s) > 12 &&
    f.y < 14 &&
    closeSpeed > 0.76 &&
    Math.abs(u) < Math.abs(s) * 0.4 + 1.6 &&
    Math.abs(u + (Math.sin(f.heading - inbound) * Math.abs(s)) / closeSpeed) < 9
  )
    f.passage = direction
}
// Near the piers the crosswind centres the wings. Outside the mouth the
// pilot can peel away. Require entry, crossing and exit in that order.
export function flyGate(f: Flight) {
  const s = depth(f) * f.passage,
    u = lateral(f)
  const limit = 1.1 + Math.max(0, Math.abs(s) - 8) * 0.38
  if (Math.abs(s) > 60 || (Math.abs(s) > 28 && Math.abs(u) > limit + 2)) {
    f.passage = 0
    f.inside = false
    return
  }
  const drift = u - Math.max(-limit, Math.min(u, limit))
  f.x -= drift * cos
  f.z += drift * sin
  f.y = Math.min(f.y, 5.6 + Math.max(0, Math.abs(s) - 6) * 0.48)
  if (s > 3 && s < 7 && f.y < 6.1) f.inside = true
  if (s < -5 && f.inside) {
    f.inside = false
    f.wind = 5.5
    f.passed = true
    if (f.course === 'arch') {
      f.mode = 'manual'
      f.course = 'bay'
    }
  }
}
