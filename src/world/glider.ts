import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from 'three'
import { parts, type Point } from './geometry.ts'
import { type Flight } from './flight.ts'

function foldedPaper() {
  const { tri, quad, finish } = parts()
  const nose: Point = [0, 0.09, -1.97],
    tail: Point = [0, -0.41, 0.88]
  for (const side of [-1, 1]) {
    const root: Point = [side * 0.135, -0.04, 0.88]
    const tip: Point = [side * 1.64, 0.28, 1.29]
    const fold: Point = [side * 1.02, 0.19, 0.38]
    const center: Point = [side * 0.55, 0.056, 0.79]
    tri(nose, root, center, side === 1 ? 0xe62218 : 0xff5538)
    tri(nose, center, fold, side === 1 ? 0xf03921 : 0xff6c40)
    tri(fold, center, tip, side === 1 ? 0xfe4b28 : 0xff8952)
    tri(root, tip, center, 0xce2117)
    tri(root, nose, tail, side === 1 ? 0xa91818 : 0xb52518)
    quad(root, tip, [side * 1.61, 0.227, 1.29], [side * 0.14, -0.102, 0.88], 0xffd899)
    tri(nose, [side * 0.056, 0.012, 0.88], root, 0xffba76)
  }
  // A teacher's pencil mark on the top face of the left wing. Follow the
  // same triangular facet so the oval stays on the paper during rolls.
  const pencil = (a: number, radius: number): Point => {
    const u = 0.34 + 0.105 * Math.cos(a) * radius,
      v = 0.36 + 0.071 * Math.sin(a) * radius
    return [-0.55 * u - 1.02 * v, 0.09 - 0.034 * u + 0.1 * v + 0.007, -1.97 + 2.76 * u + 2.35 * v]
  }
  for (let i = 0; i < 32; i++) {
    const a = i * 0.204,
      b = a + 0.204
    quad(pencil(a, 1), pencil(a, 0.81), pencil(b, 0.81), pencil(b, 1), 0xae271f)
  }
  return finish()
}

// A short ribbon records the true path of each wingtip, including rolls.
function ribbon(side: number) {
  const count = 34
  const geometry = new BufferGeometry()
  const positions = new BufferAttribute(new Float32Array(count * 6), 3)
  const colors = new BufferAttribute(new Float32Array(count * 8), 4)
  const indices: number[] = []
  const track = Array.from({ length: count }, () => new Vector3())
  const point = new Vector3()
  let last = -Infinity
  for (let i = 0; i < count; i++) {
    const j = i * 2
    for (const k of [j, j + 1]) colors.setXYZW(k, 1, 0.99, 0.83, 0.64 * (1 - i / (count - 1)) ** 2)
    if (i) indices.push(j - 2, j - 1, j, j - 1, j, j + 1)
  }
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', colors)
  geometry.setIndex(indices)
  const mesh = new Mesh(
    geometry,
    new MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      side: DoubleSide,
    }),
  )
  mesh.frustumCulled = false
  function update(t: number, plane: Mesh) {
    point.set(side * 1.6, 0.265, 1.29).applyMatrix4(plane.matrixWorld)
    if (t < last || t - last > 0.25) {
      for (const v of track) v.copy(point)
      last = t
    }
    if (t - last >= 0.02) {
      for (let i = count - 1; i > 0; i--) track[i].copy(track[i - 1])
      last = t
    }
    track[0].copy(point)
    for (let i = 0; i < count; i++) {
      const p = track[i],
        r = 0.023 + (0.043 * i) / count
      positions.setXYZ(2 * i, p.x - r, p.y + r, p.z)
      positions.setXYZ(2 * i + 1, p.x + r, p.y - r, p.z)
    }
    positions.needsUpdate = true
  }
  return { mesh, update }
}
export function createGlider() {
  const plane = foldedPaper()
  const group = new Group()
  const trails = [ribbon(-1), ribbon(1)]
  group.add(plane, ...trails.map((t) => t.mesh))
  return {
    group,
    plane,
    update(f: Flight, t: number) {
      const idle = f.mode === 'ready'
      const wave = idle ? 0.17 : 0.053
      plane.scale.setScalar(1 - 0.28 * Math.min(1, f.clock / 3))
      plane.position.set(f.x, f.y + wave * Math.sin(t * 1.07), f.z)
      plane.rotation.set(
        f.pitch + 0.045 * Math.cos(0.92 * t),
        -f.heading,
        f.bank + 0.06 * Math.sin(0.75 * t),
        'YXZ',
      )
      plane.updateMatrixWorld()
      for (const trail of trails) {
        trail.mesh.visible = !idle
        trail.update(f.clock, plane)
      }
    },
  }
}
