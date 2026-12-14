import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from 'three'

export type Point = [number, number, number]

// Batch coloured parts into a single mesh. Vertex colours encode light and contact shadows.
export function parts() {
  const vertices: number[] = []
  const colors: number[] = []
  function tri(a: Point, b: Point, c: Point, ink: number, light = 1) {
    const color = new Color(ink).multiplyScalar(light)
    vertices.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b)
  }
  function quad(a: Point, b: Point, c: Point, d: Point, ink: number, light = 1) {
    tri(a, b, c, ink, light)
    tri(a, c, d, ink, light)
  }
  function beam(a: Point, b: Point, radius: number, ink: number) {
    const axis = new Vector3(...b).sub(new Vector3(...a)).normalize()
    const basis = Math.abs(axis.y) > 0.91 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)
    const u = basis.cross(axis).normalize().multiplyScalar(radius)
    const v = axis.clone().cross(u)
    const at = (p: Point, t: number): Point =>
      new Vector3(...p).addScaledVector(u, Math.sin(t)).addScaledVector(v, Math.cos(t)).toArray()
    for (let i = 0; i < 6; i++) {
      const s = (i * Math.PI) / 3,
        e = s + Math.PI / 3
      quad(at(a, s), at(a, e), at(b, e), at(b, s), ink, 0.81 + 0.23 * Math.cos(s))
    }
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, ink: number) {
    const p = (u: number, v: number, t: number): Point => [
      x + (u * w) / 2,
      y + (v * h) / 2,
      z + (t * d) / 2,
    ]
    for (const s of [-1, 1]) {
      quad(p(-1, -1, s), p(1, -1, s), p(1, 1, s), p(-1, 1, s), ink, s === 1 ? 0.85 : 0.61)
      quad(p(s, -1, -1), p(s, -1, 1), p(s, 1, 1), p(s, 1, -1), ink, s === 1 ? 0.6 : 1)
      quad(p(1, s, 1), p(-1, s, 1), p(-1, s, -1), p(1, s, -1), ink, 1.08)
    }
  }
  function finish() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(vertices, 3))
    g.setAttribute('color', new Float32BufferAttribute(colors, 3))
    return new Mesh(g, new MeshBasicMaterial({ side: DoubleSide, vertexColors: true }))
  }
  return { tri, quad, beam, box, finish }
}
