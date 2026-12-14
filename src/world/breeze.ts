// Metres, seconds. Each column sits over a patch of rough water. Returning
// to the same water always finds the same current, even after a long flight.
export const columns = [
  { x: 22, z: -115, radius: 29, strength: 1 },
  { x: -108, z: -244, radius: 34, strength: 1.12 },
] as const
export const spanX = 420,
  spanZ = 840
export const east = 0.8,
  south = 0.6
export const local = (delta: number, span: number) => delta - span * Math.round(delta / span)
export function swell(x: number, z: number, time: number) {
  const phase = (x * east + z * south) * 0.32 - time * 2.52
  return (
    0.62 +
    0.26 * Math.sin(phase + 0.61 * Math.sin(0.25 * z - 0.8 * time)) +
    0.12 * Math.sin(0.53 * phase + 1.2)
  )
}
export function liftAt(x: number, y: number, z: number, t: number) {
  if (y >= 142) return 0
  for (const col of columns) {
    const dx = local(x - col.x, spanX),
      dz = local(z - col.z, spanZ)
    const r2 = (dx * dx + dz * dz) / (col.radius * col.radius)
    if (r2 >= 1) continue
    const taper = Math.min(1, (142 - y) / 41)
    return col.strength * (1 - r2) ** 2 * (0.87 + 0.18 * swell(x, z, t)) * taper
  }
  return 0
}
const startX = 34,
  startZ = -57
export const windStart = {
  x: startX,
  y: 8.5,
  z: startZ,
  heading: Math.atan2(columns[0].x - startX, startZ - columns[0].z),
}

// Use unwrapped local positions for rendering. The nearest copy changes only
// when both copies are beyond the visible range of the circling birds.
export function centerX(i: number, x: number) {
  return x - local(x - columns[i].x, spanX)
}
export function centerZ(i: number, z: number) {
  return z - local(z - columns[i].z, spanZ)
}
