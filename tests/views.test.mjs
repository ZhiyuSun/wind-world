import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { framing, pixelRatio, views, wrapView } from '../src/world/views.ts'

test('camera selection wraps in both directions', () => {
  assert.equal(wrapView(-1), views.length - 1)
  assert.equal(wrapView(views.length), 0)
  assert.equal(wrapView(-3 * views.length + 1), 1)
  assert.deepEqual(framing(-1, 1), framing(views.length - 1, 1))
})

test('render size respects the device scale and the pixel budget', () => {
  assert.equal(pixelRatio(1280, 720, 1), 1)
  assert.equal(pixelRatio(390, 844, 3), 2)
  const ratio = pixelRatio(3840, 2160, 2)
  assert.ok(ratio > 0 && 3840 * 2160 * ratio ** 2 < 2_800_001)
})

for (const [width, height] of [
  [1280, 720],
  [390, 844],
  [768, 1024],
]) {
  test('mast and hull fit in all default views at ' + width + ' × ' + height, () => {
    const aspect = width / height
    views.forEach(({ name }, i) => {
      const { eye, target, fov } = framing(i, aspect)
      const camera = new PerspectiveCamera(fov, aspect, 0.1, 400)
      camera.position.fromArray(eye)
      camera.lookAt(...target)
      camera.updateMatrixWorld()
      // Approximate world-space extremities of the lead boat at rest.
      for (const p of [
        [3.69, 7.19, -6],
        [4.1, 0, -6],
        [0.8, 1, -5.35],
        [7.17, 0.9, -6.6],
      ]) {
        const { x, y, z } = new Vector3(...p).project(camera)
        assert.ok(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1, name + ' clips ' + p)
      }
    })
  })
}
