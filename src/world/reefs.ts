import { valueNoise } from './noise.ts'
import { Group, Vector3 } from 'three'
import { parts, type Point } from './geometry.ts'
import { sunlight } from './sunlight.ts'
import { shoreMap } from './reefTide.ts'
import { reefAt, spacing } from './waters.ts'

const tau = Math.PI * 2

// Wind-cut arch, twin stacks, tide shelves and a pine-covered headland.
// Build each profile once; moving between ocean cells only reassigns meshes.
export function reefModel(kind: number) {
  let seed = 637241 + kind * 14771
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const { tri, quad, beam, finish } = parts()
  const { shoal, tide } = shoreMap()
  const stone = [0xb7a692, 0xc6b7a0, 0xe0caa2, 0xb8aa94, 0xcbbaa3, 0x968677]
  const pick = (list: number[]) => list[Math.floor(rand() * list.length)]

  // Use separate seeds so adding rim details never moves a tree or a stack.
  function fringe(a: Point, b: Point, seed: number) {
    const tuft = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    for (let k = 0; k < 7; k++) {
      const t = tuft(),
        x = a[0] + t * (b[0] - a[0]),
        y = a[1] + t * (b[1] - a[1]),
        z = a[2] + t * (b[2] - a[2])
      const size = 0.055 + tuft() * 0.16
      const ink = tuft() > 0.5 ? 0xacc645 : 0x658429
      tri(
        [x - size, y - 0.055, z - 0.04],
        [x + size, y - 0.03, z + 0.06],
        [x + size * 1.4, y + size * 1.7, z],
        ink,
      )
      tri([x, y - 0.055, z - size], [x, y - 0.035, z + size], [x + size, y + size, z], ink, 0.78)
    }
  }
  // Asymmetric slabs with tilted beds, wave-cut toes and recessed joints.
  function stack(x: number, z: number, w: number, d: number, h: number, grass = false) {
    const n = h > 4 ? 17 : h > 1.7 ? 11 : 7
    const rings =
      h > 4
        ? [
            [0, 1.04],
            [0.07, 0.96],
            [0.18, 0.89],
            [0.21, 0.956],
            [0.48, 0.897],
            [0.51, 0.79],
            [0.54, 0.873],
            [0.76, 0.838],
            [0.785, 0.78],
            [0.81, 0.815],
            [0.955, 0.69],
            [1, 0.55],
          ]
        : [
            [0, 1.03],
            [0.36, 1],
            [0.81, 0.8],
            [1, 0.48],
          ]
    const shift = (rand() - 0.54) * 0.25,
      phase = rand() * tau,
      tilt = rand() * 0.14 - 0.07
    const rim = Array.from({ length: n }, (_, i) => {
      const a = phase + (tau * (i + 0.18 * rand())) / n
      const r = 0.88 + rand() * 0.21 + 0.05 * Math.cos(3 * a)
      const u = Math.cos(a),
        v = Math.sin(a)
      return { u: r * u, v: r * v, light: 0.78 - 0.29 * u + 0.26 * v, cut: rand() * 0.13 }
    })
    const base = pick(stone)
    const bands = rings.map(([y, r], k) =>
      rim.map(({ u, v, cut }): Point => {
        const size =
          r +
          0.04 * rand() +
          cut * Math.sin(y * 8) +
          (h < 4
            ? 0.17 * Math.sin(u * 8 + v * 5 + phase + y * 2)
            : 0.06 * Math.cos(10 * v + 8 * u + phase + y * 2))
        return [
          x + w * (u * size + shift * y),
          k === 0 ? 0.007 : h * (y + 0.018 * rand() + tilt * u * y + v * 0.035 * y),
          z + d * (v * size + 0.079 * y),
        ]
      }),
    )
    for (let k = 1; k < bands.length; k++) {
      const layer =
        k === 1
          ? 0x655c56
          : k === 2
            ? 0x9e8870
            : grass && k === bands.length - 1
              ? 0x779033
              : k === 5 || k === 8
                ? 0x8c7867
                : k % 3
                  ? base
                  : pick(stone)
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        quad(
          bands[k - 1][i],
          bands[k - 1][j],
          bands[k][j],
          bands[k][i],
          layer,
          rim[i].light * (0.89 + rand() * 0.22),
        )
      }
    }
    const top = bands[bands.length - 1]
    for (let i = 0; i < n; i++)
      tri(
        top[i],
        top[(i + 1) % n],
        [x + w * shift, h * 1.035, z + 0.08 * d],
        grass ? 0x9eb845 : base,
        0.92 + rand() * 0.24,
      )
    if (grass)
      for (let i = 0; i < n; i++) {
        fringe(top[i], top[(i + 1) % n], seed + i * 173)
        if (i % 4 === 1) {
          const prev = seed
          const [tx, ty, tz] = bands[bands.length - 2][i]
          clump(tx, ty, tz, 0.42 + rand() * 0.38, 0x719032)
          clump(tx - 0.31, ty - 0.14, tz + 0.28, 0.43, 0x486830)
          seed = prev
        }
      }
    shoal(x, z, w, d)
    return [x + w * shift, h * 1.03, z + 0.08 * d] as Point
  }

  // The opening is empty all the way through the stone. Each transverse
  // slice joins the shaded soffit to the two stepped faces and the turf cap.
  function bridge() {
    let last: Point[] = []
    for (let k = 0; k <= 36; k++) {
      const t = k / 18 - 1,
        x = t * 8.6
      const base = 7.78 - 6.35 * Math.pow(Math.abs(t), 2.27) + 0.37 * Math.sin(5 * t) + 0.28 * rand()
      const crown = 10.44 - 0.9 * t + 0.45 * Math.cos(7 * t) + 0.22 * rand()
      const edge: Point[] = []
      for (const s of [-1, 1]) {
        const width = 2.18 + 0.84 * t * t + 0.43 * rand()
        const side: Point[] = [
          [x, base, s * width * 0.61],
          [x, base + 0.48, s * width * 0.96],
          [x, 8.52 - 0.27 * t + 0.12 * rand(), s * width],
          [x, 8.75 - 0.27 * t, s * width * 0.91],
          [x, 8.96 - 0.27 * t, s * width * 1.05],
          [x, crown - 0.35, s * width * 0.94],
          [x, crown, s * width * 0.72],
        ]
        edge.push(...(s === 1 ? side.reverse() : side))
      }
      if (k)
        for (let i = 0; i < edge.length; i++) {
          const j = (i + 1) % edge.length,
            course = Math.min(i, 12 - i)
          const color =
            i === 13
              ? 0x725e54
              : i === 6
                ? 0x96af3d
                : course === 5
                  ? 0x688236
                  : course === 2
                    ? 0x9f8870
                    : course === 0
                      ? 0x9d876b
                      : 0xd7c39d
          const l = i === 13 ? 0.48 : i === 6 ? 1.12 : i < 6 ? 0.57 : 0.93
          quad(last[i], edge[i], edge[j], last[j], color, l * (0.91 + rand() * 0.17))
        }
      last = edge
    }
  }

  function clump(x: number, y: number, z: number, r: number, ink: number) {
    const phase = tau * rand()
    function edge(i: number, h: number): Point {
      const a = phase + (tau * i) / 7
      return [
        x + r * Math.cos(a) * (h ? 0.7 : 1),
        y + r * (h ? 0.39 : 0.028) + r * 0.08 * Math.sin(3 * a),
        z + r * Math.sin(a) * (h ? 0.64 : 0.87),
      ]
    }
    for (let i = 0; i < 7; i++) {
      const side = 0.76 - 0.31 * Math.cos(phase + (tau * i) / 7)
      quad(edge(i, 0), edge(i + 1, 0), edge(i + 1, 1), edge(i, 1), ink, side)
      tri(edge(i, 1), edge(i + 1, 1), [x, y + r * 0.57, z], ink, 1.17)
      tri(edge(i, 0), edge(i + 1, 0), [x, y - r * 0.31, z], ink, 0.47)
    }
  }
  function pine([x, y, z]: Point, h: number) {
    const root: Point = [x, y - 0.47, z],
      knee: Point = [x + 0.24 * h, y + 0.36 * h, z - 0.12 * h],
      tip: Point = [x + 0.13 * h, y + 0.8 * h, z]
    beam(root, knee, h * 0.052, 0x634934)
    beam(knee, tip, h * 0.037, 0x674e38)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4
      const end: Point = [
        x + h * (0.28 + 0.51 * Math.cos(a)),
        y + h * (0.51 + 0.051 * i),
        z + h * 0.36 * Math.sin(a),
      ]
      beam(i < 4 ? knee : tip, end, 0.024 * h, 0x624b33)
      clump(...end, h * (0.31 + rand() * 0.19), i > 4 ? 0x3b803f : 0x205c40)
      clump(end[0] - 0.08 * h, end[1] + h * 0.118, end[2], h * 0.27, i > 4 ? 0x73932d : 0x48914a)
    }
  }
  function grove(p: Point, r: number, trees: number) {
    for (let i = 0; i < trees; i++)
      pine(
        [p[0] + (i - 0.5) * r * 0.67, p[1] - 0.19, p[2] + 0.32 * Math.sin(5 * i)],
        (1.76 + rand() * 1.33) * (i === 0 ? 1 : 0.81),
      )
    for (let i = 0; i < 16; i++) {
      const a = rand() * tau,
        d = rand() * r
      const x = p[0] + d * Math.cos(a),
        z = p[2] + 0.75 * d * Math.sin(a)
      clump(x, p[1] - 0.17, z, 0.29 + rand() * 0.58, pick([0x62892f, 0x8ea731, 0x326239, 0x4b8532]))
    }
  }
  if (kind === 0) {
    bridge()
    grove(stack(-9.03, 0, 4.88, 4.96, 11.52, true), 2.25, 2)
    grove(stack(8.78, 0.09, 4.45, 4.53, 9.63, true), 1.94, 1)
    stack(-13.05, -1, 3.6, 4.2, 7.84, true)
    stack(-11.4, 3.2, 2.55, 2.83, 6.32)
    stack(12.16, -0.86, 3.81, 4.72, 6.18, true)
    stack(14.7, 1.32, 3.24, 2.94, 3.3)
    stack(7.6, 3.12, 2.64, 2.16, 4.74)
    for (let i = 0; i < 13; i++) {
      const u = rand() * 1.32 - 0.66
      clump(
        u * 8.6,
        10.45 - 0.9 * u + 0.45 * Math.cos(7 * u),
        rand() * 1.85 - 0.94,
        0.31 + 0.73 * rand(),
        pick([0x678a32, 0x558135, 0x91aa36]),
      )
    }
  } else if (kind === 1) {
    grove(stack(-5.69, 0, 5.43, 4.3, 11.83, true), 2, 1)
    stack(-9.63, -0.73, 3.17, 3.25, 9.23)
    stack(-3.39, 2.27, 2.91, 3.25, 6.77)
    stack(6.31, -1.72, 3.57, 3.15, 9.05, true)
    stack(8, 0.3, 2.25, 2.68, 6.05)
    stack(12, 1.24, 2.24, 1.84, 3.61)
  } else if (kind === 2) {
    for (let i = 0; i < 11; i++) {
      const a = (tau * i) / 13
      const p = stack(
        11 * Math.cos(a),
        6 * Math.sin(a),
        3 + rand() * 2.7,
        3.28,
        1.34 + 4.38 * Math.sin(a / 2) ** 2,
        true,
      )
      if (i >= 3 && i <= 7) grove(p, 1.4, i % 3 === 0 ? 1 : 0)
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const p = stack(3.96 * i - 12, 2 * Math.sin(i), 5.44, 5.36, 2.81 + 6 * Math.sin(i * 0.55), true)
      grove(p, 1.94, 1 + (i % 2))
    }
    stack(-4.41, 4, 6.7, 4.81, 4.3, true)
    stack(5, 3, 4.6, 4.32, 2.17)
  }
  // Talus follows the bases of the stacks, leaving the arch's channel clear.
  for (let i = 0; i < 64; i++) {
    const side = i % 2 ? -1 : 1,
      a = rand() * tau
    const x =
      side * (kind === 0 ? 12.3 : 9.25) + (kind === 0 ? 6.3 : 8.12) * Math.cos(a) * (1 + 0.42 * rand())
    const z = (kind === 2 ? 8.3 : 5.6) * Math.sin(a) * (1 + 0.45 * rand())
    const r = 0.34 + 2.16 * rand() ** 2
    stack(x, z, r, r * (0.55 + 0.71 * rand()), r * (0.47 + rand() * 0.71))
  }
  const rock = finish()
  sunlight(rock)
  const material = rock.material
  material.fog = false
  material.transparent = true
  material.forceSinglePass = true
  const bake = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    bake.call(material, shader, renderer)
    shader.fragmentShader =
      valueNoise +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float range=gl_FragCoord.z/gl_FragCoord.w;
      vec2 cliff=vec2(town.x+town.z*.73,town.y);
      vec2 st=cliff+town.z*vec2(.13,.37);
      float wash=noise(st*.83);
      float grit=noise(st*4.2+wash);
      float fleck=noise(st*13.+grit);
      float bed=town.y+.108*sin(cliff.x*1.51)+.26*sin(town.z*.61+town.x*.33)+town.x*.069;
      bed+=.19*wash+.052*grit;
      float crack=abs(fract(bed*1.34)-.5);
      float mineral=(1.-smoothstep(.01,.07+min(.2,fwidth(bed)),crack))*smoothstep(.25,.7,grit);
      float seam=cliff.x*.38+town.y*.093+wash*.22+grit*.033;
      float split=(1.-smoothstep(.002,.022+min(.1,fwidth(seam)),abs(fract(seam)-.5)))*smoothstep(.38,.65,wash);
      float limestone=step(outgoingLight.g*.94,outgoingLight.r);
      float dry=smoothstep(.29,1.67,town.y+.42*grit-.15);
      float detail=1.-smoothstep(47.,120.,range);
      outgoingLight*=mix(vec3(.35,.51,.56),vec3(1.),dry);
      outgoingLight*=1.+detail*(.33*(wash-.5)+.22*(grit-.5)+.16*(fleck-.5)-limestone*(.36*mineral+.54*split));
      float moss=smoothstep(.66,.86,wash*.6+grit*.34+fleck*.14)*limestone*dry;
      outgoingLight=mix(outgoingLight,outgoingLight*vec3(.53,.79,.29),moss*detail);
      outgoingLight=mix(outgoingLight,vec3(.104,.38,.72),smoothstep(48.,290.,range)*.98);
      diffuseColor.a*=1.-smoothstep(239.,310.,range);
      #include <opaque_fragment>`,
      )
  }
  return { rock, surf: tide() }
}

