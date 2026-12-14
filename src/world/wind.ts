import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial } from 'three'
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
