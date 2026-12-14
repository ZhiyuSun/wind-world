import { valueNoise } from './noise.ts'
import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector4,
} from 'three'

// The sea is a screen-space pass. The reflected pass flips the coast group
// across Y; retain real height so submerged surfaces never reflect into the sky.
const orientation = `
float mirrorSign(){
  return sign(dot(cross(modelMatrix[0].xyz,modelMatrix[1].xyz), modelMatrix[2].xyz));
}`
export function skinMaterial(calf: boolean) {
  return new ShaderMaterial({
    transparent: true,
    vertexColors: true,
    uniforms: {
      beat: { value: new Vector4() },
      time: { value: 0 },
      seed: { value: calf ? 43.72 : 3.29 },
    },
    vertexShader:
      orientation +
      `
      attribute float part;
      uniform vec4 beat;
      varying vec3 tint, rest, world, norm;
      varying float region, pass;
      void bend(inout vec2 p,inout vec2 n,vec2 pivot,float angle){
        float c=cos(angle),s=sin(angle);
        mat2 r=mat2(c,s,-s,c);
        p=pivot+r*(p-pivot);
        n=r*n;
      }
      void main(){
        rest=position;
        vec3 p=position,n=normal;
        if(part==1.){
          float side=sign(p.z);
          float reach=smoothstep(2.3,9.7,abs(p.z));
          float angle=beat.w*(.84+.16*reach);
          bend(p.yz,n.yz,vec2(-.23,side*2.28),angle*side);
        }
        // Rotate from the tip back to the trunk to preserve axial length.
        // Blend joints over several rings; the flukes travel as a single foil.
        float x=part==2.?14.:position.x;
        bend(p.xy,n.xy,vec2(12.5,-.1),beat.z*smoothstep(11.,13.5,x));
        bend(p.xy,n.xy,vec2(7.75,0.),beat.y*smoothstep(5.7,10.,x));
        bend(p.xy,n.xy,vec2(2.4,0.),beat.x*smoothstep(.65,4.4,x));
        pass=mirrorSign();
        vec4 pos=modelMatrix*vec4(p,1.);
        world=pos.xyz*vec3(1,pass,1);
        norm=mat3(modelMatrix)*n*vec3(1,pass,1);
        tint=color;
        region=part;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader:
      valueNoise +
      `
      uniform float time,seed;
      varying vec3 tint,rest,world,norm;
      varying float region,pass;
      void main(){
        vec3 N=normalize(norm);
        vec3 V=normalize(cameraPosition*vec3(1,pass,1)-world);
        vec3 sun=normalize(vec3(-.67,.84,.57));
        float dist=length(cameraPosition-world);
        vec2 q=world.xz;
        float swell=noise(q*.62+vec2(-.57,.3)*time);
        float ripple=noise(q*vec2(2.2,4.6)+swell-time*.78);
        float surface=world.y+.155*(swell-.5)+.109*(ripple-.5);
        if(surface < -5.6 || (pass<0. && surface<0.)) discard;
        // Pigmentation lives in the rest pose so the spots follow the spine.
        vec2 st=rest.xz+vec2(.33,-.86)*rest.y+seed;
        float clouds=noise(st*1.27)*.58+noise(st*3.8)*.29+noise(st*9.5)*.13;
        float fine=noise(st*vec2(4.,23.)+.54*clouds);
        vec3 pigment=tint;
        if(region<2.5){
          pigment*=.79+clouds*.4+fine*.055;
          float ivory=1.-smoothstep(.15,.53,pigment.r);
          float freckles=smoothstep(.64,.82,clouds+.07*fine);
          float constellation=smoothstep(.57,.81,noise(st*.47));
          pigment+=vec3(.122,.178,.19)*ivory*freckles*(.3+constellation);
          float stripe=abs(rest.z)-1.63+.09*rest.x-.18*clouds;
          float scratch=(1.-smoothstep(.008,.03,abs(stripe)))*smoothstep(-1.4,-.1,rest.x)*(1.-smoothstep(.6,2.3,rest.x));
          if(region<.5) pigment+=scratch*.115;
        }
        float ndl=dot(N,sun);
        float light=.56+.26*N.y+.54*max(ndl,0.);
        vec3 base=pigment*mix(vec3(.65,.84,1.),vec3(1.09,1.01,.91),smoothstep(-.45,.6,ndl))*light;
        float rim=pow(1.-abs(clamp(dot(N,V),-1.,1.)),3.);
        float gloss=max(0.,dot(N,normalize(sun+V)));
        float wet=(.45+.9*clouds+.25*fine);
        if(region<3.5){
          base+=vec3(.085,.177,.267)*rim*(.45+.55*max(0.,N.y));
          base+=vec3(.21,.28,.35)*pow(gloss,18.)*wet;
          base+=vec3(.99,.94,.82)*pow(gloss,155.)*wet*.9;
          base+=vec3(.03,.073,.098)*smoothstep(.2,.86,N.y)*(.26+clouds);
        }
        // A thin, broken white edge against the dark back and blue-green
        // attenuation under the surface; preserve the sea's moving highlights.
        float edge=1.-smoothstep(.01,.2,abs(surface));
        base=mix(base,vec3(.84,.98,1.),edge*smoothstep(.16,.7,ripple+.19*swell));
        float alpha=1.;
        if(surface<0.){
          float depth=-surface;
          float haze=1.-exp(-depth*.81);
          float caustic=(1.-smoothstep(0.,.085,abs(swell+.31*ripple-.62)))*max(0.,N.y);
          base=mix(base*vec3(.39,.94,1.1),vec3(.011,.28,.43),haze*.89);
          base+=vec3(.1,.26,.24)*caustic*min(depth*2.,1.);
          alpha=exp(-depth*.36)*(.8+.2*ripple)*(1.-smoothstep(3.8,5.6,depth))*
            mix(1.,smoothstep(.035,.51,V.y),smoothstep(0.,.72,depth));
        }
        float fog=1.-exp(-.000026*dist*dist);
        base=mix(base,vec3(.386,.79,.96),fog);
        gl_FragColor=vec4(base,alpha*(1.-smoothstep(110.,220.,dist)));
        #include <colorspace_fragment>
      }`,
  })
}

// Bow waves split around the rostrum. Their origin travels down the back
// during sounding, leaving a widening pool of bubbles behind the flukes.
export function wakeMesh() {
  const wake = new Mesh(
    new PlaneGeometry(40, 26),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, dive: { value: 0 }, foam: { value: 1 }, impact: { value: -1 } },
      vertexShader:
        orientation +
        `
      varying vec2 p;
      varying float pass;
      void main(){
        pass=mirrorSign();
        p=position.xy*vec2(1.,-1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader:
        valueNoise +
        `
      varying vec2 p;
      varying float pass;
      uniform float time,dive,foam,impact;
      void main(){
        if(pass<0.)discard;
        vec2 flow=p-vec2(time*2.28,.19*time);
        float swell=noise(flow*vec2(.62,1.1));
        float grain=noise(flow*vec2(3.75,5.)+.9*swell);
        float froth=noise(flow*11.+swell);
        float x=p.x+12.5-dive*19.;
        float jitter=(swell-.5)*.94+(grain-.5)*.41;
        float r=abs(p.y)+jitter;
        float width=1.03*sqrt(max(x,0.))+.24*sin(.53*x)+.26;
        float band=r-width;
        float crest=1.-smoothstep(.018,.49,abs(band));
        float cut=smoothstep(-1.3,.36,x)*(1.-smoothstep(7.,30.,x));
        float lace=1.-smoothstep(.04,.57,abs(band-.19*x+.2*sin(x)));
        float wash=exp(-abs(band-.09*x)*.75);
        float bow=(crest*.69+lace*.34+wash*.58)*cut;
        float trail=smoothstep(4.,13.,p.x)*(1.-smoothstep(11.,19.8,p.x));
        float vortex=length((p-vec2(11.,0.))*vec2(.86,1.))+.64*jitter;
        float pool=dive*(1.-smoothstep(2.,7.,vortex))*(.35+.3*sin(vortex*4.-time*3.));
        float d=length((p+vec2(2.,0.))*vec2(.65,1.))+jitter;
        float surge=smoothstep(2.42,3.1,impact)*(1.-smoothstep(3.35,5.6,impact));
        float radius=clamp((impact-2.48)*4.+2.,0.,11.);
        float splash=surge*(1.-smoothstep(radius-1.,radius+1.,d))*(1.4+sin(3.9*d-time*4.));
        float raw=splash+foam*bow+trail*exp(-r*.4)*.32+pool;
        float opacity=smoothstep(.06,.65,raw*(grain*.64+swell*.26+froth*.27))*(.6+.4*froth);
        opacity*=1.-smoothstep(9.,12.9,abs(p.y));
        if(opacity<.01)discard;
        gl_FragColor=vec4(mix(vec3(.19,.88,.94),vec3(1.),smoothstep(.27,.68,grain+.45*froth)),opacity);
        #include <colorspace_fragment>
      }`,
    }),
  )
  wake.rotation.x = -Math.PI / 2
  wake.position.y = 0.043
  wake.renderOrder = 2
  return wake
}

// Soft vapour and faster individual droplets share one batch. Birth times,
// velocity and drag are deterministic, including when the pilot pauses.
export function sprayMesh() {
  const geometry = new BufferGeometry()
  const pos: number[] = [],
    uv: number[] = [],
    seeds: number[] = [],
    indices: number[] = []
  let seed = 593327
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 360; i++) {
    const a = random(),
      b = random(),
      c = random(),
      mist = i < 114
    for (let k = 0; k < 4; k++) {
      pos.push(0, 0, 0)
      uv.push(k % 2, Math.floor(k / 2))
      seeds.push(a, b, c, mist ? 1 : 0)
    }
    const j = i * 4
    indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
  }
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setAttribute('particle', new Float32BufferAttribute(seeds, 4))
  geometry.setIndex(indices)
  const jet = new Mesh(
    geometry,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { age: { value: 0 } },
      vertexShader:
        orientation +
        `
      attribute vec4 particle;
      uniform float age;
      varying vec2 disc;
      varying float opacity;
      void main(){
        vec3 s=particle.xyz;
        float mist=particle.w;
        float side=step(.5,s.x)*2.-1.;
        float t=age-s.z*.87;
        float a=6.28318*s.y;
        float speed=3.3*s.x+7.4;
        float lift=mix(speed*t-5.7*t*t, speed*(1.-exp(-t*1.47))*.88,mist);
        float width=(.4+2.4*s.z)*t;
        vec3 p=vec3(width*cos(a)+.9*t*t,lift,side*(.23+.55*t)+width*sin(a));
        float alive=smoothstep(.0,.11,t)*(1.-smoothstep(.49,1.75,t));
        opacity=alive*mix(.89,.103,mist)*(1.-.56*s.z)*step(0.,mirrorSign());
        float scale=length(modelMatrix[0].xyz);
        float size=mix(.021+.061*s.z,.14+t*(.54+.58*s.z),mist)*scale;
        vec4 camera=modelViewMatrix*vec4(p,1.);
        disc=uv*2.-1.;
        camera.xy+=size*disc*vec2(1.,mix(1.7,1.,mist));
        gl_Position=projectionMatrix*camera;
      }`,
      fragmentShader: `
      varying vec2 disc;
      varying float opacity;
      void main(){
        float a=opacity*(1.-smoothstep(.1,1.,dot(disc,disc)));
        if(a<.001)discard;
        gl_FragColor=vec4(.89,.98,1.,a);
        #include <colorspace_fragment>
      }`,
    }),
  )
  jet.frustumCulled = false
  jet.renderOrder = 3
  return jet
}

