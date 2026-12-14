import { Group, MathUtils, Mesh, Vector3 } from 'three'
import { excursions } from './flight.ts'
import { humpbackGeometry } from './humpback.ts'
import { skinMaterial, splashMesh, sprayMesh, wakeMesh } from './whaleMaterials.ts'

const { smoothstep } = MathUtils
// One circuit takes roughly a minute. The calf swims on the inside track,
// following at its own cadence. The observer uses the same moving reference.
export function whalePath(t: number, calf: boolean, position: Vector3) {
  const a = 0.105 * t + 0.12 - (calf ? 0.72 + 0.14 * Math.sin(t * 0.23) : 0)
  const radius = calf ? 6.25 : 17
  position.set(-radius * Math.sin(a), 0, radius * Math.cos(a))
  return -a
}

function swimmer(calf: boolean) {
  const group = new Group()
  const body = new Mesh(humpbackGeometry(calf), skinMaterial(calf))
  const spray = sprayMesh(),
    wake = wakeMesh()
  group.scale.setScalar(calf ? 0.62 : 1)
  group.add(body, wake, spray)
  body.name = calf ? '幼鲸' : '成年鲸'
  body.renderOrder = 1
  const m = body.material.uniforms
  function update(t: number) {
    group.rotation.y = whalePath(t, calf, group.position)
    const cycle = calf ? 15.3 : 17.6
    const age = (((t + (calf ? 6.45 : 1.56)) % cycle) * 17.6) / cycle
    const rise = smoothstep(age, 0, 2.45) * (1 - smoothstep(age, 3.9, 7.1))
    const sound = smoothstep(age, 6.8, 10.4) * (1 - smoothstep(age, 11.1, 14.45))
    const deep = smoothstep(age, 10.55, 13.15) * (1 - smoothstep(age, 14.1, 17.6))
    const roll = smoothstep(age, 2.3, 4.4) * (1 - smoothstep(age, 4.4, 7.45))
    const up = smoothstep(age, 13.1, 15.1) * (1 - smoothstep(age, 15.1, 17.6))
    const stroke = t * (calf ? 1.74 : 1.29) + (calf ? 2.1 : 0)
    body.position.y = -0.96 + rise * 1.11 - sound * 1.67 - deep * 4.8 + 0.11 * Math.sin(stroke)
    body.rotation.set(
      -0.174 * roll + 0.034 * Math.sin(stroke * 0.64),
      0,
      -0.102 * rise + 0.235 * sound - 0.13 * up + 0.018 * Math.sin(stroke),
      'ZXY',
    )
    m.time.value = t
    m.beat.value.set(
      0.091 * Math.sin(stroke - 0.61) + 0.208 * sound - 0.081 * rise,
      0.148 * Math.sin(stroke - 1.41) + 0.213 * sound,
      0.21 * Math.sin(stroke - 2.04) + 0.18 * sound,
      0.112 + 0.14 * Math.sin(stroke * 0.59) + 0.164 * sound - 0.174 * roll,
    )
    wake.material.uniforms.time.value = t
    wake.material.uniforms.dive.value = Math.max(sound, deep)
    wake.material.uniforms.foam.value = (1 - deep) * (0.76 + 0.24 * rise)
    // Follow the two nostrils, but keep the plume vertical in world space.
    spray.position.set(-6.28, 2.77, 0).applyQuaternion(body.quaternion).add(body.position)
    spray.material.uniforms.age.value = age - 1.65
    spray.visible = age >= 1.65 && age < 4.31 && spray.position.y > 0
  }
  return { group, body, spray, wake, update }
}

export function createPod() {
  const group = new Group()
  const adult = swimmer(false),
    calf = swimmer(true)
  group.position.set(excursions.ocean.x, 0, excursions.ocean.z)
  group.add(adult.group, calf.group)
  const splash = splashMesh()
  adult.group.add(splash)
  return {
    group,
    adult,
    calf,
    update(t: number, breach = -1) {
      adult.update(t)
      calf.update(t)
      splash.visible = breach > 0.6 && breach < 4.8
      splash.material.uniforms.age.value = breach
      adult.wake.material.uniforms.impact.value = breach
      if (breach < 0 || breach >= 5.6) return
      const { body, wake, spray } = adult
      const weight = smoothstep(breach, 0, 0.6) * (1 - smoothstep(breach, 3.74, 5.6))
      const phase = MathUtils.clamp((breach - 0.44) / 3.34, 0, 1)
      const arc = 4 * phase * (1 - phase)
      // Push up nose first, roll onto the pale flank, then fold back under.
      body.position.y = MathUtils.lerp(body.position.y, -6 + 12.8 * arc, weight)
      const tip = 0.98 * smoothstep(phase, 0, 0.32) - 1.56 * smoothstep(phase, 0.37, 0.98)
      body.rotation.z = MathUtils.lerp(body.rotation.z, -tip, weight)
      body.rotation.x += weight * arc * 1.04
      const beat = body.material.uniforms.beat.value
      beat.x += weight * 0.14 * Math.sin(phase * 6.28)
      beat.y -= weight * 0.21 * arc
      beat.w -= weight * arc * 0.38
      wake.material.uniforms.foam.value *= 1 - weight * 0.8
      spray.visible = false
    },
  }
}
