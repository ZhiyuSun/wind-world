// One reef per offshore cell. Rendering and clearance use the same
// integer coordinates, including on the negative side of both axes.
export const spacing = 210
export const archReef = { x: 157, z: -482, scale: 1.28, angle: -0.94, present: true, kind: 0 }
export function reefAt(i: number, j: number) {
  if (i === 1 && j === -2) return archReef
  const hash = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0
  const x = spacing * i + (hash % 97) - 48
  const z = spacing * j + ((hash >>> 9) % 97) - 48
  const scale = 0.54 + ((hash >>> 17) % 85) / 100
  const present = Math.hypot(x, z + 34) > 225 && Math.hypot(x - 77, z + 446) > 100
  const kind = (hash ^ (hash >>> 9) ^ (hash >>> 19)) & 3
  return { x, z, scale, present, kind, angle: ((hash % 360) * Math.PI) / 180 }
}
