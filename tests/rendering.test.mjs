import test from 'node:test'
import assert from 'node:assert/strict'
import { Color } from 'three'
import { parts } from '../src/world/geometry.ts'
import { shoreMap } from '../src/world/reefTide.ts'
import { sunlight } from '../src/world/sunlight.ts'

test('geometry keeps linear tints and independent snapshots across repeated buffer growth', () => {
  const batch = parts()
  const expected = [],
    colors = []
  let first
  for (let i = 0; i < 539; i++) {
    const a = [i + 0.4, -i / 87, 0],
      b = [1, i, 1],
      c = [2, 0, 1.2]
    const ink = i % 2 ? 0xfe2820 : 0x22eeff,
      light = (i % 9) / 5
    batch.tri(a, b, c, ink, light)
    const rgb = new Color(ink).multiplyScalar(light).toArray()
    expected.push(...a, ...b, ...c)
    colors.push(...rgb, ...rgb, ...rgb)
    if (i === 31) first = batch.finish()
  }
  const mesh = batch.finish()
  for (const [model, n] of [
    [first, 32],
    [mesh, 539],
  ]) {
    const attrs = model.geometry.attributes
    assert.deepEqual(attrs.position.array, new Float32Array(expected.slice(0, 9 * n)))
    assert.deepEqual(attrs.color.array, new Float32Array(colors.slice(0, 9 * n)))
    model.geometry.dispose()
    model.material.dispose()
  }
})

test('overlapping shoals and edge cutoffs preserve every signed-distance byte', () => {
  const shapes = [
    [2.15, 0.785, 7.1, 2.45],
    [-1, -1, 4.35, 6.62],
    [-31, 28, 3.1, 5.63],
    [32.23, -33, 3.4, 4.2],
  ]
  const field = shoreMap()
  for (const args of shapes) field.shoal(...args)
  const mesh = field.tide()
  const image = mesh.material.uniforms.shore.value.image
  const expected = new Uint8Array(image.width * image.height).fill(255)
  for (const [x, z, rx, rz] of shapes) {
    // v0.10.4 rasterised from the floor of the lower pixel bound, up to
    // the exclusive floating upper bound (not a symmetric pixel-centre test).
    const cx = 127.5 + 4 * x,
      cz = 127.5 + 4 * z
    const dx = Math.ceil(4 * (rx + 8)),
      dz = Math.ceil(4 * (rz + 8))
    for (let j = 0; j < image.height; j++)
      for (let i = 0; i < image.width; i++) {
        const u = ((i + 0.5) * 0.25 - 32 - x) / rx,
          v = ((j + 0.5) * 0.25 - 32 - z) / rz
        if (i < Math.floor(cx - dx) || j < Math.floor(cz - dz) || i >= cx + dx || j >= cz + dz)
          continue
        const d = (Math.hypot(u, v) - 1) * Math.min(rx, rz)
        const k = j * image.width + i
        expected[k] = Math.min(expected[k], Math.max(0, Math.round(32 * d + 48)))
      }
  }
  assert.deepEqual(image.data, expected)
  mesh.geometry.dispose()
  mesh.material.dispose()
})

test('baked sunlight handles both triangle orientations and discards collapsed faces', () => {
  const relief = (reverse) => {
    const batch = parts()
    const a = [-4, 3, -2],
      b = [1, 3, 2],
      c = [4, 3, -3]
    batch.tri(a, reverse ? c : b, reverse ? b : c, 0xffffff)
    batch.tri(a, a, a, 0xffffff)
    const mesh = batch.finish()
    sunlight(mesh)
    const shader = { vertexShader: '', fragmentShader: '', uniforms: {} }
    mesh.material.onBeforeCompile(shader)
    const data = shader.uniforms.relief.value.image.data
    mesh.geometry.dispose()
    mesh.material.dispose()
    return data
  }
  const data = relief(true)
  assert.ok(data.includes(24))
  assert.ok(data.every((value) => value === 0 || value === 24))
  assert.deepEqual(data, relief(false))
})
