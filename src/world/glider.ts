import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from 'three'
import { bench } from './bench.ts'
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
  const point = new Vector3(),
    previous = new Vector3()
  let last = -Infinity,
    frameTime = -Infinity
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
  function update(t: number, plane: Mesh, pressure: number) {
    mesh.material.opacity = 0.6 + 0.4 * pressure
    point.set(side * 1.6, 0.265, 1.29).applyMatrix4(plane.matrixWorld)
    if (t < frameTime || t - frameTime > 0.25) {
      for (const v of track) v.copy(point)
      last = frameTime = t
      previous.copy(point)
    }
    // Fixed sampling interval keeps a low-frame-rate trail from stretching.
    while (t - last >= 0.02) {
      last += 0.02
      for (let i = count - 1; i > 1; i--) track[i].copy(track[i - 1])
      track[1].lerpVectors(previous, point, (last - frameTime) / (t - frameTime))
    }
    previous.copy(point)
    frameTime = t
    track[0].copy(point)
    for (let i = 0; i < count; i++) {
      const p = track[i],
        r = (0.02 + (0.043 * i) / count) * (1 + 0.9 * pressure)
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
      const pressure = Math.min(1, f.current + f.momentum * 0.14 + Math.sin((Math.PI * f.wind) / 5.5))
      const wave = idle ? 0.17 : 0.053 + pressure * 0.09
      // The chase silhouette reads at open-sea distances. Ease down to a
      // paper-sized wingspan as the scenery comes within arm's reach.
      const range = Math.hypot(f.x - bench.x, f.y - 6, f.z - bench.z)
      const near = Math.max(f.returnMix * 0.54, f.benchMix, Math.min(1, Math.max(0, (11 - range) / 6)))
      plane.scale.setScalar((1 - 0.28 * Math.min(1, f.clock / 3)) * (1 - 0.81 * near))
      plane.position.set(f.x, f.y + wave * Math.sin(t * 1.07), f.z)
      plane.rotation.set(
        f.pitch + 0.045 * Math.cos(0.92 * t),
        -f.heading,
        f.bank + 0.06 * Math.sin(0.75 * t) + pressure * 0.063 * Math.sin(t * 3.74),
        'YXZ',
      )
      plane.updateMatrixWorld()
      for (const trail of trails) {
        trail.mesh.visible = !idle && near < 0.52
        trail.update(f.clock, plane, pressure)
      }
    },
  }
}
