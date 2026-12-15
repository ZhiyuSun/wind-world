import {
  DataTexture,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  RedFormat,
  type BufferGeometry,
} from 'three'

// Orthographic relief along the morning light, baked once from the static
// triangles. Use local space so the reflection samples exactly the same shade.
export function sunlight(mesh: Mesh<BufferGeometry, MeshBasicMaterial>, litStreet = false) {
  const lamps = { value: 0 }
  const size = 768,
    span = 96,
    scale = size / span
  const pos = mesh.geometry.getAttribute('position')
  const levels = new Uint8Array(size * size)
  const projectX = (i: number) => (pos.getX(i) + pos.getY(i) * 0.65) * scale + size * 0.5 - 0.5
  const projectY = (i: number) => (pos.getZ(i) - pos.getY(i) * 0.34) * scale + size * 0.5 - 0.5
  for (let i = 0; i < pos.count; i += 3) {
    const x = projectX(i),
      y = projectY(i)
    const a = projectX(i + 1) - x,
      b = projectY(i + 1) - y
    const c = projectX(i + 2) - x,
      d = projectY(i + 2) - y
    const determinant = a * d - b * c
    if (Math.abs(determinant) < 1e-6) continue
    const x0 = Math.max(0, Math.ceil(x + Math.min(0, a, c))),
      x1 = Math.min(size - 1, Math.floor(x + Math.max(0, a, c)))
    const y0 = Math.max(0, Math.ceil(y + Math.min(0, b, d))),
      y1 = Math.min(size - 1, Math.floor(y + Math.max(0, b, d)))
    const h = pos.getY(i),
      da = pos.getY(i + 1) - h,
      db = pos.getY(i + 2) - h
    for (let v = y0; v <= y1; v++)
      for (let u = x0; u <= x1; u++) {
        const s = ((u - x) * d - (v - y) * c) / determinant,
          t = ((v - y) * a - (u - x) * b) / determinant
        if (s < 0 || t < 0 || s + t > 1) continue
        const ix = v * size + u
        levels[ix] = Math.max(levels[ix], Math.round((h + s * da + t * db) * 8))
      }
  }
  const map = new DataTexture(levels, size, size, RedFormat)
  map.minFilter = map.magFilter = LinearFilter
  map.needsUpdate = true
  mesh.material.addEventListener('dispose', () => map.dispose())
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.relief = { value: map }
    shader.uniforms.lamps = lamps
    shader.vertexShader =
      'varying vec3 town;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    town=position;`,
      )
    shader.fragmentShader =
      'uniform sampler2D relief; uniform float lamps; varying vec3 town;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
    vec2 proj = .5+(town.xz+vec2(.65,-.34)*town.y)/96.;
    float gap=texture2D(relief,proj).r*(255./8.)-town.y;
    float shade=smoothstep(.19,.64,gap);
    diffuseColor.rgb *= mix(vec3(1.06,1.03,1.),vec3(.48,.60,.79),shade);
    if(lamps>.001){
     vec3 a=town-vec3(18.,7.,16.);
     vec2 pier=vec2(min(abs(town.x-35.58),abs(town.x-43.65)),town.z-(town.x>40.?7.48:4.52));
     vec2 b=town.xz-vec2(14.78,14.98);
     vec2 c=town.xz-vec2(21.5,7.15);
     vec2 d=town.xz-vec2(25.,4.59);
     vec2 e=town.xz-vec2(6.39,13.91);
     float pool=exp(-.28*dot(a,a))+exp(-.46*dot(pier,pier))+exp(-.33*dot(b,b))+exp(-.34*dot(c,c))+exp(-.41*dot(d,d))+exp(-.4*dot(e,e));
     diffuseColor.rgb+=lamps*pool*vec3(2.95,.69,.068)*(.17+diffuseColor.rgb);
    }`,
      )
  }
  return (level: number) => {
    lamps.value = litStreet ? level : 0
  }
}
