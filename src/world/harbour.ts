import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  MathUtils,
  Mesh,
  ShaderMaterial,
} from 'three'
import { parts, type Point } from './geometry.ts'
import { hoop, oval, streetLamps } from './street.ts'
import { wrapHour } from './daylight.ts'

const smooth = MathUtils.smoothstep
const shell = 0xffefd3,
  trim = 0x207577,
  beamInk = 0x483d36
// The inshore boat keeps to the south of the quay. It is tied up overnight.
export function passage(hour: number) {
  const h = wrapHour(hour)
  return smooth(h, 6.14, 7.25) * (1 - smooth(h, 16.51, 17.83))
}

function cutter() {
  const p = parts()
  const { box, beam, quad } = p
  const sections = [
    [-3.4, 0.62, 0.08],
    [-2.9, 1, 0.03],
    [-1.4, 1.21, 0],
    [0.9, 1.24, 0],
    [2.34, 0.91, 0.12],
    [3.36, 0.3, 0.35],
    [3.75, 0.013, 0.5],
  ]
  const colours = [0x4a3a37, 0xa93325, trim, shell, trim, 0x995131]
  function hull(i: number, j: number, s: number): Point {
    const [x, b, tip] = sections[i]
    return [
      x,
      [-0.39, -0.06, 0.14, 0.64, 0.81, 0.95, 1.05][j] + tip * (0.36 + j * 0.107),
      s * b * [0.41, 0.79, 0.91, 1, 1, 1.015, 1.02][j],
    ]
  }
  for (let i = 0; i < sections.length - 1; i++) {
    for (const s of [-1, 1]) {
      for (let j = 0; j < 6; j++)
        quad(
          hull(i, j, s),
          hull(i + 1, j, s),
          hull(i + 1, j + 1, s),
          hull(i, j + 1, s),
          colours[j],
          0.96 - 0.04 * i,
        )
      beam(hull(i, 6, s), hull(i + 1, 6, s), 0.057, 0xd19660)
    }
    quad(hull(i, 6, 1), hull(i, 6, -1), hull(i + 1, 6, -1), hull(i + 1, 6, 1), 0xcb8954)
  }
  for (let j = 0; j < 6; j++)
    quad(hull(0, j, 1), hull(0, j, -1), hull(0, j + 1, -1), hull(0, j + 1, 1), colours[j])
  box(0.58, 1.871, 0, 2.02, 1.71, 1.76, shell)
  box(0.58, 1.292, 0, 2.08, 0.45, 1.82, trim)
  box(0.58, 2.184, 0, 2.06, 0.838, 1.8, 0x234361)
  for (const i of [-1, 0, 1]) {
    box(0.58 + i, 2.175, 0, 0.119, 0.94, 1.86, shell)
    box(0.58, 2.175, i * 0.83, 2.12, 0.94, 0.092, shell)
  }
  box(0.58, 2.786, 0, 2.48, 0.168, 2.18, 0xdd4930)
  box(0.58, 2.887, 0, 2.29, 0.059, 1.97, shell)
  box(0.304, 3.216, 0, 0.335, 0.688, 0.32, beamInk)
  box(0.304, 3.512, 0, 0.396, 0.105, 0.418, 0xc83b24)
  beam([-1.28, 1, 0], [-1.28, 4.92, 0], 0.063, 0x92613e)
  beam([-1.28, 4.59, 0], [3.45, 1.55, 0], 0.017, beamInk)
  beam([-1.28, 4.59, 0], [-3.18, 1.19, 0], 0.021, beamInk)
  p.tri([-1.28, 4.8, 0], [-2.38, 4.493, 0.13], [-1.28, 4.212, 0], 0xe94121)
  for (const s of [-1, 1]) {
    for (const i of [-2.48, -1.49, 1.29]) {
      const z = 1.22 * s
      hoop(p, i, 0.716, z, 0.206, 0.066, 0x2b373f)
      beam([i, 0.937, z], [i, 1.143, z - 0.24 * s], 0.026, 0xdbba8b)
    }
    hoop(p, 0.584, 1.62, s * 0.993, 0.303, 0.071, 0xe34929, shell)
  }
  for (const x of [-2.79, -2.05])
    for (const z of [-0.47, 0.47]) {
      box(x, 1.32, z, 0.669, 0.49, 0.697, 0xa36b42)
      for (let j = 0; j < 3; j++) box(x, 1.15 + 0.156 * j, z, 0.7, 0.115, 0.724, 0xf1b66b)
      oval(p, x, 1.64, z, 0.25, 0.218, 0.224, x < -2.5 ? 0xe2582b : 0xfbe7bd)
    }
  const mesh = p.finish()
  const lights = parts()
  lights.box(0.58, 2.184, 0, 2.074, 0.829, 1.805, 0xffc362)
  const cabin = lights.finish()
  cabin.userData.emissive = true
  cabin.material.transparent = true
  mesh.add(cabin)
  mesh.name = '归港的小渔船'
  return { mesh, cabin }
}

