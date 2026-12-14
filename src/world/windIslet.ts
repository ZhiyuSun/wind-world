import { valueNoise } from './noise.ts'
import {
  Group,
  MathUtils,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  AdditiveBlending,
  DoubleSide,
  type Vector3,
} from 'three'
import { gust as gustStrength, islet, kiteX, kiteY, kiteZ, mooring } from './chimes.ts'
import { parts, type Point } from './geometry.ts'
import { sunlight } from './sunlight.ts'
import { shoreMap } from './reefTide.ts'

const tau = Math.PI * 2
const wood = 0x835439,
  dark = 0x493829,
  plaster = 0xffedc3,
  turquoise = 0x287776,
  roof = 0xce5032
function headland() {
  const { tri, quad, beam, box, finish } = parts()
  const { shoal, tide } = shoreMap()
  let seed = 15121
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (inks: number[]) => inks[Math.floor(rand() * inks.length)]
  const stone = [0x96877b, 0xc1b29b, 0xd2bc98, 0xb2a28f]
  const greens = [0x82963c, 0xa7b641, 0xbcc249, 0x96aa3f]
  // Stacked shelves, each rim cut back along the same vertical joints.
  function crag(x: number, z: number, w: number, d: number, h: number, grass = false) {
    const n = w > 6 ? 33 : 9
    const phase = rand() * tau
    const ink = pick(stone)
    const rim = Array.from({ length: n }, (_, i) => {
      const a = phase + ((i + rand() * 0.31) * tau) / n
      const size = 0.88 + 0.24 * rand()
      return [Math.cos(a) * size, Math.sin(a) * size, rand()]
    })
    let prev: Point[] = []
    for (const [level, r] of w < 3
      ? [
          [0, 1],
          [0.44, 0.88],
          [0.53, 0.97],
          [0.99, 0.79],
          [1, 0.66],
        ]
      : [
          [0, 1],
          [0.17, 0.98],
          [0.43, 0.89],
          [0.46, 0.94],
          [0.71, 0.87],
          [0.75, 0.91],
          [0.93, 0.84],
          [0.99, 0.79],
          [1, 0.71],
        ]) {
      const ring: Point[] = rim.map(([u, v, k]) => [
        x + w * r * u,
        h * level - (1 - level) * 0.13 - k * 0.22,
        z + d * r * v,
      ])
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        const [u, v, k] = rim[i]
        if (prev.length)
          quad(
            prev[i],
            prev[j],
            ring[j],
            ring[i],
            grass && level >= 0.99 ? 0x718536 : ink,
            (level < 0.18 ? 0.36 : level === 0.46 || level === 0.75 ? 0.57 : 0.89) *
              (0.74 - u * 0.28 + v * 0.17 + k * 0.25),
          )
        if (level === 1) tri(ring[i], ring[j], [x, h, z], grass ? 0xa4b445 : ink, 0.92 + k * 0.12)
      }
      prev = ring
    }
    shoal(x, z, w * 0.97, d * 0.97)
  }
  crag(-2, -1, 18.2, 14, 6.7, true)
  crag(10, 1, 11, 10, 5.3, true)
  crag(-12, -4, 9.5, 10, 7.8, true)
  crag(-3, 10, 9, 5, 3.1, true)
  for (let i = 0; i < 53; i++) {
    const a = (i * tau) / 53,
      r = 0.85 + rand() * 0.33
    const x = 18 * Math.cos(a) * r,
      z = 13 * Math.sin(a) * r
    if (z > 6 && Math.abs(x - 2) < 3) continue
    const k = rand() ** 2
    crag(x, z, 1.35 + 2.1 * k, 1 + 2 * k, 0.38 + 3.45 * k, k > 0.73)
  }
  for (let i = 0; i < 35; i++) {
    const a = (i * tau) / 35,
      x = 15 * Math.cos(a) - 2,
      z = 11.8 * Math.sin(a) - 1
    if (z > 0 && Math.abs(x - 2) < 3.6) continue
    const r = 0.55 + rand() * 1.53
    crag(x, z, r, r * 0.93, 2.8 + rand() * 3.37, rand() > 0.32)
  }
  // A wind-trained pine. Branches lean seaward, with overlapping crowns.
  function crown(x: number, y: number, z: number, r: number, h: number, ink: number) {
    const ring = (i: number): Point => [
      x + Math.sin((i * tau) / 9) * r,
      y + 0.13 * Math.cos((i * tau) / 3),
      z + Math.cos((i * tau) / 9) * r * 0.81,
    ]
    for (let i = 0; i < 9; i++) {
      const a = ring(i),
        b = ring(i + 1)
      tri(a, b, [x - 0.18 * r, y + h, z], ink, 0.82 + 0.25 * rand() - 0.26 * Math.sin((i * tau) / 9))
      tri(b, a, [x, y - h * 0.48, z], ink, 0.5)
    }
  }
  function pine(x: number, y: number, z: number, size: number) {
    const point = (a: number, b: number, c: number): Point => [x + a * size, y + b * size, z + c * size]
    beam(point(0, -0.6, 0), point(-0.7, 4.8, 0.2), 0.49 * size, dark)
    beam(point(-0.7, 4.7, 0.2), point(-2.7, 7.3, 0.4), 0.33 * size, wood)
    for (const [u, v, w] of [
      [-4.6, 5.5, 0],
      [1.25, 5.3, 1],
      [-2.1, 6.4, 2],
      [-2, 7.2, -1.8],
      [-4.4, 7.8, 0.3],
      [-2, 8.1, 0],
    ]) {
      beam(point(-0.8, 4.1, 0), point(u, v, w), 0.18 * size, wood)
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12,
          r = rand() * 1.9
        const [cx, cy, cz] = point(u + Math.cos(a) * r, v + rand() * 0.91, w + Math.sin(a) * r)
        crown(
          cx,
          cy,
          cz,
          (1.1 + rand()) * size,
          (0.82 + 0.5 * rand()) * size,
          pick([0x316449, 0x428044, 0x709039, 0x507c35]),
        )
      }
    }
  }
  pine(-10, 7.61, -3, 1)
  pine(11, 5.15, -3, 0.69)
  pine(-8, 6.4, 3, 0.47)
  for (let i = 0; i < 124; i++) {
    const a = rand() * tau
    const x = 11 * Math.cos(a) - 2,
      z = 8 * Math.sin(a) - 1
    if (z > 0 && Math.abs(x - 2) < 3) continue
    crown(x, 6.62, z, 0.5 + rand(), 0.4 + rand(), pick([0x638536, 0x7f9a34, 0x50733a]))
  }
  for (let i = 0; i < 820; i++) {
    const a = rand() * tau,
      r = 0.8 + rand() * 0.2
    const x = -2 + 13.5 * Math.cos(a) * r,
      z = -1 + 10 * Math.sin(a) * r
    if (z > 0 && Math.abs(x - 2) < 1.68) continue
    const h = 0.24 + rand() * 0.61
    const color = pick(greens)
    tri([x - 0.14, 6.25, z], [x + 0.12, 6.29, z], [x + 0.26, 6.45 + h, z], color)
    tri([x, 6.21, z - 0.13], [x, 6.28, z + 0.17], [x - 0.12, 6.55 + h, z], color, 0.75)
  }
  // White and buttercup-yellow wildflowers along the path.
  for (let i = 0; i < 1100; i++) {
    const x = rand() * 18 - 10,
      z = rand() * 7 + 1
    if (Math.hypot((x + 2) / 12.4, (z + 1) / 9.4) > 0.97 || Math.abs(x - 2) < 1.5) continue
    const y = 6.69 - Math.hypot(x + 2, z) * 0.011
    const h = 0.12 + rand() * 0.38
    tri([x - 0.09, y - 0.24, z], [x + 0.04, y - 0.24, z], [x + 0.16, y + h, z + 0.08], pick(greens))
    if (rand() > 0.65)
      quad(
        [x, y + h, z],
        [x + 0.13, y + h - 0.05, z + 0.08],
        [x + 0.24, y + h + 0.06, z],
        [x + 0.1, y + h + 0.12, z - 0.07],
        rand() < 0.54 ? 0xffcb32 : 0xfff9cb,
      )
  }
  // The keeper's cottage and a timber dormer.
  box(0.5, 8.3, -2, 8.6, 4.1, 6.4, plaster)
  for (const s of [-1, 1]) {
    const x = 0.5 + s * 4.31
    tri([x, 10.32, -5.2], [x, 10.32, 1.2], [x, 13.65, -2], plaster, s === 1 ? 0.71 : 0.94)
    const slope = (a: number, u: number): Point => [a, 13.78 - 3.69 * u, -2 + s * 3.96 * u]
    quad(slope(-4.45, 0), slope(5.45, 0), slope(5.45, 1), slope(-4.45, 1), roof, s === 1 ? 0.96 : 0.71)
    for (let i = 0; i <= 33; i++) {
      const u = -4.45 + i * 0.3
      beam(slope(u, 0), slope(u, 1), 0.075, pick([0xe76b3c, 0xba4826, 0xde613c]))
    }
    beam(slope(-4.45, 1), slope(5.45, 1), 0.16, dark)
    for (const a of [-4.45, 5.45]) beam(slope(a, 0), slope(a, 1), 0.135, wood)
    for (const z of [-4, -0.35]) {
      box(x, 8.66, z, 0.14, 1.86, 1.43, wood)
      box(x + s * 0.08, 8.66, z, 0.1, 1.56, 1.11, 0x235064)
      box(x + s * 0.14, 8.65, z, 0.08, 1.7, 0.08, plaster)
    }
  }
  beam([-4.55, 13.87, -2], [5.55, 13.87, -2], 0.2, 0xea7c43)
  box(-2.51, 13, -3.45, 1.25, 3.65, 1.13, 0xbe7955)
  box(-2.51, 14.8, -3.45, 1.57, 0.32, 1.47, roof)
  box(0.6, 8.06, 1.27, 1.57, 3, 0.18, turquoise)
  box(0.6, 8.65, 1.39, 0.85, 0.98, 0.08, 0x19394b)
  box(1.12, 7.7, 1.43, 0.17, 0.17, 0.12, 0xffba39)
  for (const x of [-1.94, 3.17]) {
    box(x, 8.67, 1.24, 1.55, 1.93, 0.14, wood)
    box(x, 8.67, 1.34, 1.23, 1.61, 0.1, 0x143b53)
    for (const s of [-1, 1]) {
      box(x + 1.04 * s, 8.67, 1.32, 0.51, 1.89, 0.17, turquoise)
      for (let i = 0; i < 6; i++) box(x + 1.04 * s, 8.08 + 0.23 * i, 1.42, 0.43, 0.045, 0.06, 0x205e60)
    }
    box(x, 8.67, 1.46, 1.42, 0.085, 0.08, plaster)
    box(x, 8.67, 1.46, 0.09, 1.75, 0.08, plaster)
    box(x, 7.64, 1.52, 1.81, 0.36, 0.64, roof)
    for (let i = 0; i < 7; i++)
      crown(x - 0.69 + 0.23 * i, 7.96, 1.61, 0.19, 0.18, i % 2 ? 0xeb4123 : 0xffaf24)
  }
  // Steps connect the porch to the landing, with a rail along its windward edge.
  const tread = (z: number) => 6.78 - Math.min(5.9, Math.max(0, (z - 10.1) * 0.73))
  const path = (z: number) => 2 - 1.42 * Math.exp(-(z - 2) * 0.66)
  for (let i = 0; i < 37; i++) {
    const z = 2 + i * 0.45,
      y = tread(z)
    const x = path(z)
    box(x, y - 0.26, z, 2.62, 0.52, 0.47, i < 31 ? 0xe9cd9a : wood)
    if (i % 3 === 0) {
      if (z > 9) for (const u of [-1, 1]) beam([x + u, 0, z], [x + u, y - 0.23, z], 0.19, wood)
      beam([x - 1.28, y - 0.4, z], [x - 1.28, y + 1, z], 0.084, wood)
      if (i < 36)
        beam(
          [x - 1.28, y + 0.95, z],
          [path(z + 1.35) - 1.28, tread(z + 1.35) + 0.95, z + 1.35],
          0.065,
          wood,
        )
    }
  }
  for (let i = 0; i < 16; i++) {
    box(2, 0.77, 18.65 + 0.32 * i, 3.6, 0.21, 0.3, i % 2 ? 0xad754b : 0xc68f5d)
    if (i % 5 === 0)
      for (const x of [0.35, 3.65])
        beam([x, 0, 18.65 + 0.32 * i], [x, 1.5, 18.65 + 0.32 * i], 0.16, dark)
  }
  // A rack of glass bells and long paper tags.
  for (const x of [5.7, 9.7]) beam([x, 4.9, 5], [x, 10.53, 5], 0.145, wood)
  beam([5, 10.37, 5], [10.4, 10.37, 5], 0.17, dark)
  beam([mooring.x, 5, 5], [mooring.x, mooring.y, 5], 0.15, wood)
  const land = finish()
  sunlight(land)
  land.material.transparent = true
  land.material.forceSinglePass = true
  const shade = land.material.onBeforeCompile
  land.material.onBeforeCompile = (shader, renderer) => {
    shade.call(land.material, shader, renderer)
    shader.fragmentShader =
      valueNoise +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 p=vec2(town.x+town.z*.58,town.y+town.z*.11);
      float wash=noise(p*1.73);
      float grit=noise(p*7.+wash*.69);
      float fine=noise(p*23.+grit);
      float bed=town.y+.12*sin(town.x*1.1)+.2*sin(town.z*1.7)+town.x*.09+wash*.18+grit*.065;
      float gapLine=abs(fract(bed*1.64)-.5);
      float layer=(1.-smoothstep(.02,.08+min(.18,fwidth(bed)),gapLine))*smoothstep(.25,.64,grit);
      float crack=abs(fract(p.x*.53+town.y*.1+.13*wash+.05*grit)-.5);
      float split=(1.-smoothstep(.003,.018+min(.12,fwidth(crack)),crack))*smoothstep(.26,.67,wash);
      float cliff=1.-smoothstep(5.9,6.55,town.y);
      outgoingLight*=1.+.17*(fine-.5)+.19*(grit-.5)+.24*(wash-.5)-cliff*(.39*layer+.55*split);
      float wet=1.-smoothstep(.22,1.5,town.y+grit*.48);
      outgoingLight*=mix(vec3(1.),vec3(.34,.46,.59),wet);
      outgoingLight*=mix(vec3(1.),vec3(.48,.69,.24),smoothstep(.61,.92,wash*.72+grit*.36)*cliff);
      #include <opaque_fragment>`,
      )
  }
  return { land, surf: tide() }
}

