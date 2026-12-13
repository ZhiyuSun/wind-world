import { MathUtils, Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { createSea } from './sea.ts'
import { createFleet, createFlock } from './sailing.ts'
import { framing, pixelRatio, wrapView } from './views.ts'

export function createBay(canvas: HTMLCanvasElement, sky: HTMLImageElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.autoClear = false
  renderer.setClearColor(0x000000, 0)
  const camera = new PerspectiveCamera(43, 1, 0.1, 400)
  const sea = createSea(camera, sky)
  const scene = new Scene()
  const fleet = createFleet()
  const flock = createFlock()
  scene.add(fleet.group, flock.group)

  const position = new Vector3()
  const target = new Vector3()
  const look = new Vector3()
  let index = 0
  let frame = framing(0, 1)
  let yaw = 0,
    pitch = 0,
    zoom = 1
  let aimX = 0,
    aimY = 0,
    aimZoom = 1

  function resize() {
    const w = Math.max(1, canvas.clientWidth)
    const h = Math.max(1, canvas.clientHeight)
    const dpr = pixelRatio(w, h, window.devicePixelRatio || 1)
    renderer.setPixelRatio(dpr)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    frame = framing(index, camera.aspect)
    sea.mirror.setSize(Math.ceil(w * dpr * 0.54), Math.ceil(h * dpr * 0.54))
  }

  function setView(id: number) {
    index = wrapView(id)
    frame = framing(index, camera.aspect)
    aimX = aimY = 0
    aimZoom = 1
  }

  function draw(t: number, dt: number, snap = false) {
    const ease = snap ? 1 : 1 - Math.exp(-dt * 3.1)
    const input = snap ? 1 : 1 - Math.exp(-dt * 10)
    position.lerp(look.fromArray(frame.eye), ease)
    target.lerp(look.fromArray(frame.target), ease)
    camera.fov = MathUtils.lerp(camera.fov, frame.fov, ease)
    yaw = MathUtils.lerp(yaw, aimX, input)
    pitch = MathUtils.lerp(pitch, aimY, input)
    zoom = MathUtils.lerp(zoom, aimZoom, input)
    camera.zoom = zoom * Math.max(1, camera.aspect / 2.38)
    camera.updateProjectionMatrix()
    camera.position.copy(position)
    camera.position.x += 0.66 * Math.sin(t * 0.17)
    camera.position.y += 0.105 * Math.sin(t * 0.56)
    camera.lookAt(target)
    camera.rotateY(yaw)
    camera.rotateX(pitch)
    sea.update(t, camera)
    fleet.update(t)
    flock.update(t)

    // Reflect only hulls and sails. Wave slopes distort this pass in water.frag.
    flock.group.visible = false
    fleet.group.scale.y = -1
    renderer.setRenderTarget(sea.mirror)
    renderer.clear()
    renderer.render(scene, camera)
    fleet.group.scale.y = 1
    flock.group.visible = true
    renderer.setRenderTarget(null)
    renderer.clear()
    renderer.render(sea.scene, camera)
    renderer.render(scene, camera)
  }

  return {
    resize,
    draw,
    setView,
    pan(dx: number, dy: number) {
      aimX = MathUtils.clamp(aimX + (dx * 0.0024) / zoom, -0.31, 0.31)
      aimY = MathUtils.clamp(aimY + (dy * 0.0024) / zoom, -0.19, 0.19)
    },
    magnify(factor: number) {
      aimZoom = MathUtils.clamp(aimZoom * factor, 0.9, 1.94)
    },
    dispose() {
      scene.traverse((obj) => {
        if (obj instanceof Mesh) {
          obj.geometry.dispose()
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material]
          materials.forEach((m) => m.dispose())
        }
      })
      fleet.cloth.dispose()
      sea.dispose()
      renderer.dispose()
    },
  }
}
