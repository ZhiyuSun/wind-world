import { surface } from './geometry.ts'
import { lighting } from './daylight.ts'
import { leafMotion, overhead, streetPaint, streetShadow, sunrise, sunset } from './townLight.ts'
import {
  DataTexture,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  RedFormat,
  Vector3,
  type BufferGeometry,
} from 'three'

type Landscape = Mesh<BufferGeometry, MeshBasicMaterial>

// Orthographic heights baked in island coordinates. The mirror uses the
// same maps as the scene, including while the time of day is changing.
function bake(mesh: Landscape, size: number, [sx, sz]: readonly [number, number]) {
  const scale = size / 96
  const pos = mesh.geometry.getAttribute('position')
  const finishes = mesh.geometry.getAttribute('surfaceId')?.array
  const levels = new Uint8Array(size * size)
  const projectX = (i: number) => (pos.getX(i) + pos.getY(i) * sx) * scale + size * 0.5 - 0.5
  const projectY = (i: number) => (pos.getZ(i) + pos.getY(i) * sz) * scale + size * 0.5 - 0.5
  for (let i = 0; i < pos.count; i += 3) {
    // Moving twigs cannot cast an unmoving silhouette. The solid canopy
    // remains in all three maps, with dappled penumbra added at draw time.
    if (finishes?.[i] === surface.leaf) continue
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
    // Reject pixels outside the triangle before the two divisions.
    const sign = Math.sign(determinant)
    for (let v = y0; v <= y1; v++) {
      const rowC = (v - y) * c,
        rowA = (v - y) * a
      for (let u = x0; u <= x1; u++) {
        const ds = (u - x) * d - rowC,
          dt = rowA - (u - x) * b
        if (sign * ds < 0 || sign * dt < 0) continue
        const s = ds / determinant,
          t = dt / determinant
        if (s + t > 1) continue
        const ix = v * size + u
        levels[ix] = Math.max(levels[ix], Math.round((h + s * da + t * db) * 8))
      }
    }
  }
  const map = new DataTexture(levels, size, size, RedFormat)
  map.minFilter = map.magFilter = LinearFilter
  map.needsUpdate = true
  mesh.material.addEventListener('dispose', () => map.dispose())
  return map
}

