import type { parts, Point } from './geometry.ts'

// A separate sequence keeps every trunk, flower and roof in its original place.
// Short pairs of leaves grow from the contour of each solid crown. They are
// batched with the village so they also appear in the water.
export function sprigs(p: ReturnType<typeof parts>) {
  let seed = 6039
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  return (x: number, y: number, z: number, r: number, h: number, ink: number, cone = false) => {
    p.coat('leaf')
    const count = Math.ceil(12 + 8 * r * h)
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + rand() * 0.56
      const dx = Math.cos(a),
        dz = Math.sin(a)
      const u = 0.23 + 0.74 * rand()
      const reach = cone ? Math.min(0.95, (1 - u) * 1.64) : Math.sqrt(1 - (2 * u - 1) ** 2) * 0.935
      const base: Point = [
        x + r * (reach * dx - 0.13 * u * u),
        y + h * u,
        z + r * (reach * dz + 0.09 * u * u),
      ]
      const length = (0.18 + 0.17 * rand()) * Math.min(1.43, r + 0.41)
      const sun = 0.68 + 0.65 * u - 0.26 * dx + 0.14 * dz
      const color = u + rand() * 0.45 > 1.06 ? (h > 4 * r ? 0x368664 : 0x9dc647) : ink
      for (const side of [-1, 1]) {
        const out = length * (0.61 + 0.34 * rand())
        const tip: Point = [
          base[0] + out * (dx - 0.57 * side * dz),
          base[1] + length * (u + rand() - 0.55),
          base[2] + out * (dz + 0.57 * side * dx),
        ]
        const edge = (s: number): Point => [
          (base[0] + tip[0]) * 0.5 - s * length * 0.29 * dz,
          (base[1] + tip[1]) * 0.5 + length * (0.21 * s - 0.04),
          (base[2] + tip[2]) * 0.5 + s * length * 0.29 * dx,
        ]
        p.quad(base, edge(-1), tip, edge(1), color, sun * (0.76 + 0.46 * rand()))
      }
    }
  }
}
