import { Group, Vector3, type Mesh, type PerspectiveCamera } from 'three'
import { travelTime } from './unsent.ts'
import { seat } from './bench.ts'
import { parts, type Point } from './geometry.ts'
import { hoop, oval } from './street.ts'
import type { LetterPlace } from './unsent.ts'

function envelope() {
  const p = parts()
  p.box(0, 0, 0, 0.342, 0.221, 0.012, 0xffefc2)
  p.tri([-0.17, 0.11, 0.007], [0.17, 0.11, 0.007], [0, -0.045, 0.007], 0xb5885e)
  p.tri([-0.17, 0.11, 0.009], [0.17, 0.11, 0.009], [0, -0.03, 0.009], 0xfff7dc)
  for (const s of [-1, 1]) {
    p.beam([s * 0.17, -0.11, 0.008], [s * 0.054, 0.004, 0.008], 0.0028, 0xc49464)
    for (let i = 0; i < 7; i++)
      p.box(-0.143 + i * 0.047, 0.099 * s, 0.01, 0.023, 0.011, 0.003, i % 2 ? 0x4089a3 : 0xca4432)
  }
  oval(p, 0, -0.019, 0.012, 0.03, 0.029, 0.007, 0xbf3022, 14)
  oval(p, -0.004, -0.014, 0.019, 0.018, 0.016, 0.002, 0xe4532f, 12)
  return p.finish()
}
function tea() {
  const p = parts()
  for (const s of [-1, 1]) {
    const x = s * 0.777,
      z = 0.064 * s,
      y = 0.278
    const ink = s < 0 ? 0x17679a : 0xc94328
    const rim = (i: number, r: number, h: number): Point => [
      x + r * Math.cos((i * Math.PI) / 12),
      y + h,
      z + r * Math.sin((i * Math.PI) / 12),
    ]
    oval(p, x, y + 0.001, z, 0.099, 0.004, 0.106, 0x97512b, 16)
    for (let i = 0; i < 24; i++) {
      const wall = (r: number, h: number, r2: number, h2: number, color: number) =>
        p.quad(
          rim(i, r, h),
          rim(i + 1, r, h),
          rim(i + 1, r2, h2),
          rim(i, r2, h2),
          color,
          0.85 + 0.17 * Math.sin((i * Math.PI) / 12),
        )
      wall(0.075, 0, 0.086, 0.16, 0xfff3d7)
      wall(0.079, 0.036, 0.08, 0.048, ink)
      wall(0.087, 0.151, 0.089, 0.17, ink)
      wall(0.089, 0.17, 0.077, 0.17, ink)
      wall(0.077, 0.17, 0.074, 0.142, 0xe3bf8e)
      wall(0.074, 0.142, 0, 0.142, 0x844221)
    }
    hoop(p, x + s * 0.092, y + 0.086, z, 0.051, 0.012, ink)
    oval(p, x, y + 0.094, z + 0.086, 0.023, 0.024, 0.004, ink, 12)
  }
  return p.finish()
}
export function keepsakes(town: Group, plane: Mesh) {
  const paper = envelope()
  paper.name = '小满的信'
  paper.position.set(seat.x - 0.535, seat.y + 0.349, seat.z - 0.205)
  paper.rotation.set(-0.24, 0.04, 0.12)
  const cups = tea()
  cups.name = '两只搪瓷杯'
  cups.position.set(seat.x, seat.y, seat.z)
  town.add(paper, cups)
  const cargo = paper.clone()
  cargo.name = '右翼上的信'
  cargo.rotation.set(-Math.PI / 2, 0.2, -0.14)
  cargo.scale.setScalar(1.58)
  cargo.position.set(0.585, 0.17, 0.245)
  plane.add(cargo)
  const boat = town.getObjectByName('归港的小渔船')!
  const airborne = paper.clone()
  airborne.name = '送往船窗的信'
  town.add(airborne)
  const origin = new Vector3(),
    windowPoint = new Vector3()
  const steam = Array.from({ length: 2 }, (_, i) => {
    const s = i * 2 - 1
    const p = parts()
    for (let i = 0; i < 18; i++) {
      const edge = (j: number, side: number): Point => [
        0.022 * Math.sin(j * 0.43) + side * (0.006 + 0.005 * Math.sin(j * 0.29)),
        j * 0.014,
        0,
      ]
      p.quad(edge(i, -1), edge(i, 1), edge(i + 1, 1), edge(i + 1, -1), 0xfffbe1)
    }
    const wisp = p.finish()
    wisp.material.transparent = true
    wisp.material.depthWrite = false
    wisp.position.set(0.777 * s, 0.45, 0.064 * s)
    cups.add(wisp)
    return wisp
  })
  function release() {
    cargo.getWorldPosition(origin)
    town.worldToLocal(origin)
  }
  function update(place: LetterPlace, t: number, age: number) {
    paper.visible = place === 'bench'
    airborne.visible = place === 'wing' && age >= 0 && age < travelTime
    cargo.visible = place === 'wing' && !airborne.visible
    cups.visible = place === 'boat'
    if (airborne.visible) {
      // Both the cutter and the pilot keep moving during the handoff.
      const u = age / travelTime
      const lift = Math.sin(u * Math.PI)
      windowPoint.set(-0.54, 2.21, 0).applyQuaternion(boat.quaternion).add(boat.position)
      airborne.position.lerpVectors(origin, windowPoint, u)
      airborne.position.y += lift * 2.08
      airborne.position.x += lift * 0.8
      airborne.rotation.set(
        -0.86 + 0.53 * Math.sin(13 * u),
        -boat.rotation.y - 0.86 + 0.38 * lift,
        1.12 * Math.sin(9 * u),
      )
      airborne.scale.setScalar(0.77 + 1.68 * lift)
    }
    if (cups.visible)
      for (let i = 0; i < 2; i++) {
        const w = steam[i]
        const u = (t * 0.52 + i * 0.47) % 1
        w.position.y = 0.45 + 0.11 * u
        w.rotation.z = 0.14 * Math.cos(t * 2 + i) - 0.16
        w.scale.y = 0.55 + 0.75 * u
        w.material.opacity = 0.38 * Math.sin(Math.PI * u)
      }
  }
  const focus = new Vector3()
  function hit(camera: PerspectiveCamera, x: number, y: number, width: number, height: number) {
    function nearby(dx: number, dy: number, dz: number, radius: number) {
      focus.set(seat.x + dx, seat.y + dy, seat.z + dz)
      town.localToWorld(focus)
      const size =
        (radius * height * camera.projectionMatrix.elements[5]) /
        (2 * focus.distanceTo(camera.position))
      focus.project(camera)
      return (
        focus.z > 0 &&
        focus.z < 1 &&
        Math.hypot(x - ((1 + focus.x) * width) / 2, y - ((1 - focus.y) * height) / 2) <
          Math.max(24, size)
      )
    }
    if (paper.visible) return nearby(-0.535, 0.349, -0.205, 0.2)
    return cups.visible && (nearby(-0.777, 0.36, -0.064, 0.14) || nearby(0.777, 0.36, 0.064, 0.14))
  }
  return { release, update, hit }
}
