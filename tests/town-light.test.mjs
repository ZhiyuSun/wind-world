import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { parts, surface } from '../src/world/geometry.ts'
import { sunlight } from '../src/world/sunlight.ts'
import { sunrise, sunset, overhead } from '../src/world/townLight.ts'
import { createIslands } from '../src/world/islands.ts'
import { lighting } from '../src/world/daylight.ts'
import { createFlight } from '../src/world/flight.ts'
import { harbourOrigin } from '../src/world/bench.ts'
import { createFlock } from '../src/world/sailing.ts'

function inspect(mesh) {
  const shader = {
    vertexShader: '#include <begin_vertex>\n#include <project_vertex>',
    fragmentShader: '#include <color_fragment>',
    uniforms: {},
  }
  mesh.material.onBeforeCompile(shader)
  return shader.uniforms
}

test('only tagged village batches allocate one surface byte per vertex', () => {
  const p = parts()
  p.box(0, 0, 0, 1, 1, 1, 0xffffff)
  assert.ok(!p.finish().geometry.hasAttribute('surfaceId'))
  p.coat('leaf')
  for (let j = 0; j < 85; j++) p.box(0, j, 0, 1, 1, 1, 0xffffff)
  p.coat('plain')
  p.coat('clay')
  p.box(0, 0, 0, 1, 1, 1, 0xffffff)
  const g = p.finish().geometry
  const ids = g.getAttribute('surfaceId').array
  assert.equal(ids.byteLength, g.getAttribute('position').count)
  assert.ok(ids.slice(0, 36).every((x) => x === surface.plain))
  assert.ok(ids.slice(36, -36).every((x) => x === surface.leaf))
  assert.ok(ids.slice(-36).every((x) => x === surface.clay))
})

test('a roof casts opposite morning and evening shadows and releases all three maps', () => {
  const p = parts()
  const tile = (h) => p.quad([-1, h, -1], [1, h, -1], [1, h, 1], [-1, h, 1], 0xffffff)
  p.coat('clay')
  tile(8)
  p.coat('leaf')
  tile(18)
  const house = p.finish()
  const update = sunlight(house, true, 28)
  const { relief, lowSun, skyMix } = inspect(house)
  const height = (map, [a, b]) => {
    const { width, data } = map.image
    return (
      data[
        Math.floor(width * (0.5 + (8 * b) / 96)) * width + Math.floor(width * (0.5 + (8 * a) / 96))
      ] / 8
    )
  }
  assert.equal(height(relief.value, overhead), 8)
  update(0.1, 1, 6.25)
  const early = lowSun.value
  assert.equal(height(early, sunrise), 8)
  assert.equal(height(early, sunset), 0)
  assert.ok(early.image.data.every((x) => x <= 64))
  assert.equal(skyMix.value.x, 1)
  update(0.1, 2, 17.75)
  const late = lowSun.value
  assert.equal(height(late, sunrise), 0)
  assert.equal(height(late, sunset), 8)
  for (const h of [0, 12, 22, 24]) {
    update(0, 0, h)
    assert.equal(skyMix.value.x, 0)
    assert.equal(skyMix.value.z, lighting(h).night)
  }
  update(0.1, 3, 6.25)
  assert.equal(lowSun.value, early)
  let disposed = 0
  for (const m of [early, late, relief.value]) m.addEventListener('dispose', () => disposed++)
  house.material.dispose()
  assert.equal(disposed, 3)
})

test('grass shares the village projections, while awning and windows follow opening hours', () => {
  const { town, mill, update } = createIslands()
  const village = town.children.find((obj) => obj.geometry?.hasAttribute('surfaceId'))
  assert.ok(!mill.children.some((obj) => obj.geometry?.hasAttribute('surfaceId')))
  const lawn = inspect(town.getObjectByName('海风草坡'))
  const walls = inspect(village)
  for (const key of ['relief', 'lowSun', 'skyMix']) assert.equal(walls[key], lawn[key])
  const glow = town.getObjectByName('窗沿的灯火')
  const panes = glow.geometry
  assert.ok(panes.getAttribute('position').count > 0)
  assert.ok(panes.getAttribute('phase').array.every(Number.isFinite))
  assert.equal(panes.getIndex().count, panes.getAttribute('position').count * 1.5)
  update(1, false, 1, 22)
  assert.ok(glow.visible)
  assert.equal(glow.material.uniforms.clock.value, 1)
  assert.equal(walls.canopy.value, 0)
  update(2, false, 0, 7)
  assert.ok(!glow.visible)
  assert.equal(walls.canopy.value, 1)
  update(3, false, 0, 7, -1, true)
  assert.equal(walls.canopy.value, 0)
  update(4, false, 0, 9, -1, true)
  assert.equal(walls.canopy.value, 1)
})

test('harbour gulls stay clear of the lighthouse, night sky and final flight', () => {
  const flock = createFlock(),
    f = createFlight()
  const eye = new Vector3(harbourOrigin.x + 15, 12, harbourOrigin.z + 30)
  const birds = flock.group.children.slice(-3)
  for (let t = 0; t < 30; t += 0.3) {
    flock.update(t, f, eye)
    for (const bird of birds) {
      assert.ok(bird.visible)
      assert.ok(bird.position.x - harbourOrigin.x > 12)
      assert.ok(bird.position.y > 15)
    }
  }
  for (const [lift, night] of [
    [0, 0],
    [1, 1],
  ]) {
    flock.update(3, f, eye, lift, night)
    assert.ok(birds.every((b) => !b.visible))
  }
  eye.z += 120
  flock.update(3, f, eye)
  assert.ok(birds.every((b) => !b.visible))
})