// A single billboard batch for the drifting wisps and another for the lamps.
function softPoints(count: number, glow: boolean) {
  const geometry = new BufferGeometry()
  const coords = new BufferAttribute(new Float32Array(count * 4 * 3), 3)
  const uv = new BufferAttribute(new Float32Array(count * 4 * 2), 2)
  const tint = new BufferAttribute(new Float32Array(count * 4 * 4), 4)
  const indices: number[] = []
  for (let i = 0; i < count; i++) {
    const j = 4 * i
    indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position', coords)
  geometry.setAttribute('uv', uv)
  geometry.setAttribute('color', tint)
  const material = new ShaderMaterial({
    vertexColors: true,
    uniforms: { glow: { value: glow ? 1 : 0 }, power: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
  varying vec4 ink;
  varying vec2 corner;

  void main(){
    vec4 center=modelViewMatrix*vec4(position,1.);
    center.xy+=uv;
    center.z+=.24;
    gl_Position=projectionMatrix*center;
    ink=color;
    ink.a*=(1.-smoothstep(58.,116.,-center.z));
    corner=sign(uv);
  }`,
    fragmentShader: `
  varying vec2 corner;

  varying vec4 ink;
  uniform float glow,power;
  void main(){
   float d=dot(corner,corner);
   float a=pow(max(0.,1.-d),2.);
   gl_FragColor=vec4(ink.rgb,a*ink.a*power*mix(1.,exp(-3.*d),glow));
  }`,
  })
  if (glow) material.blending = AdditiveBlending
  const mesh = new Mesh(geometry, material)
  mesh.userData.emissive = true
  mesh.renderOrder = 2
  mesh.frustumCulled = false
  function place(i: number, x: number, y: number, z: number, size: number, a: number) {
    for (let k = i * 4; k < i * 4 + 4; k++) {
      coords.setXYZ(k, x, y, z)
      uv.setXY(k, k % 2 ? size : -size, k % 4 < 2 ? -size : size)
      tint.setXYZW(k, 1, glow ? 0.531 : 0.953, glow ? 0.16 : 0.864, a)
    }
  }
  function flush() {
    coords.needsUpdate = uv.needsUpdate = tint.needsUpdate = true
  }
  return { mesh, place, flush }
}

export function harbour(ground: (x: number, z: number) => number) {
  const group = new Group(),
    { mesh: boat, cabin } = cutter(),
    smoke = softPoints(36, false),
    halos = softPoints(streetLamps.length + 2, true)
  const ovens = [
    [18, 13.2, 5.2, 1],
    [11.3, 8.3, 6.51, 2],
    [17, 0, 5.9, 1],
  ].map(([x, z, w, n]) => [x + w * 0.27, ground(x, z) + n * 2.4 + 1.4 + w * 0.31, z - 0.63])
  streetLamps.forEach(([x, z, h], i) => halos.place(i, x, (h ?? ground(x, z)) + 2.6, z, 1.55, 0.54))
  for (let i = 0; i < 2; i++)
    halos.place(streetLamps.length + i, 16.52 + 2.96 * i, ground(18, 13.2) + 1.44, 15.71, 1.65, 0.256)
  halos.flush()
  group.add(boat, smoke.mesh, halos.mesh)
  return {
    group,
    update(t: number, h: number, lamps: number) {
      const distance = passage(h)
      cabin.visible = lamps > 0.001
      cabin.material.opacity = lamps
      boat.position.set(37 + distance * 43, 0.043 + 0.078 * Math.sin(1.34 * t), 10.08 + distance * 74)
      boat.rotation.set(
        0.053 * Math.sin(t * 1.132),
        -0.055 -
          0.989 * smooth(distance, 0, 0.2) +
          Math.PI * smooth(h, 11, 13) * smooth(distance, 0, 0.16),
        0.029 * Math.sin(t * 1.045),
        'YXZ',
      )
      halos.mesh.visible = lamps > 0.008
      halos.mesh.material.uniforms.power.value = lamps
      const breakfast = smooth(h, 4.95, 5.88) * (1 - smooth(h, 10.61, 12.26))
      const supper = smooth(h, 15.96, 17.2) * (1 - smooth(h, 19.1, 20.2))
      smoke.mesh.visible = breakfast + supper > 0.001
      if (!smoke.mesh.visible) return
      for (let i = 0; i < 36; i++) {
        const k = Math.floor(i / 12),
          [x, y, z] = ovens[k]
        const u = (i / 12 + t * (0.167 + k * 0.021)) % 1
        const wind = u * u * (3.68 + 0.52 * Math.sin(t * 0.73 + k))
        const opacity = k === 0 ? breakfast + 0.47 * supper : 0.55 * breakfast + supper
        smoke.place(
          i,
          x + wind + 0.16 * Math.sin(u * 9 + t * 0.8),
          y + 0.08 + u * 4.46,
          z + wind * 0.67,
          0.374 + u * 0.929,
          0.299 * opacity * (1 - u) * smooth(u, 0, 0.18),
        )
      }
      smoke.flush()
    },
  }
}
