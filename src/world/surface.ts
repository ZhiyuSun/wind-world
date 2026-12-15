import { BufferAttribute, Color, Vector3 } from 'three'
import { parts, type Point } from './geometry.ts'

type Sample = [Point, number, number?]
export const turn = Math.PI * 2

// Share the vertices inside each curved patch. Duplicate them at the boundaries
// so a stitched panel, a painted stripe or a lip can have a sharp colour break.
export function surface() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const palette = new Map<number, Color>()
  const details = parts()
  function patch(cols: number, rows: number, sample: (u: number, v: number) => Sample) {
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const [point, ink, light = 1] = sample(i / cols, j / rows)
        let rgb = palette.get(ink)
        if (!rgb) {
          rgb = new Color(ink)
          palette.set(ink, rgb)
        }
        const k = positions.length / 3
        positions.push(...point)
        colors.push(rgb.r * light, rgb.g * light, rgb.b * light)
        if (i && j) indices.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1)
      }
    }
  }
  function oval(center: Point, radii: Point, ink: number, light = 1, segments = 20) {
    patch(segments, segments / 2, (u, v) => {
      const h = Math.PI * (v - 0.5)
      const x = Math.sin(turn * u) * Math.cos(h),
        y = Math.sin(h),
        z = Math.cos(turn * u) * Math.cos(h)
      return [
        [center[0] + x * radii[0], center[1] + y * radii[1], center[2] + z * radii[2]],
        ink,
        light * (0.78 + 0.35 * y + 0.14 * z - 0.15 * x),
      ]
    })
  }
  // Parallel transport keeps the cross-section from flipping as a tangent
  // passes through vertical. Compute rings once when the scene is built.
  function sweep(
    steps: number,
    sides: number,
    path: (t: number) => Point,
    radius: (t: number) => number,
    color: (t: number) => number,
  ) {
    const up = new Vector3(0, 1, 0),
      across = new Vector3(),
      axis = new Vector3()
    patch(sides, steps, (u, t) => {
      if (u === 0) {
        axis
          .set(...path(Math.min(1, t + 0.001)))
          .sub(new Vector3(...path(Math.max(0, t - 0.001))))
          .normalize()
        if (Math.abs(axis.dot(up)) > 0.999) up.set(0, 0, 1)
        across.crossVectors(up, axis).normalize()
        up.crossVectors(axis, across).normalize()
      }
      const offset = across
        .clone()
        .multiplyScalar(Math.sin(turn * u))
        .addScaledVector(up, Math.cos(turn * u))
      const p = new Vector3(...path(t)).addScaledVector(offset, radius(t))
      return [p.toArray(), color(t), 0.8 + 0.31 * offset.y + 0.12 * offset.z - 0.12 * offset.x]
    })
  }
  function finish() {
    const flat = details.finish()
    const xyz = flat.geometry.getAttribute('position'),
      rgb = flat.geometry.getAttribute('color')
    for (let i = 0; i < xyz.count; i++) {
      indices.push(positions.length / 3)
      positions.push(xyz.getX(i), xyz.getY(i), xyz.getZ(i))
      colors.push(rgb.getX(i), rgb.getY(i), rgb.getZ(i))
    }
    const g = flat.geometry
    g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
    g.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
    g.setIndex(indices)
    return flat
  }
  return { ...details, patch, oval, sweep, finish }
}