function paperKite() {
  const { tri, beam, finish } = parts()
  const nose: Point = [0, 2.74, 0],
    tail: Point = [0, -3.37, 0],
    centre: Point = [0, 0.58, 0.41]
  for (const s of [-1, 1]) {
    const tip: Point = [s * 2.52, 0.74, -0.32]
    tri(nose, tip, centre, 0xffdc32)
    tri(centre, tip, tail, s > 0 ? 0xffbc0a : 0xffcc14)
    const edge: Point = [s * 1.22, -1.38, -0.11]
    tri([0, 0.45, 0.45], [s * 1.31, -1.31, -0.032], edge, 0xe84728)
    beam(nose, tip, 0.044, 0xf08c11)
    beam(tail, tip, 0.048, 0xe45023)
    beam(centre, tip, 0.034, 0xfff9cd)
  }
  beam(nose, centre, 0.044, 0xfff9cd)
  beam(centre, tail, 0.044, 0xfff9cd)
  const kite = finish()
  kite.userData.emissive = true
  kite.material.transparent = true
  kite.material.forceSinglePass = true
  const ribbons = [-1, 1].map((s) => {
    let parent = kite
    return Array.from({ length: 12 }, (_, i) => {
      const piece = parts()
      piece.quad(
        [-0.12, 0, 0],
        [0.12, 0, 0],
        [0.09, -0.68, 0],
        [-0.09, -0.68, 0],
        s === 1 ? 0xff4922 : 0xffed9e,
      )
      const link = piece.finish()
      link.userData.emissive = true
      link.position.set(i ? 0 : s * 0.16, i ? -0.65 : -3.12, 0)
      parent.add(link)
      parent = link
      return link
    })
  })
  const cord = parts()
  cord.beam([0, 0, 0], [0, 0, 1], 0.023, 0xfff3ce)
  const string = cord.finish()
  string.position.set(mooring.x, mooring.y, mooring.z)
  return {
    kite,
    string,
    move(t: number, u: number, x: number, z: number) {
      kite.position.set(kiteX(t) + x * u, kiteY(t) + u * 1.6, kiteZ + z * u)
      kite.rotation.set(
        -0.23 + 0.09 * Math.sin(t),
        -0.35 + 0.22 * Math.cos(t * 0.41),
        0.21 * Math.sin(t * 0.88),
      )
      string.scale.z = string.position.distanceTo(kite.position)
      // Both meshes share a translated parent, so use local coordinates here.
      string.rotation.set(
        Math.atan2(mooring.y - kite.position.y, kite.position.z - mooring.z),
        Math.asin((kite.position.x - mooring.x) / string.scale.z),
        0,
      )
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 12; i++) {
          const link = ribbons[j][i]
          link.rotation.z = i === 0 ? (j ? -0.42 : 0.42) : 0.125 * Math.sin(t * 3.2 - i * 0.59 + j)
          link.rotation.x = i === 0 ? 1.03 : 0.12 * Math.cos(t * 2.42 - i * 0.55 + j)
        }
    },
  }
}

