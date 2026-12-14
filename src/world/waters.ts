// One rock garden per offshore cell. Rendering and clearance use the same
// integer coordinates, including on the negative side of both axes.
export const spacing = 210
export function reefAt(i: number, j: number) {
  const hash = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0
  const x = spacing * i + (hash % 97) - 48
  const z = spacing * j + ((hash >>> 9) % 97) - 48
  const scale = 0.54 + ((hash >>> 17) % 85) / 100
  const present = Math.hypot(x, z + 34) > 225 && Math.hypot(x - 77, z + 446) > 100
  return { x, z, scale, present, angle: ((hash % 360) * Math.PI) / 180 }
}
