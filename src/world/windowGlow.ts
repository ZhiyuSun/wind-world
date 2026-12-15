import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
} from 'three'

// Use the same pane centres and ignition order as the house geometry. A quad
// lies against the outside of each facade, so it disappears behind the house
// and its pool of light follows the sill even from a glancing angle.
export function windowGlow() {
  const vertices: number[] = [],
    corners: number[] = [],
    tints: number[] = [],
    phases: number[] = [],
    indices: number[] = []
  function place(x: number, y: number, z: number, side: number, gable: boolean, row: number) {
    const start = vertices.length / 3
    for (const u of [-1, 1])
      for (const v of [-1, 1]) {
        const offset = 1.78 * u * side
        vertices.push(
          x + (gable ? offset : side * 0.063),
          y + v * 1.91,
          z + (gable ? side * 0.063 : -offset),
        )
        corners.push(u, v)
        tints.push(1, [0.47, 0.6, 0.37][row], [0.125, 0.22, 0.096][row])
        phases.push(row, x * 1.58 + z * 2.41 + y * 0.71)
      }
    // Face the street. The mirror pass flips winding together with the town.
    indices.push(start, start + 2, start + 1, start + 1, start + 2, start + 3)
  }

  function finish() {
    const geometry = new BufferGeometry()
    geometry.setIndex(indices)
    geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(corners, 2))
    geometry.setAttribute('color', new Float32BufferAttribute(tints, 3))
    geometry.setAttribute('phase', new Float32BufferAttribute(phases, 2))
    const power = { value: 0 },
      clock = { value: 0 }
    const mat = new ShaderMaterial({
      uniforms: { power, clock },
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
        uniform float power,clock;
        attribute vec2 phase;
        varying vec3 tint;
        varying vec2 coord;
        varying float strength;
        void main(){
          vec4 eye=modelViewMatrix*vec4(position,1.);
          coord=uv;
          tint=color;
          float lit=clamp(power*2.1-.52*phase.x,0.,1.);
          float breath=.92+.06*sin(phase.y+.68*clock)+.02*sin(phase.y*3.2+1.41*clock);
          strength=lit*breath*(1.-smoothstep(57.,114.,-eye.z));
          eye.z+=.16;
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader: `
        varying vec3 tint;
        varying vec2 coord;
        varying float strength;
        void main(){
          vec2 q=coord*vec2(1.11,1.);
          float r=dot(q,q);
          float glow=(.32*exp(-5.*r)+.14*exp(-2.4*r))*(1.-smoothstep(.46,1.,r));
          float sill=.26*exp(-16.*abs(q.y+.32)-10.*q.x*q.x);
          gl_FragColor=vec4(tint,(glow+sill)*strength);
        }`,
    })
    const mesh = new Mesh(geometry, mat)
    mesh.name = '窗沿的灯火'
    mesh.visible = false
    mesh.userData.emissive = true
    mesh.renderOrder = 2
    return {
      mesh,
      update(lamps: number, t: number) {
        mesh.visible = lamps > 0.001
        power.value = lamps
        clock.value = t
      },
    }
  }
  return { place, finish }
}
