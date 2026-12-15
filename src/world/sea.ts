import { route } from './flight.ts'
import { coastRadius } from './islands.ts'
import { passage, hullX, hullZ, hullYaw, wakeStrength } from './homeward.ts'
import { columns, spanX, spanZ, east, south } from './breeze.ts'
import {
  Camera,
  DataTexture,
  DepthTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Texture,
  Vector3,
  Vector4,
  WebGLRenderTarget,
} from 'three'
import type { Lighting } from './daylight.ts'
import fragmentShader from './water.frag?raw'

function noiseTexture() {
  const pixels = new Uint8Array(256 * 256 * 4)
  let seed = 2934
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    pixels[i] = seed >>> 24
  }
  const texture = new DataTexture(pixels, 256, 256, RGBAFormat)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

export function createSea(camera: PerspectiveCamera, painting: HTMLImageElement) {
  const scene = new Scene()
  const sky = new Texture(painting)
  sky.needsUpdate = true
  const mirror = new WebGLRenderTarget(1, 1)
  // The high-altitude pass bypasses screen antialiasing. Resolve the fine
  // rigging and stripes before mixing cloud transmittance over the hull.
  const coast = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1), samples: 2 })
  const noise = noiseTexture()
  const material = new ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uSky: { value: sky },
      uNoise: { value: noise },
      uMirror: { value: mirror.texture },
      uCoast: { value: coast.texture },
      uDepth: { value: coast.depthTexture },
      uTime: { value: 0 },
      uCutter: { value: new Vector4() },
      uWake: { value: 0 },
      uTown: { value: new Vector3(route[2].x, route[2].z, coastRadius.town) },
      uMill: { value: new Vector3(route[1].x, route[1].z, coastRadius.mill) },
      uAir: { value: columns.map((c) => new Vector4(c.x, c.z, c.radius, c.strength)) },
      uBreeze: { value: new Vector4(east, south, spanX, spanZ) },
      uLight: { value: new Vector4() },
      uOrbit: { value: new Vector4() },
      uViewToWorld: { value: camera.matrixWorld },
      uClipToView: { value: camera.projectionMatrixInverse },
    },
    vertexShader: `
      varying vec2 vScreen;
      void main() {
        vScreen = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader,
  })
  const plane = new Mesh(new PlaneGeometry(2, 2), material)
  plane.frustumCulled = false
  scene.add(plane)
  return {
    scene,
    mirror,
    coast,
    update(time: number, view: Camera, light: Lighting) {
      view.updateMatrixWorld()
      const d = passage(light.hour)
      const yaw = hullYaw(light.hour, d)
      material.uniforms.uCutter.value.set(hullX(d), hullZ(d), Math.cos(yaw), -Math.sin(yaw))
      material.uniforms.uWake.value = wakeStrength(light.hour)
      material.uniforms.uTime.value = time
      material.uniforms.uLight.value.set(light.gold, light.night, light.evening ? 1 : 0, light.lamps)
      material.uniforms.uOrbit.value.set(light.sunAz, light.sunY, light.moonAz, light.moonY)
    },
    dispose() {
      plane.geometry.dispose()
      material.dispose()
      mirror.dispose()
      coast.dispose()
      sky.dispose()
      noise.dispose()
    },
  }
}
