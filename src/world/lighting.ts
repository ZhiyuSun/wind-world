import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Material,
  type Scene,
} from 'three'
import { route } from './flight.ts'
import type { Lighting } from './daylight.ts'

// All local materials (including the mirror pass) share the same linear
// irradiance. Preserve baked relief, source colours and the paper plane.
export function lightScene(scene: Scene, reefMaterials: Material[], plane: Mesh) {
  const surfaces = new Set(reefMaterials)
  const tint = new Color(),
    paper = new Color()
  scene.traverse((obj) => {
    if (obj instanceof Mesh && !obj.userData.emissive) surfaces.add(obj.material)
  })
  for (const mat of surfaces) {
    const compile = mat.onBeforeCompile
    const cacheKey = mat.customProgramCacheKey()
    const ink = plane.material === mat ? paper : tint
    mat.customProgramCacheKey = () => cacheKey + '-coastal-light'
    mat.onBeforeCompile = (shader, renderer) => {
      compile.call(mat, shader, renderer)
      shader.uniforms.coastalLight = { value: ink }
      shader.fragmentShader =
        'uniform vec3 coastalLight;\n' +
        shader.fragmentShader.replace(
          '#include <colorspace_fragment>',
          'gl_FragColor.rgb *= coastalLight;\n#include <colorspace_fragment>',
        )
    }
  }
  const noon = new Color(0xb1e6fb),
    evening = new Color(0xe48c79),
    night = new Color(0x233e68)
  const amber = new Color(0.89, 0.452, 0.32),
    moon = new Color(0.062, 0.119, 0.268),
    red = new Color(0.68, 0.34, 0.37)
  return (light: Lighting) => {
    tint.setRGB(1, 1, 1).lerp(amber, light.gold).lerp(moon, light.night)
    paper.setRGB(1, 1, 1).lerp(red, 0.68 * light.gold)
    scene.fog?.color.copy(noon).lerp(evening, light.gold).lerp(night, light.night)
  }
}

export function beacon() {
  // A view-facing section through a rotating cone and a soft lens halo.
  const material = new ShaderMaterial({
    uniforms: { power: { value: 0 }, angle: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: `
      uniform float angle;
      varying vec2 beam;
      varying float glint;
      void main(){
        vec3 axis=vec3(cos(angle),-.039,sin(angle));
        vec3 origin=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz;
        vec3 direction=mat3(modelViewMatrix)*axis;
        vec2 across=normalize(vec2(-direction.y,direction.x)+vec2(.00001));
        glint=pow(max(0.,dot(normalize(-origin),direction)),14.);
        float t=uv.x;
        float d=t*85.+1.5;
        beam=vec2(t,uv.y*2.-1.);
        vec3 p=origin+direction*d;
        p.xy+=across*beam.y*(1.08+7.5*t);
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float power;
      varying vec2 beam;
      varying float glint;
      void main(){
        float a=(1.-smoothstep(.02,1.,abs(beam.y)))*pow(1.-beam.x,1.72);
        gl_FragColor=vec4(1.,.825,.52,a*(.38+.31*glint)*power);
      }`,
  })
  const shaft = new Mesh(new PlaneGeometry(1, 1, 14, 1), material)
  const halo = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms: { power: { value: 0 }, angle: material.uniforms.angle },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      vertexShader: `
      uniform float angle;
      varying vec2 disc;
      varying float flash;
      void main(){
        vec3 origin=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz;
        vec3 axis=mat3(modelViewMatrix)*vec3(cos(angle),-.039,sin(angle));
        flash=pow(max(0.,dot(normalize(-origin),axis)),36.);
        disc=uv*2.-1.;
        origin.xy+=disc*(7.+4.*flash);
        origin.z+=1.62;
        gl_Position=projectionMatrix*vec4(origin,1.);
      }`,
      fragmentShader: `
      uniform float power;
      varying vec2 disc;
      varying float flash;
      void main(){
        float r=length(disc);
        float glow=(exp(-5.*r)+.42*exp(-2.5*r))*(1.-smoothstep(.63,1.,r));
        gl_FragColor=vec4(1.,.664,.276,power*glow*(.83+flash));
      }`,
    }),
  )
  for (const m of [halo, shaft]) {
    m.frustumCulled = false
    m.position.set(route[2].x, 25.64, route[2].z)
    m.renderOrder = 4
  }
  return {
    shaft,
    halo,
    update(t: number, power: number, glint = 0) {
      shaft.visible = power > 0.001
      const glow = power + (1 - 0.7 * power) * glint
      halo.visible = glow > 0.001
      halo.material.uniforms.power.value = glow
      material.uniforms.power.value = power
      material.uniforms.angle.value = 0.53 * t + 0.31
    },
  }
}
