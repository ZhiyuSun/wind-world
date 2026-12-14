import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, PerspectiveCamera, Raycaster, Vector3 } from 'three'
import { clearance } from '../src/world/flight.ts'
import { createPod } from '../src/world/whales.ts'
import { archReef, reefAt } from '../src/world/waters.ts'
import { reefModel } from '../src/world/reefs.ts'
import { reefFrame, whaleFrame } from '../src/world/views.ts'

const pod = createPod()
test('both swimmers have two swept pectorals and a wide, notched tail', () => {
  for (const { body } of [pod.adult, pod.calf]) {
    const { position, normal, part } = body.geometry.attributes
    assert.ok(normal.array.every(Number.isFinite))
    assert.ok(body.geometry.index.array.every((i) => i < position.count))
    const tips = new Box3(),
      tail = new Box3(),
      notch = new Box3()
    for (let i = 0; i < position.count; i++) {
      const p = new Vector3().fromBufferAttribute(position, i)
      if (part.getX(i) === 1) tips.expandByPoint(p)
      if (part.getX(i) === 2) {
        tail.expandByPoint(p)
        if (Math.abs(p.z) < 0.1) notch.expandByPoint(p)
      }
    }
    assert.ok(tips.min.z < -9 && tips.max.z > 9)
    assert.ok(tail.min.z < -6 && tail.max.z > 6 && !notch.isEmpty())
    assert.ok(notch.max.x < tail.max.x - 1)
  }
})
test('the whales breathe separately and rewinding restores the entire pose', () => {
  pod.update(1)
  assert.ok(pod.adult.spray.visible && !pod.calf.spray.visible)
  const pose = () => [
    ...pod.adult.group.position,
    ...pod.adult.body.quaternion,
    ...pod.adult.spray.position,
    ...pod.adult.body.material.uniforms.beat.value,
  ]
  const first = pose()
  pod.update(11)
  assert.ok(!pod.adult.spray.visible && pod.calf.spray.visible)
  assert.ok(pod.adult.body.position.y < -4)
  pod.update(1)
  assert.deepEqual(pose(), first)
})
test('the stone arch has two piers and an unobstructed opening under the span', () => {
  const { rock } = reefModel(0)
  const solid = (x, y) =>
    new Raycaster(new Vector3(x, y, 35), new Vector3(0, 0, -1)).intersectObject(rock).length > 0
  assert.ok(solid(-9, 3) && solid(9, 3) && solid(0, 9))
  for (const y of [1, 3, 5, 7]) assert.equal(solid(0, y), false)
})
test('reef positions, including the landmark, match flight clearance above the canopy', () => {
  assert.deepEqual(reefAt(1, -2), archReef)
  const heights = Array.from({ length: 4 }, (_, i) => new Box3().setFromObject(reefModel(i).rock).max.y)
  assert.equal(new Set(heights).size, 4)
  for (let i = -5; i <= 5; i++)
    for (let j = -5; j <= 5; j++) {
      const { present, kind, x, z, scale } = reefAt(i, j)
      if (present) assert.ok(clearance(x, z) > heights[kind] * scale)
    }
})
test('the surfacing rostrum and the arch opening stay in frame during one circuit in portrait and landscape', () => {
  for (const aspect of [390 / 844, 768 / 1024, 16 / 9]) {
    const camera = new PerspectiveCamera(45, aspect, 0.1, 500),
      target = new Vector3()
    for (let t = 0; t < 60; t += 0.5) {
      pod.update(t)
      pod.group.updateMatrixWorld()
      for (const frame of [whaleFrame, reefFrame]) {
        camera.fov = frame(t, aspect, camera.position, target)
        camera.position.x += 0.52 * Math.sin(0.17 * t)
        camera.updateProjectionMatrix()
        camera.lookAt(target)
        camera.updateMatrixWorld()
        const point =
          frame === whaleFrame
            ? pod.adult.body.localToWorld(new Vector3(-12.6, 0, 0))
            : new Vector3(archReef.x, 5, archReef.z)
        // As the nose dives out of sight the focus stays at the surface.
        point.y = Math.max(0, point.y)
        point.project(camera)
        assert.ok(
          Math.abs(point.x) < 0.98 && Math.abs(point.y) < 0.98 && Math.abs(point.z) < 1,
          frame.name + ' ' + aspect + ' ' + t + ' ' + point.toArray(),
        )
      }
    }
  }
})
