// Shared by flight, the island model and the journal's return view.
export const islet = { name: '风铃屿', x: 94, z: -637, height: 17, radius: 54 }
export const mooring = { x: 8, y: 9.45, z: 5 }
export function kiteX(t: number) {
  return 11 + 2.7 * Math.sin(t * 0.47) + 1.3 * Math.sin(t * 0.93)
}
export function kiteY(t: number) {
  return 30 + 1.4 * Math.sin(t * 0.61) + 0.45 * Math.sin(t * 1.7)
}
export const kiteZ = -6

// On a close pass, the tether bows away from the approaching wing.
export function gust(age: number) {
  if (age <= 0 || age >= 5) return 0
  const u = Math.min(1, age / 0.94)
  return u * u * (3 - 2 * u) * Math.sin(Math.PI * (0.5 + (0.5 * Math.max(0, age - 1)) / 4)) ** 2
}