// Water sheets shed from both flanks. Each droplet lands on the surface
// independently. An expanding foam ring remains after the impact.
export function splashMesh() {
  const geo = new BufferGeometry()
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  for (let i = 0; i < 940; i++) {
    const a = i * 2.39996,
      r = 0.13 + (0.87 * ((i * 53) % 239)) / 239,
      seed = ((i * 271) % 467) / 467
    for (let k = 0; k < 4; k++) {
      pos.push(a, r, seed)
      uv.push(k % 2, Math.floor(k / 2))
    }
    const j = 4 * i
    indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
  }
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  const mesh = new Mesh(
    geo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { age: { value: 0 } },
      vertexShader:
        orientation +
        `
   uniform float age;
   varying vec2 disc;
   varying float alpha;
   void main(){
     float a=position.x,r=position.y,b=position.z;
     float fall=step(.36,b);
     float t=max(0.,age-mix(.67,2.55,fall)-b*.52);
     float h=t*((6.+6.*r)*(.75+fall*.25)-7.8*t);
     float d=1.6+(.88+5.7*b)*t;
     vec3 p=vec3(mix(3.,-3.,fall)+cos(a)*(d+6.*r),h,sin(a)*d);
     vec4 view=modelViewMatrix*vec4(p,1.);
     disc=2.*uv-1.;
     view.xy+=disc*vec2(1.,1.6)*(.053+.19*b*b+.11*t);
     alpha=(.39+.5*r)*smoothstep(0.,.55,h)*(1.-smoothstep(.45,1.6,t))*step(0.,mirrorSign());
     gl_Position=projectionMatrix*view;
   }`,
      fragmentShader: `
     varying vec2 disc;
     varying float alpha;
     void main(){
       float k=alpha*(1.-smoothstep(.04,1.,dot(disc,disc)));
       if(k<.003)discard;
       gl_FragColor=vec4(.89,.99,1.,k);
       #include <colorspace_fragment>
     }`,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  return mesh
}
