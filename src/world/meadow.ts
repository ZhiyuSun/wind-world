import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial } from 'three'
import { east, south } from './breeze.ts'

// One draw per meadow. The root stays planted and the tip bends under the
// passing front. The mirror uses the same world-space XZ and phase.
export function meadow(
  radius: number,
  ground: (x: number, z: number) => number,
  occupied: number[][],
  path: number[][],
  town: boolean,
) {
  let seed = town ? 35281 : 9931
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const positions: number[] = [],
    colors: number[] = [],
    bend: number[] = [],
    indices: number[] = []
  for (let i = 0; i < (town ? 2900 : 6300); i++) {
    const a = rand() * Math.PI * 2,
      r = Math.sqrt(rand()) * radius * 0.924
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r
    if (occupied.some(([u, v, d]) => (x - u) ** 2 + (z - v) ** 2 < (d + 0.25) ** 2)) continue
    if (path.some(([u, v, d]) => (x - u) ** 2 + (z - v) ** 2 < (d + 0.1) ** 2)) continue
    const patch =
      0.5 + 0.23 * Math.sin(x * 0.67 + z * 0.43) + 0.16 * Math.cos(z * 1.35 - x * 0.58) + 0.11 * rand()
    const size = (0.38 + 0.54 * patch) * (town ? 0.76 : 1)
    for (let j = 0; j < 3; j++) {
      const cx = x + rand() * 0.46 - 0.23,
        cz = z + rand() * 0.46 - 0.23,
        cy = ground(cx, cz) - 0.09
      const angle = j * 2.09 + a
      const dx = Math.sin(angle),
        dz = Math.cos(angle)
      const h = size * (0.62 + rand() * 0.61),
        w = 0.044 + 0.052 * rand(),
        lean = h * 0.26
      const base = bend.length
      for (const q of [-1, 1, -0.55, 0.55, 0]) {
        const u = q === 0 ? 1 : Math.abs(q) === 1 ? 0 : 0.59
        positions.push(cx + w * q * dx + dz * lean * u, cy + h * u, cz + w * q * dz - dx * lean * u)
        const light = 0.5 + 0.48 * patch + 0.11 * rand()
        colors.push((0.12 + 0.49 * u) * light, (0.23 + 0.54 * u) * light, (0.026 + 0.055 * u) * light)
        bend.push(h * u * u)
      }
      indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3, base + 2, base + 3, base + 4)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  geo.setAttribute('bend', new BufferAttribute(new Float32Array(bend), 1))
  geo.setIndex(indices)
  const mat = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })
  const clock = { value: 0 }
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.breezeTime = clock
    shader.vertexShader =
      'attribute float bend; uniform float breezeTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec2 p=(modelMatrix*vec4(position,1.)).xz;
      vec2 flow=vec2(${east},${south});
      float phase=dot(p,flow)*.32-breezeTime*2.52;
      float wave=.62+.26*sin(phase+.61*sin(.25*p.y-.8*breezeTime))+.12*sin(.53*phase+1.2);
      float gust=wave*wave;
      transformed.xz+=flow*bend*(gust*.85+.08*sin(phase*3.+p.y));
      transformed.y-=bend*gust*.32;
      vColor.rgb*=.84+.39*gust;
      vColor.r+=.21*gust*bend;
    `,
      )
  }
  const mesh = new Mesh(geo, mat)
  mesh.name = '海风草坡'
  return {
    mesh,
    update(t: number) {
      clock.value = t
    },
  }
}
