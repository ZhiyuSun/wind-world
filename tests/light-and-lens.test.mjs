import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { createGlider } from '../src/world/glider.ts'
import { createFlight, enterFlight } from '../src/world/flight.ts'
import { departure, paperPath, closingHour } from '../src/world/epilogue.ts'
import { closingFrame, drift, takeoffFrame, vista } from '../src/world/views.ts'
import { lighting } from '../src/world/daylight.ts'

test('wingtips clear the frame through a full idle drift and the return of the fold', () => {
  const { plane, update } = createGlider()
  const f = createFlight()
  const v = new Vector3()
  const points = plane.geometry.attributes.position
  for (const aspect of [0.38, 390 / 844, 9 / 16, 0.75, 1, 16 / 9]) {
    const { eye, target, fov } = vista(aspect)
    const camera = new PerspectiveCamera(fov, aspect, 0.1, 500)
    for (let t = 0; t < 40; t += 0.25) {
      camera.position.fromArray(eye)
      drift(camera.position, t)
      camera.lookAt(...target)
      camera.updateMatrixWorld()
      update(f, t, 0, t % 3)
      for (let i = 0; i < points.count; i++) {
        v.fromBufferAttribute(points, i).applyMatrix4(plane.matrixWorld).project(camera)
        assert.ok(Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.85 && Math.abs(v.z) < 1)
      }
    }
  }
})

test('takeoff begins at the moving lookout and releases the chase camera exactly', () => {
  for (const aspect of [390 / 844, 16 / 9]) {
    const { eye, target, fov } = vista(aspect)
    const f = createFlight()
    enterFlight(f)
    f.weatherOffset = 23.2
    const start = new Vector3(...eye)
    drift(start, f.weatherOffset)
    const direction = new Vector3(...target).sub(start).normalize()
    const pos = new Vector3(-28, 23, 41)
    const aim = new Vector3(-22, 19, 18)
    assert.equal(takeoffFrame(f, aspect, pos, aim, 60), fov)
    assert.ok(pos.distanceTo(start) < 1e-12)
    assert.ok(aim.sub(pos).normalize().distanceTo(direction) < 1e-12)
    f.clock = 2.9
    const end = pos.clone(),
      focus = aim.clone()
    assert.equal(takeoffFrame(f, aspect, pos, aim, 60), 60)
    assert.deepEqual(pos, end)
    assert.deepEqual(aim, focus)
  }
})

test('the pencil grid follows the same fibres as the paper opens and light changes', () => {
  const g = createGlider()
  const f = createFlight()
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' }
  g.plane.material.onBeforeCompile(shader)
  const { paperSun, paperNight } = shader.uniforms
  const uv = g.plane.geometry.attributes.uv
  const layout = uv.array.slice()
  const p = g.plane.geometry.attributes.position
  assert.equal(uv.count, p.count)
  assert.equal(g.squares.geometry.attributes.uv.count, g.squares.geometry.attributes.position.count)
  for (let i = 0; i < p.count; i++) {
    assert.equal(uv.getX(i), p.getX(i))
    assert.equal(uv.getY(i), p.getZ(i))
  }
  for (const hour of [0, 6.4, 12, 17.65, 18.12, 22]) {
    const light = lighting(hour)
    g.illuminate(light)
    g.update(f, hour, light.night, 0.85)
    assert.ok(Math.abs(paperSun.value.length() - 1) < 1e-8)
    assert.equal(paperNight.value, light.night)
    assert.deepEqual(uv.array, layout)
  }
})

test('the setting sun clears the vertical crop throughout the outgoing take', () => {
  const f = createFlight()
  const camera = new PerspectiveCamera(45, 320 / 740, 0.1, 500)
  const target = new Vector3(),
    sun = new Vector3()
  for (const scene of ['sea', 'wave']) {
    for (let t = departure; t <= 24; t += 0.125) {
      paperPath(f, t, scene)
      camera.fov = closingFrame(t, camera.aspect, camera.position, target, f)
      camera.lookAt(target)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      const { sunAz, sunY } = lighting(closingHour(t))
      sun
        .set(Math.sin(sunAz), Math.tan(sunY), -Math.cos(sunAz))
        .multiplyScalar(320)
        .add(camera.position)
        .project(camera)
      assert.ok(Math.abs(sun.x) < 0.84 && Math.abs(sun.y) < 0.88, [t, sun.x, sun.y].join(' '))
    }
  }
})
