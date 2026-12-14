import { columns, centerX, centerZ } from './breeze.ts'
import {
  MathUtils,
  type Vector3,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
} from 'three'
import { inbound } from './arch.ts'
import { archReef } from './waters.ts'
import type { Flight } from './flight.ts'

// Tapered translucent strokes trace the air on both sides of the opening.
export function createWind() {
  const count = 26,
    steps = 15
  const geo = new BufferGeometry()
  const pos = new BufferAttribute(new Float32Array(count * steps * 6), 3)
  geo.setAttribute('position', pos)
  const indices: number[] = []
  for (let i = 0; i < count; i++)
    for (let j = 1; j < steps; j++) {
      const k = 2 * (i * steps + j)
      indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  geo.setIndex(indices)
  const material = new MeshBasicMaterial({
    color: 0xfff2c4,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  })
  const mesh = new Mesh(geo, material)
  mesh.position.set(archReef.x, 0, archReef.z)
  mesh.rotation.y = -inbound
  mesh.frustumCulled = false
  return {
    mesh,
    update(f: Flight) {
      const distance = Math.hypot(f.x - archReef.x, f.z - archReef.z)
      mesh.visible = f.mode !== 'ready' && distance < 95 && f.y < 36
      if (!mesh.visible) return
      const dir = f.passage || 1
      material.opacity = 0.51 * Math.min(1, (95 - distance) / 40)
      for (let i = 0; i < count; i++) {
        const phase = (f.clock * (0.099 + 0.013 * (i % 4)) + i * 0.618) % 1
        const side = i % 2 ? 1 : -1
        for (let j = 0; j < steps; j++) {
          const u = j / (steps - 1)
          const d = phase * 124 - 40 - u * (4 + (i % 6))
          const rise = Math.max(0, d - 8)
          const x = side * (1.65 + (i % 7) * 0.21 + 0.28 * Math.sin(d * 0.15 + i) + 0.076 * rise)
          const y = 2.7 + (i % 5) * 0.58 + 0.42 * Math.cos(d * 0.26 + i) + 0.0027 * rise * rise
          const k = 2 * (i * steps + j)
          pos.setXYZ(k, x, y, -dir * d)
          pos.setXYZ(k + 1, x, y + 0.084 * Math.sin(u * Math.PI), -dir * d)
        }
      }
      pos.needsUpdate = true
    },
  }
}

// Short streamers spiral out of the water. Staggered lengths and the
// tapered tips leave clear gaps for the birds and the horizon.
export function thermal(index: number) {
  const n = 49,
    steps = 19
  const geometry = new BufferGeometry()
  const p = new BufferAttribute(new Float32Array(n * steps * 6), 3)
  const colors = new BufferAttribute(new Float32Array(n * steps * 8), 4)
  const indices: number[] = []
  for (let i = 0; i < n; i++)
    for (let j = 0; j < steps; j++) {
      const k = 2 * (i * steps + j)
      const a = Math.sin((Math.PI * j) / (steps - 1))
      for (const l of [k, k + 1])
        colors.setXYZW(l, 1, i % 3 ? 0.98 : 0.87, i % 3 ? 0.91 : 0.51, a * 0.79)
      if (j) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  geometry.setAttribute('position', p)
  geometry.setAttribute('color', colors)
  geometry.setIndex(indices)
  const mat = new MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    side: DoubleSide,
  })
  mat.forceSinglePass = true
  const mesh = new Mesh(geometry, mat)
  mesh.frustumCulled = false
  mesh.name = '海上升流'
  return {
    mesh,
    update(t: number, eye: Vector3, night: number) {
      const x = centerX(index, eye.x),
        z = centerZ(index, eye.z)
      const distance = Math.hypot(x - eye.x, z - eye.z)
      mesh.visible = distance < 157 && eye.y < 150
      if (!mesh.visible) return
      mesh.position.set(x, 0, z)
      mat.opacity =
        (1 - MathUtils.smoothstep(distance, 83, 157)) *
        (0.55 + 0.18 * night) *
        (1 - MathUtils.smoothstep(eye.y, 122, 150))
      for (let i = 0; i < n; i++) {
        const seed = (i * 0.618034) % 1
        const phase = (t * (0.044 + 0.008 * (i % 5)) + seed) % 1
        const level = i < 30 ? 0 : 34
        const height = i < 30 ? 44 : 99
        const feather = i % 4 === 0
        const amplitude = (feather ? 0.13 : 0.072) * Math.min(1, phase * 10, (1 - phase) * 7)
        const reach = feather ? 0.045 : 0.18 + 0.13 * (i % 3)
        for (let j = 0; j < steps; j++) {
          const u = j / (steps - 1)
          const h = phase * height - u * reach * 15
          const angle = t * 0.47 + i * 2.4 - u * reach * 2.3 + 0.3 * Math.sin(h * 0.079 + i)
          const r = (0.23 + 0.11 * (i % 5)) * columns[index].radius * (1 - 0.31 * Math.sin(h * 0.08))
          const dx = Math.sin(angle) * r
          const y = 0.18 + level + h * (0.74 + 0.26 * phase)
          const dz = Math.cos(angle) * r
          const k = 2 * (i * steps + j)
          const width =
            amplitude *
            Math.sin(Math.PI * u) *
            MathUtils.smoothstep(y, 0, 2) *
            MathUtils.smoothstep(Math.abs(y - eye.y) + Math.hypot(x + dx - eye.x, z + dz - eye.z), 1, 6)
          p.setXYZ(k, dx - width * 0.54, y - width, dz)
          p.setXYZ(k + 1, dx + width * 0.54, y + width, dz)
        }
      }
      p.needsUpdate = true
    },
  }
}
