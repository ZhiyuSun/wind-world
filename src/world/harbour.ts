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
import { swell, east, south } from './breeze.ts'
import { harbourOrigin } from './bench.ts'
import { passage, hullX, hullZ, hullYaw } from './homeward.ts'
export { passage } from './homeward.ts'

const smooth = MathUtils.smoothstep
const shell = 0xffefd3,
  trim = 0x207577,
  beamInk = 0x483d36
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
  // Wheelhouse trim, bow rail and a drying line above the catch.
  for (const s of [-1, 1]) {
    for (const x of [-0.33, 0.23, 0.86, 1.49]) box(x, 2.18, s * 0.914, 0.055, 0.86, 0.05, 0xf2d69a)
    for (const x of [-0.41, 1.57]) box(x, 2.18, s * 0.43, 0.1, 0.88, 0.06, 0xf2d69a)
    box(0.58, 2.62, s * 0.95, 2.19, 0.085, 0.105, 0x744631)
    box(0.58, 1.75, s * 0.94, 2.19, 0.07, 0.1, 0xc69258)
    let prev: Point | undefined
    for (const i of [3, 4, 5, 6]) {
      const a = hull(i, 6, s)
      const b: Point = [a[0], a[1] + 0.44, a[2]]
      beam(a, b, 0.026, 0xe7d6b3)
      if (prev) beam(prev, b, 0.036, 0xe7d6b3)
      prev = b
    }
    for (let j = 0; j < 3; j++) {
      const x = -2.98 + j * 0.59
      beam([x, 1.09, 0.85 * s], [x, 1.73, 0.85 * s], 0.039, beamInk)
      if (j) beam([x - 0.59, 1.69, 0.85 * s], [x, 1.69, 0.85 * s], 0.033, 0xeac383)
    }
    box(-0.12, 3, s * 0.87, 0.27, 0.18, 0.18, s > 0 ? 0xf14f32 : 0x52b697)
    beam([-1.28, 3.7, 0], [-1.28, 3.7, 0.93 * s], 0.039, 0xb28b55)
    beam([-1.28, 3.7, 0.93 * s], [-2.89, 1.72, 0.85 * s], 0.013, beamInk)
    for (let j = 0; j < 3; j++) {
      const x = -1.62 - j * 0.42
      const y = 3.7 - ((3.7 - 1.72) * (Math.abs(x) - 1.28)) / 1.61
      beam([x, y, s * 0.89], [x, y - 0.19, s * 0.89], 0.018, beamInk)
      oval(p, x, y - 0.25, s * 0.89, 0.099, 0.144, 0.099, j === 1 ? shell : 0xf29b3c)
    }
  }
  for (let i = 0; i < 5; i++) box(-3.401, 0.28 + i * 0.089, 0, 0.015, 0.013, 1.12, 0xbda285)
  box(-3.424, 0.69, 0, 0.07, 0.38, 0.48, 0x9c5335)
  beam([-3.42, 0.6, 0], [-3.52, -0.1, 0], 0.069, 0x445155)
  // The cloth shares the mast's motion but flexes independently in the breeze.
  const flag = parts()
  for (let i = 0; i < 10; i++) {
    const edge = (j: number, s: number): Point => [
      -1.28 - j * 0.134,
      4.51 + (1 - j / 10) * 0.32 * s,
      0,
    ]
    flag.quad(edge(i, 1), edge(i, -1), edge(i + 1, -1), edge(i + 1, 1), i === 2 ? shell : 0xee4728)
  }
  const pennant = flag.finish()
  const attr = pennant.geometry.getAttribute('position')
  const rest = attr.array.slice()
  function flutter(t: number) {
    for (let i = 0; i < attr.count; i++) {
      const s = -rest[i * 3] - 1.28
      attr.setY(i, rest[i * 3 + 1] + s * (0.082 * Math.sin(6 * s - 4 * t) - 0.068))
      attr.setZ(i, 0.165 * s * Math.sin(4.2 * s - 5.1 * t))
    }
    attr.needsUpdate = true
  }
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
  // Glazing sits proud of the timber panels at both ends of the wheelhouse.
  const lights = parts()
  for (const s of [-1, 1]) {
    for (const j of [-1, 0, 1]) {
      const x = 0.58 + s * 1.07,
        z = j * 0.55
      box(x, 2.2, z, 0.04, 0.77, 0.51, 0x995c39)
      box(x + s * 0.024, 2.2, z, 0.024, 0.69, 0.45, 0x234361)
      lights.box(x + s * 0.041, 2.2, z, 0.012, 0.69, 0.45, 0xffc362)
      box(x + s * 0.052, 2.41, z, 0.014, 0.033, 0.45, 0x9cb0a3)
    }
    box(0.58 + s * 1.12, 1.77, 0, 0.11, 0.074, 1.81, 0xa66a44)
    box(0.58 + s * 1.12, 2.63, 0, 0.11, 0.05, 1.86, 0x824d33)
  }
  box(-0.525, 1.43, 0, 0.068, 0.6, 0.53, 0x81472d)
  for (let i = 0; i < 4; i++) box(-0.57, 1.43, -0.19 + i * 0.125, 0.033, 0.54, 0.11, 0xc68c58)
  oval(p, -0.614, 1.54, 0.135, 0.035, 0.035, 0.035, 0xffc248)
  const mesh = p.finish()
  lights.box(0.58, 2.184, 0, 2.074, 0.829, 1.805, 0xffc362)
  const cabin = lights.finish()
  cabin.userData.emissive = true
  cabin.material.transparent = true
  mesh.add(cabin, pennant)
  mesh.name = '归港的小渔船'
  return { mesh, cabin, flutter }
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
    { mesh: boat, cabin, flutter } = cutter(),
    smoke = softPoints(36, false),
    halos = softPoints(streetLamps.length + 2, true)
  const ovens = [
    [18, 13.2, 5.2, 1],
    [11.3, 8.3, 6.51, 2],
    [17, 0, 5.9, 1],
  ].map(([x, z, w, n]) => [x + w * 0.27, ground(x, z) + n * 2.4 + 1.4 + w * 0.31, z - 0.63])
  streetLamps.forEach(([x, z, h], i) => halos.place(i, x, (h ?? ground(x, z)) + 2.6, z, 1.55, 0.54))
  for (let i = 0; i < 2; i++)
    halos.place(
      streetLamps.length + i,
      16.52 + 2.96 * i,
      ground(18, 13.2) + 1.44,
      15.71,
      1.65,
      0.256,
    )
  halos.flush()
  group.add(boat, smoke.mesh, halos.mesh)
  return {
    group,
    update(t: number, h: number, lamps: number, oven?: number) {
      const distance = passage(h)
      flutter(t)
      cabin.visible = lamps > 0.001
      cabin.material.opacity = lamps
      boat.position.set(
        hullX(distance) - harbourOrigin.x,
        0.043 + 0.078 * Math.sin(1.34 * t),
        hullZ(distance) - harbourOrigin.z,
      )
      boat.rotation.set(
        0.053 * Math.sin(t * 1.132),
        hullYaw(h, distance),
        0.029 * Math.sin(t * 1.045),
        'YXZ',
      )
      halos.mesh.visible = lamps > 0.008
      halos.mesh.material.uniforms.power.value = lamps
      const breakfast = smooth(h, 4.95, 5.88) * (1 - smooth(h, 10.61, 12.26))
      const supper = smooth(h, 15.96, 17.2) * (1 - smooth(h, 19.1, 20.2))
      smoke.mesh.visible = breakfast + supper > 0.001
      if (!smoke.mesh.visible) return
      const gust = swell(harbourOrigin.x + 18, harbourOrigin.z + 13, t)
      for (let i = 0; i < 36; i++) {
        const k = Math.floor(i / 12),
          [x, y, z] = ovens[k]
        const u = (i / 12 + t * (0.167 + k * 0.021)) % 1
        const wind = u * u * (2.52 + 1.86 * gust + 0.54 * Math.sin(t * 0.73 + k))
        const curl = (0.09 + u * 0.29) * Math.sin(11 * u - t * 1.7 + k * 2)
        const opacity = k === 0 ? (oven ?? breakfast) + 0.47 * supper : 0.55 * breakfast + supper
        smoke.place(
          i,
          x + wind * east + curl,
          y + 0.08 + u * 4.46,
          z + wind * south - curl,
          0.32 + u * (1.17 + 0.14 * Math.sin(u * 14 + k)),
          0.299 * opacity * (1 - u) * smooth(u, 0, 0.18),
        )
      }
      smoke.flush()
    },
  }
}
