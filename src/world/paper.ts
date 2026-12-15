import {
  BufferAttribute,
  MathUtils,
  Vector3,
  type BufferGeometry,
  type Mesh,
  type MeshBasicMaterial,
} from 'three'
import type { Lighting } from './daylight.ts'

type Sheet = Mesh<BufferGeometry, MeshBasicMaterial>

// The layout belongs to the unfolded sheet. Keep it independent of the live
// position buffer when a reply turns the left wing over.
const grain = `
  float tooth(vec2 p) {
    vec3 h=fract(p.xyx*vec3(.1031,.11369,.13787));
    h+=dot(h,h.yzx+19.19);
    return fract((h.x+h.y)*h.z);
  }
  float stroke(float d,float halfWidth,float pixel) {
    return 1.-smoothstep(halfWidth-.55*pixel,halfWidth+.55*pixel,abs(d));
  }
`

export function paperLight(wing: Sheet, marks: Sheet) {
  const sun = new Vector3()
  const night = { value: 0 }
  const points = wing.geometry.getAttribute('position')
  const layout = new BufferAttribute(new Float32Array(points.count * 2), 2)
  for (let i = 0; i < points.count; i++) layout.setXY(i, points.getX(i), points.getZ(i))
  wing.geometry.setAttribute('uv', layout)
  wing.material.customProgramCacheKey = () => 'exercise-paper'
  wing.material.onBeforeCompile = (shader) => {
    shader.uniforms.paperSun = { value: sun }
    shader.uniforms.paperNight = night
    const coords = 'varying vec2 sheet; varying vec3 worldWing;\n'
    shader.vertexShader =
      coords +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      sheet=uv;
      worldWing=(modelMatrix*vec4(position,1.)).xyz;`,
      )
    shader.fragmentShader =
      coords +
      grain +
      'uniform vec3 paperSun; uniform float paperNight;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      {
        vec2 p=vec2(abs(sheet.x),sheet.y+1.97);
        vec2 pixel=max(fwidth(sheet),vec2(.0001));
        // A grazing light catches the cut edge and the raised side of the crease.
        vec3 n=normalize(cross(dFdx(worldWing),dFdy(worldWing)));
        vec3 viewDir=normalize(cameraPosition-worldWing);
        float facing=dot(n,paperSun);
        float backlight=smoothstep(.1,.99,-dot(viewDir,paperSun));
        float edge=abs(p.x-max(.43404*p.y,.68132*(p.y-.8529)));
        float seam=p.x-.19928*p.y;
        float valley=abs(p.x-.04737*p.y);
        float width=pixel.x+.43*pixel.y;
        float lip=stroke(edge,.012,width)*min(1.,.033/width);
        float crease=stroke(seam-.008,.006,width)*min(1.,.019/width);
        float trough=exp(-valley*14.)+.39*exp(-abs(seam+.025)*31.);
        vec3 rim=mix(vec3(1.,.59,.22),vec3(.36,.55,1.),paperNight);
        float grainFade=1.-smoothstep(.003,.018,max(pixel.x,pixel.y));
        float fibre=tooth(floor(sheet*vec2(180.,320.)))-.5;
        diffuseColor.rgb*=1.+.19*facing-.28*trough+.17*fibre*grainFade;
        // The grid shows faintly through the red side, only in close-ups.
        vec2 q=vec2(p.x-.255*p.y,p.y+.255*p.x)/.245;
        vec2 px=max(fwidth(q),vec2(.0001));
        vec2 line=abs(fract(q+.5)-.5);
        float grid=max(stroke(line.x,.011,px.x),stroke(line.y,.011,px.y));
        float show=1.-smoothstep(.05,.24,max(px.x,px.y));
        diffuseColor.rgb+=vec3(.088,.066,.041)*grid*show;
        diffuseColor.rgb+=rim*(.35+.65*backlight)*(.79*lip+.31*crease+.15*exp(-edge*13.));
        diffuseColor.rgb+=vec3(.23,.049,.009)*backlight*(1.-paperNight)*smoothstep(.1,1.45,p.x);
      }`,
      )
  }

  // The two pencil swatches share a paper border. A few uncoloured strokes
  // leave the crests of two waves and a small cloud in the wax.
  const uv = new Float32Array([0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0])
  marks.geometry.setAttribute('uv', new BufferAttribute(new Float32Array([...uv, ...uv]), 2))
  marks.material.customProgramCacheKey = () => 'blue-pencil'
  marks.material.onBeforeCompile = (shader) => {
    shader.uniforms.paperNight = night
    shader.vertexShader =
      'varying vec2 cell;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncell=uv;')
    shader.fragmentShader =
      'varying vec2 cell; uniform float paperNight;\n' +
      grain +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      {
        vec2 p=cell;
        float px=max(.001,max(fwidth(p.x),fwidth(p.y)));
        float show=1.-smoothstep(.034,.15,px);
        float wax=tooth(floor(vec2(p.x*19.,(p.y+.32*p.x)*67.)));
        float dust=tooth(floor(p*120.));
        float margin=min(min(p.x,p.y),min(1.-p.x,1.-p.y));
        float border=1.-smoothstep(.017,.05,margin+.022*(wax-.5));
        float wave=stroke(p.y-.38-.044*sin(p.x*13.),.035,px)*smoothstep(.06,.2,p.x)*(1.-smoothstep(.72,.93,p.x));
        wave+=stroke(p.y-.6-.035*sin(p.x*13.+2.),.025,px)*smoothstep(.33,.46,p.x)*(1.-smoothstep(.77,.86,p.x));
        vec2 d=(p-vec2(.51,.48))*vec2(1.,1.27);
        float cloud=min(length(d+vec2(.16,.03))-.119,length(d-vec2(.012,.05))-.17);
        cloud=min(cloud,length(d-vec2(.18,-.03))-.105);
        float shape=diffuseColor.r<.1 ? wave : 1.-smoothstep(-px,px,cloud);
        diffuseColor.rgb*=1.+show*(.28*(wax-.5)+.18*(dust-.5));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.925,.72),show*max(border,.83*shape));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.46,.61,.84),paperNight);
      }`,
      )
  }

  return (light: Lighting) => {
    night.value = light.night
    const day = 1 - light.gold
    const az = MathUtils.lerp(MathUtils.lerp(light.sunAz, -0.636, day), light.moonAz, light.night)
    const alt = MathUtils.lerp(MathUtils.lerp(light.sunY, 0.336, day), light.moonY, light.night)
    sun.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt))
  }
}