export function createWindIslet() {
  const group = new Group()
  group.position.set(islet.x, 0, islet.z)
  const { land, surf } = headland()
  const { kite, string, move } = paperKite()
  const panes = parts()
  for (const x of [-1.94, 3.17]) panes.box(x, 8.67, 1.405, 1.21, 1.59, 0.024, 0xffce71)
  panes.box(0.6, 8.65, 1.445, 0.83, 0.95, 0.024, 0xffcb69)
  for (const s of [-1, 1])
    for (const z of [-4, -0.35]) panes.box(0.5 + s * 4.95, 8.66, z, 0.026, 1.54, 1.1, 0xffbd52)
  const windows = panes.finish()
  windows.userData.emissive = true
  windows.material.transparent = true
  const glow = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: { strength: { value: 0 } },
      vertexShader: `
      varying vec2 d;
      void main(){
        d=uv*2.-1.;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=d*9.;
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      varying vec2 d;
      uniform float strength;
      void main(){
        float r=length(d);
        gl_FragColor=vec4(1.,.59,.17,strength*exp(-4.8*r)*(1.-smoothstep(.6,1.,r)));
      }`,
    }),
  )
  glow.position.set(0.5, 8.8, 2.2)
  glow.userData.emissive = true
  group.add(land, surf, windows, glow, kite, string)
  const bells = Array.from({ length: 5 }, (_, i) => {
    const b = parts(),
      length = i % 2 ? 0.6 : 0.93
    const ink = [0x54cccf, 0xff8446, 0xffd152, 0x99e6dd, 0x4ab8c8][i]
    b.beam([0, 0, 0], [0, -length - 1.27, 0], 0.024, wood)
    for (let j = 0; j < 9; j++) {
      const p = (k: number, r: number, y: number): Point => [
        r * Math.sin((k * tau) / 9),
        y - length,
        r * Math.cos((k * tau) / 9),
      ]
      b.quad(
        p(j, 0.11, 0),
        p(j, 0.29, -0.44),
        p(j + 1, 0.29, -0.44),
        p(j + 1, 0.11, 0),
        ink,
        0.85 + 0.22 * Math.sin((tau * j) / 9),
      )
      b.quad(
        p(j, 0.29, -0.44),
        p(j, 0.31, -0.52),
        p(j + 1, 0.31, -0.52),
        p(j + 1, 0.29, -0.44),
        0xfff1ba,
      )
    }
    b.box(0, -length - 1.35, 0, 0.29, 0.93, 0.044, i % 2 ? 0xec4323 : 0xfff3b3)
    const bell = b.finish()
    bell.position.set(6 + i * 0.83, 10.34, 5)
    group.add(bell)
    return bell
  })
  const sparks = Array.from({ length: 22 }, (_, i) => {
    const p = parts()
    p.tri([-0.29, 0, 0], [0.38, 0.08, 0], [0, 0.29, 0.12], i % 2 ? 0xffd149 : 0xfff6b5)
    const petal = p.finish()
    petal.userData.emissive = true
    group.add(petal)
    return petal
  })
  return {
    group,
    land,
    kite,
    string,
    windows,
    bells,
    sparks,
    update(t: number, eye: Vector3, lamps: number, age: number, driftX = 0, driftZ = 0) {
      const d = eye.distanceTo(group.position)
      group.visible = d < 310
      if (!group.visible) return
      move(t, gustStrength(age), driftX, driftZ)
      const range = Math.hypot(
        eye.x - islet.x - kite.position.x,
        eye.y - kite.position.y,
        eye.z - islet.z - kite.position.z,
      )
      kite.material.opacity = MathUtils.smoothstep(range, 3, 9)
      kite.visible = string.visible = d < 263 && range > 3
      kite.material.color.setRGB(1 - 0.26 * lamps, 1 - 0.36 * lamps, 1 - 0.32 * lamps)
      kite.scale.setScalar(1 - MathUtils.smoothstep(d, 202, 263))
      surf.material.uniforms.time.value = t
      surf.visible = d < 187
      const fade = 1 - MathUtils.smoothstep(d, 183, 295)
      land.material.opacity = fade
      windows.visible = glow.visible = lamps * fade > 0.001
      windows.material.opacity = fade * lamps
      glow.material.uniforms.strength.value = lamps * fade * (0.71 + 0.07 * Math.sin(t * 2.82))
      const gust = age < 0 ? 0 : Math.exp(-age * 0.64)
      for (let i = 0; i < bells.length; i++) {
        const b = bells[i]
        b.rotation.z = (0.19 + gust * 0.57) * Math.cos(t * 3.3 + i * 1.7)
        b.rotation.x = 0.19 + 0.14 * Math.sin(t * 2.23 + i)
      }
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i],
          u = (age - i * 0.036) / 3.7
        s.visible = u > 0 && u < 1
        if (!s.visible) continue
        const a = i * 2.4 + u * 2.9,
          r = 2 + u * (9 + (i % 4))
        s.position.set(
          kite.position.x + r * Math.sin(a),
          kite.position.y - 2 + u * ((i % 9) - 6),
          kite.position.z + r * Math.cos(a) - 23 * u,
        )
        s.rotation.set(u * 8 + i, u * 12, u * 7)
        s.scale.setScalar(1.45 * Math.sin(Math.PI * u))
      }
    },
  }
}