export function sunlight(
  mesh: Landscape,
  litStreet = false,
  radius = 0,
  meadow?: Landscape,
  awningY = 0,
) {
  const lamps = { value: 0 },
    time = { value: 0 },
    skyMix = { value: new Vector3() },
    canopy = { value: 0 }
  const map = bake(mesh, litStreet ? 1536 : 768, overhead)
  const dawn = litStreet ? bake(mesh, 1024, sunrise) : map
  const dusk = litStreet ? bake(mesh, 1024, sunset) : map
  const lowSun = { value: dawn }
  const projection = { relief: { value: map }, lowSun, skyMix, canopy, awningY: { value: awningY } }
  if (litStreet && meadow) {
    const mat = meadow.material
    const compile = mat.onBeforeCompile
    mat.customProgramCacheKey = () => 'grass-in-town'
    mat.onBeforeCompile = (shader, renderer) => {
      compile.call(mat, shader, renderer)
      Object.assign(shader.uniforms, projection)
      shader.vertexShader =
        'uniform sampler2D relief;\n' +
        streetShadow +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        vColor.rgb*=sunlightAt(shadows(transformed),.65,0.);
        #include <project_vertex>`,
        )
    }
  }
  mesh.material.customProgramCacheKey = () => `village-relief-${radius}-${litStreet}`
  mesh.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, projection, { lamps, bayTime: time })
    shader.vertexShader =
      'varying vec3 town;\n' +
      (litStreet
        ? 'attribute float surfaceId; flat varying float finishId,viewSign; flat varying vec3 localEye; uniform float bayTime;\n'
        : '') +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        ${
          litStreet
            ? `
        finishId=surfaceId;
        viewSign=sign(modelMatrix[1].y);
        localEye=(cameraPosition-modelMatrix[3].xyz)*vec3(1.,viewSign,1.);
        ${leafMotion}`
            : ''
        }
        town=transformed;`,
      )
    shader.fragmentShader =
      `uniform sampler2D relief; uniform float lamps,bayTime; varying vec3 town;
      ${litStreet ? 'flat varying float finishId, viewSign; flat varying vec3 localEye;' + streetShadow : ''}
      float plasterHash(vec2 u){
        vec3 q=fract(u.xyx*vec3(.1031,.1431,.0973));
        q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
      float plasterNoise(vec2 p){
        vec2 b=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(plasterHash(b),plasterHash(b+vec2(1,0)),f.x),mix(plasterHash(b+vec2(0,1)),plasterHash(b+1.),f.x),f.y);
      }
      float occlusion(vec2 uv,float bias){
        return smoothstep(.16,.65,texture2D(relief,uv).r*31.875-bias);
      }
      ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
    {
    ${
      litStreet
        ? streetPaint
        : `
    vec2 proj = .5+(town.xz+vec2(${overhead})*town.y)/96.;
    vec2 h=vec2(.00083,0.);
    float shade=.4*occlusion(proj,town.y)+.15*(occlusion(proj+h,town.y)+occlusion(proj-h,town.y)
       +occlusion(proj+h.yx,town.y)+occlusion(proj-h.yx,town.y));
    diffuseColor.rgb *= mix(vec3(1.08,1.04,1.),vec3(.46,.60,.80),shade);`
    }
    ${
      radius
        ? `// Layered sandstone above the moving tide. Keep the wet strip on
    // the rocks, away from the village, pier and other relief meshes.
    if(town.y<3.24 && abs(length(town.xz)-${radius.toFixed(2)})<4.5){
      vec2 rockUV=town.xz+vec2(.19,.47)*town.y;
      float bed=plasterNoise(rockUV*1.27);
      float layer=town.y+.22*bed+.038*town.x-.024*town.z;
      float strata=sin(layer*13.1)+.6*sin(layer*29.7+.52*bed);
      float wet=1.-smoothstep(.12,.69,town.y-.3*bed);
      float weight=(1.-smoothstep(2.32,3.24,town.y))*(1.-smoothstep(42.,120.,1./gl_FragCoord.w));
      vec3 stone=mix(vec3(1.04,.98,.91),vec3(.43,.64,.78),wet);
      diffuseColor.rgb*=mix(vec3(1.),stone*(.97+.19*(bed-.5)+.082*strata),weight);
    }`
        : ''
    }
    if(lamps>.001){
     vec3 a=town-vec3(18.,7.,16.);
     vec2 pier=vec2(min(abs(town.x-35.58),abs(town.x-43.65)),town.z-(town.x>40.?7.48:4.52));
     vec2 b=town.xz-vec2(14.78,14.98);
     vec2 c=town.xz-vec2(21.5,7.15);
     vec2 d=town.xz-vec2(25.,4.59);
     vec2 e=town.xz-vec2(6.39,13.91);
     float pool=exp(-.28*dot(a,a))+exp(-.46*dot(pier,pier))+exp(-.33*dot(b,b))+exp(-.34*dot(c,c))+exp(-.41*dot(d,d))+exp(-.4*dot(e,e));
     vec3 ledge=town-vec3(11.3,10.35,11.5);
     pool+=.5*exp(-dot(ledge*vec3(.36,.78,.91),ledge*vec3(.36,.78,.91)));
     diffuseColor.rgb+=lamps*pool*vec3(3.62,.86,.105)*(.17+diffuseColor.rgb);
    }}`,
      )
  }
  return (level: number, t: number, hour = 12, cover = 0) => {
    if (litStreet) {
      const { gold, night, evening } = lighting(hour)
      lowSun.value = evening ? dusk : dawn
      skyMix.value.set(gold * (1 - night), evening ? 1 : 0, night)
      canopy.value = cover
    }
    time.value = t
    lamps.value = litStreet ? level : 0
  }
}
