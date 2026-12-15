import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from 'three'
import { paperLight } from './paper.ts'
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
    const along = 0.37 * Math.sin(a) * radius
    const across = 0.132 * Math.cos(a) * (1 + 0.055 * Math.sin(3 * a)) * radius
    const x = 0.56 + 0.31 * along + across
    const z = 1.79 + along
    const det = 1.02 * 2.76 - 0.55 * 2.35
    const u = (1.02 * z - 2.35 * x) / det
    const v = (2.76 * x - 0.55 * z) / det
    return [-x, 0.097 - 0.034 * u + 0.1 * v, z - 1.97]
  }
  const inner = (a: number) => pencil(a, 0.875 + 0.028 * Math.sin(a * 4))
  for (let i = 0; i < 32; i++) {
    const a = i * 0.204,
      b = a + 0.204
    quad(pencil(a, 1), inner(a), inner(b), pencil(b, 1), 0xae271f)
  }
  return finish()
}

// Blue rulings follow the folds of a sheet torn from an exercise book.
function whitePaper() {
  const { tri, quad, finish } = parts()
  const nose: Point = [0, 0.12, -2.08]
  const tail: Point = [0, -0.45, 0.86]
  const between = (a: Point, b: Point, t: number): Point => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t + 0.008,
    a[2] + (b[2] - a[2]) * t,
  ]
  for (const side of [-1, 1]) {
    const root: Point = [side * 0.13, -0.055, 0.86]
    const tip: Point = [side * 1.6, 0.265, 1.29]
    const crease: Point = [side * 0.86, 0.17, 1.08]
    tri(root, nose, tail, side === 1 ? 0x537395 : 0x86a9bc)
    tri(nose, root, crease, side === 1 ? 0xe4eef4 : 0xfff4d6)
    tri(nose, crease, tip, side === 1 ? 0xfffcf0 : 0xffffff)
    tri(nose, [side * 0.049, 0.012, 0.86], root, 0xa9c6d4)
    quad(root, tip, [side * 1.52, 0.17, 1.25], [side * 0.14, -0.13, 0.86], 0x92b3cc)
    for (const t of [0.65, 0.765, 0.88]) {
      for (const [a, b] of [
        [root, crease],
        [crease, tip],
      ] as const) {
        quad(
          between(nose, a, t),
          between(nose, b, t),
          between(nose, b, t + 0.024),
          between(nose, a, t + 0.024),
          0x78b4d1,
        )
      }
    }
    if (side === 1) tri(tip, between(nose, tip, 0.79), between(crease, tip, 0.34), 0x397aab)
  }
  const paper = finish()
  paper.material.transparent = true
  paper.material.forceSinglePass = true
  paper.userData.emissive = true
  return paper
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
    // A seek can jump between two flights with almost the same clock.
    if (t < frameTime || t - frameTime > 0.25 || previous.distanceToSquared(point) > 12 ** 2) {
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
// Cross the broad outer fold just behind the teacher's red circle. Interpolate
// its three vertices so the crayon marks stay flush even at a steep bank.
function timetable() {
  const { quad, finish } = parts()
  const point = (u: number, v: number): Point => [
    -0.55 - 0.47 * u - 1.09 * v,
    0.065 + 0.134 * u + 0.224 * v,
    0.79 - 0.41 * u + 0.5 * v,
  ]
  const tile = (v: number, ink: number) =>
    quad(point(0.05, v), point(0.39, v), point(0.39, v + 0.215), point(0.05, v + 0.215), ink)
  tile(0.06, 0x1587bf)
  tile(0.33, 0x9fe7fa)
  const paper = finish()
  paper.name = '海和天'
  paper.userData.emissive = true
  paper.visible = false
  return paper
}

// Rotate the left fold, including the pencil circle and the two blue squares,
// around the crease from nose to root. The keel and the other wing stay put.
function leftFold(mesh: Mesh) {
  const points = mesh.geometry.getAttribute('position')
  const rest = points.array.slice()
  const axis = new Vector3(-0.135, -0.13, 2.85).normalize()
  const v = new Vector3()
  let previous = 0
  return (angle: number) => {
    if (angle === previous) return
    previous = angle
    for (let i = 0; i < points.count; i++) {
      v.fromArray(rest, i * 3)
      if (v.x >= -0.135 * (v.z + 1.97) / 2.85 - 0.001) continue
      v.y -= 0.09
      v.z += 1.97
      v.applyAxisAngle(axis, angle)
      points.setXYZ(i, v.x, v.y + 0.09, v.z - 1.97)
    }
    points.needsUpdate = true
  }
}

export function createGlider() {
  const plane = foldedPaper()
  const squares = timetable()
  const illuminate = paperLight(plane, squares)
  plane.add(squares)
  const fold = leftFold(plane)
  const markings = leftFold(squares)
  const white = whitePaper()
  white.name = '白色纸飞机'
  const companion = new Group()
  const wisps = [ribbon(-1), ribbon(1)]
  companion.add(white, ...wisps.map((t) => t.mesh))
  const group = new Group()
  const trails = [ribbon(-1), ribbon(1)]
  group.add(plane, ...trails.map((t) => t.mesh), companion)
  return {
    group,
    plane,
    squares,
    illuminate,
    update(f: Flight, t: number, night = 0, replyAge = -1, trailStrength = 1) {
      const idle = f.mode === 'ready'
      const angle = idle && replyAge > 0 && replyAge < 2.6
        ? 0.32 * MathUtils.smoothstep(replyAge, 0, 0.85) * (1 - MathUtils.smoothstep(replyAge, 0.85, 2.6))
        : 0
      fold(angle)
      markings(angle)
      const pressure = Math.min(
        1,
        f.current + f.momentum * 0.14 + Math.sin((Math.PI * f.wind) / 5.5),
      )
      const rising = MathUtils.smoothstep(f.clock, 0, 1.3)
      const wave = MathUtils.lerp(0.17, 0.053 + pressure * 0.09, rising)
      // The chase silhouette reads at open-sea distances. Ease down to a
      // paper-sized wingspan as the scenery comes within arm's reach.
      const range = Math.hypot(f.x - bench.x, f.y - 6, f.z - bench.z)
      const near = Math.max(
        f.returnMix * 0.54,
        f.benchMix,
        Math.min(1, Math.max(0, (11 - range) / 6)),
      )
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
        trail.mesh.visible = !idle && near < 0.52 && trailStrength > 0
        if (trail.mesh.visible) trail.update(f.clock, plane, pressure)
        trail.mesh.material.opacity *= trailStrength
      }

      const c = f.companion
      companion.visible = c.phase !== 'waiting' && c.phase !== 'gone'
      if (!companion.visible) return
      const fade = MathUtils.smoothstep(c.age, 0, 0.6) * (1 - MathUtils.smoothstep(c.exit, 3, 5))
      white.material.opacity = fade
      white.material.color.setRGB(1 - 0.53 * night, 1 - 0.4 * night, 1 - 0.16 * night)
      white.scale.setScalar(0.7)
      white.position.set(c.x, c.y, c.z)
      white.rotation.set(c.pitch, -c.heading, c.bank, 'YXZ')
      white.updateMatrixWorld()
      for (const trail of wisps) {
        trail.mesh.visible = !idle && trailStrength > 0
        if (trail.mesh.visible) trail.update(c.age, white, 0)
        trail.mesh.material.opacity *= fade * 0.7 * trailStrength
      }
    },
  }
}
