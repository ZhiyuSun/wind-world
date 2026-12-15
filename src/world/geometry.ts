import {
  BufferGeometry,
  Color,
  DoubleSide,
  BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from 'three'

export type Point = [number, number, number]

// Optional surface IDs let a single draw keep local finishes and moving tips.
// Unmarked batches do not allocate an extra attribute.
export const surface = {
  plain: 0,
  grass: 1,
  lime: 2,
  clay: 3,
  timber: 4,
  leaf: 5,
  stone: 6,
  crown: 7,
  masonry: 8,
} as const
type Finish = keyof typeof surface

// Batch coloured parts into a single mesh. Vertex colours encode light and contact shadows.
export function parts() {
  // Most batches are tiny, while each village has hundreds of thousands
  // of vertices. Grow in triangle-sized blocks and convert to float once.
  let vertices = new Float32Array(9 * 32)
  let colors = new Float32Array(vertices.length)
  let offset = 0
  const layers: [number, number][] = []
  function coat(name: Finish) {
    layers.push([offset / 3, surface[name]])
  }
  const palette = new Map<number, Color>()
  function tri(a: Point, b: Point, c: Point, ink: number, light = 1) {
    if (offset === vertices.length) {
      const next = new Float32Array(offset * 2)
      const tint = new Float32Array(next.length)
      next.set(vertices)
      tint.set(colors)
      vertices = next
      colors = tint
    }
    let color = palette.get(ink)
    if (!color) {
      color = new Color(ink)
      palette.set(ink, color)
    }
    const r = color.r * light,
      g = color.g * light,
      blue = color.b * light
    for (let i = 0; i < 3; i++) {
      const point = i === 0 ? a : i === 1 ? b : c
      vertices[offset] = point[0]
      vertices[offset + 1] = point[1]
      vertices[offset + 2] = point[2]
      colors[offset] = r
      colors[offset + 1] = g
      colors[offset + 2] = blue
      offset += 3
    }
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
    let left = at(a, 0),
      right = at(b, 0)
    for (let i = 0; i < 6; i++) {
      const s = (i * Math.PI) / 3,
        e = s + Math.PI / 3
      const nextLeft = at(a, e),
        nextRight = at(b, e)
      quad(left, nextLeft, nextRight, right, ink, 0.81 + 0.23 * Math.cos(s))
      left = nextLeft
      right = nextRight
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
    g.setAttribute('position', new BufferAttribute(vertices.slice(0, offset), 3))
    g.setAttribute('color', new BufferAttribute(colors.slice(0, offset), 3))
    if (layers.length) {
      const ids = new Uint8Array(offset / 3)
      layers.forEach(([i, kind], n) => ids.fill(kind, i, layers[n + 1]?.[0]))
      g.setAttribute('surfaceId', new BufferAttribute(ids, 1))
    }
    return new Mesh(g, new MeshBasicMaterial({ side: DoubleSide, vertexColors: true }))
  }
  return { tri, quad, beam, box, coat, finish }
}
