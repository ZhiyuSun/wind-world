import { MathUtils, Matrix4, Quaternion, Spherical, Vector3, type PerspectiveCamera } from 'three'

// The simulation stays still. Keep the lens and framing of the incoming camera.
export function photoRig(camera: PerspectiveCamera) {
  const center = new Vector3(),
    offset = new Vector3(),
    polar = new Spherical()
  const keys = new Set<string>()
  const tilt = new Quaternion()
  let active = false,
    auto = false,
    arc = 0,
    phase = 0,
    base = 0
  const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b))
  function stop() {
    auto = false
    phase = 0
  }
  function clear() {
    keys.clear()
  }
  return {
    get active() {
      return active
    },
    get auto() {
      return auto
    },
    get moving() {
      return auto || keys.size > 0
    },
    begin(subject: Vector3, arcLimit = 0) {
      stop()
      clear()
      active = true
      arc = arcLimit
      const radius = camera.position.distanceTo(subject)
      camera.getWorldDirection(center).multiplyScalar(Math.max(0.6, radius)).add(camera.position)
      polar.setFromVector3(offset.subVectors(camera.position, center))
      // Preserve the bank of a turning plane when freezing a shot.
      const horizon = new Matrix4().lookAt(camera.position, center, camera.up)
      tilt.setFromRotationMatrix(horizon).invert().multiply(camera.quaternion)
    },
    end() {
      active = false
      stop()
      clear()
    },
    clear,
    toggle() {
      auto = !auto
      base = polar.theta
      phase = 0
    },
    key(code: string, down: boolean) {
      if (!active || !['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(code)) return false
      if (down) keys.add(code)
      else keys.delete(code)
      return true
    },
    drag(dx: number, dy: number) {
      stop()
      polar.theta -= dx * 0.005
      polar.phi = MathUtils.clamp(polar.phi - dy * 0.005, 0.08, Math.PI - 0.08)
    },
    zoom(factor: number) {
      polar.radius = MathUtils.clamp(polar.radius / factor, 0.48, 165)
    },
    apply(dt: number) {
      if (auto) {
        phase += dt
        // A short tracking arc avoids passing through the bakery on close-ups.
        polar.theta = base + (arc ? arc * Math.sin(phase * 0.32) : phase * 0.165)
      }
      if (keys.size) {
        const step = dt * MathUtils.clamp(polar.radius * 0.6, 1, 22)
        const forward = axis('KeyW', 'KeyS') * step,
          right = axis('KeyD', 'KeyA') * step
        const s = Math.sin(polar.theta),
          c = Math.cos(polar.theta)
        center.x += right * c - forward * s
        center.z -= right * s + forward * c
        center.y = MathUtils.clamp(center.y + step * axis('KeyE', 'KeyQ'), 0.18, 155)
      }
      camera.position.setFromSpherical(polar).add(center)
      camera.position.y = Math.max(0.38, camera.position.y)
      camera.lookAt(center)
      camera.quaternion.multiply(tilt)
    },
  }
}