export function createReefs(parent: Group) {
  const models = Array.from({ length: 4 }, (_, i) => reefModel(i))
  const cells = Array.from({ length: 25 }, () => {
    const group = new Group(),
      rock = models[0].rock.clone(),
      surf = models[0].surf.clone()
    group.add(rock, surf)
    parent.add(group)
    return { group, rock, surf }
  })
  let column = Infinity,
    row = Infinity
  return {
    materials: models.flatMap(({ rock, surf }) => [rock.material, surf.material]),
    update(t: number, eye: Vector3) {
      const u = Math.round(eye.x / spacing),
        v = Math.round(eye.z / spacing)
      if (u !== column || v !== row) {
        column = u
        row = v
        cells.forEach(({ group, rock, surf }, i) => {
          const cell = reefAt(u + (i % 5) - 2, v + Math.floor(i / 5) - 2)
          const template = models[cell.kind]
          rock.geometry = template.rock.geometry
          rock.material = template.rock.material
          surf.geometry = template.surf.geometry
          surf.material = template.surf.material
          group.position.set(cell.x, 0, cell.z)
          group.scale.setScalar(cell.scale)
          group.rotation.y = cell.angle
          group.visible = cell.present
        })
      }
      for (const model of models) model.surf.material.uniforms.time.value = t
      for (const cell of cells) {
        if (!cell.group.visible) continue
        const distance = eye.distanceTo(cell.group.position)
        cell.rock.visible = distance < 345
        cell.surf.visible = distance < 205
      }
    },
    dispose() {
      for (const cell of cells) parent.remove(cell.group)
      for (const { rock, surf } of models) {
        rock.geometry.dispose()
        rock.material.dispose()
        surf.geometry.dispose()
        surf.material.dispose()
      }
    },
  }
}
