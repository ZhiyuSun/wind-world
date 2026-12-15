import { valueNoise } from './noise.ts'
import { DataTexture, LinearFilter, Mesh, PlaneGeometry, RedFormat, ShaderMaterial } from 'three'

// Pack signed horizontal distances to the waterline into a small reusable
// map. A broken shore can have many independent surf fronts and channels.
export function shoreMap() {
  const n = 256,
    span = 64,
    px = span / n
  const field = new Uint8Array(n * n).fill(255)
  function shoal(x: number, z: number, rx: number, rz: number) {
    const cx = n / 2 + x / px - 0.5,
      cz = n / 2 + z / px - 0.5
    const dx = Math.ceil((rx + 8) / px),
      dz = Math.ceil((rz + 8) / px)
    const radius = Math.min(rx, rz)
    const x0 = Math.max(0, Math.floor(cx - dx)),
      x1 = Math.min(n, cx + dx)
    for (let j = Math.max(0, Math.floor(cz - dz)); j < Math.min(n, cz + dz); j++) {
      const v = ((j - cz) * px) / rz
      const v2 = v * v
      for (let i = x0; i < x1; i++) {
        const index = j * n + i
        if (!field[index]) continue
        const u = ((i - cx) * px) / rx
        const d = (Math.sqrt(u * u + v2) - 1) * radius
        field[index] = Math.min(field[index], Math.max(0, Math.round(32 * d + 48)))
      }
    }
  }
  function tide() {
    const tex = new DataTexture(field, n, n, RedFormat)
    tex.minFilter = tex.magFilter = LinearFilter
    tex.needsUpdate = true
    const mat = new ShaderMaterial({
      uniforms: { shore: { value: tex }, time: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 local;
        varying float range;
        void main(){
          local=vec2(position.x,-position.y);
          vec4 view=modelViewMatrix*vec4(position,1.);
          range=length(view.xyz);
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader:
        valueNoise +
        `
        varying vec2 local;
        varying float range;
        uniform float time;
        uniform sampler2D shore;
        void main(){
          float d=texture2D(shore,.5+local/64.).r*(255./32.)-1.5;
          if(d>6.4)discard;
          float t=time;
          float swell=noise(local*.63-vec2(t*.22,t*.31));
          float ripple=noise(local*2.56+1.3*swell+vec2(t*.44,-t*.18));
          float bubbles=noise(local*9.7+ripple-t*.7);
          float edge=d+.62*(ripple-.5)+1.02*(swell-.5);
          float wash=sin(3.9*edge+1.9*t+swell*1.8);
          float shoal=(1.-smoothstep(.2,6.18,edge))*(.23+.19*swell+.18*ripple);
          float foam=(1.-smoothstep(.1,2.62,edge))*smoothstep(.43,.83,.43*ripple+.37*bubbles+.27*swell+.29*wash);
          foam+=.57*(1.-smoothstep(-.15,.6,edge))*(.55+.45*ripple);
          float alpha=(shoal+foam)*(1.-smoothstep(74.,176.,range))*(1.-smoothstep(5.6,6.36,d));
          vec3 c=mix(vec3(.017,.74,.61),vec3(.88,.99,1.),smoothstep(.01,.54,foam));
          gl_FragColor=vec4(c,min(.96,alpha));
          #include <colorspace_fragment>
        }`,
    })
    mat.addEventListener('dispose', () => tex.dispose())
    const plane = new Mesh(new PlaneGeometry(span, span), mat)
    plane.rotation.x = -Math.PI / 2
    plane.position.y = 0.046
    return plane
  }
  return { shoal, tide }
}
