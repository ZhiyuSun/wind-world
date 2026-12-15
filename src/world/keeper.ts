import {
  AdditiveBlending,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
  type PerspectiveCamera,
} from 'three'
import { harbourOrigin } from './bench.ts'
import { parts } from './geometry.ts'
import type { Flight } from './flight.ts'

// Face the homebound flight from the mill, just below the lantern gallery.
export const azimuth = 2.25
const outX = Math.sin(azimuth),
  outZ = Math.cos(azimuth)
export const sill = new Vector3(harbourOrigin.x + 2.32 * outX, 18.91, harbourOrigin.z + 2.32 * outZ)
const projection = new Vector3()
export function seesKeeper(f: Flight, camera: PerspectiveCamera, night: number) {
  if (f.mode === 'ready' || night < 0.7 || f.y > 49) return false
  const x = camera.position.x - sill.x,
    z = camera.position.z - sill.z
  const d = Math.hypot(x, z)
  if (d > 80 || x * outX + z * outZ < 0.47 * d) return false
  projection.copy(sill).project(camera)
  return (
    projection.z > 0 &&
    projection.z < 1 &&
    Math.abs(projection.x) < 0.84 &&
    Math.abs(projection.y) < 0.78
  )
}

// Two panes painted at setup. Lit objects are silhouettes against the back wall.
function room(answered: boolean) {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = 768
  c.height = 864
  const g = c.getContext('2d')!
  const path = (d: string, color: string, width = 0) => {
    const p = new Path2D(d)
    if (width) {
      g.strokeStyle = color
      g.lineWidth = width
      g.stroke(p)
    } else {
      g.fillStyle = color
      g.fill(p)
    }
  }
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  const dot = (x: number, y: number, r: number, color: string) => {
    g.fillStyle = color
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  const glow = g.createRadialGradient(532, 553, 10, 540, 515, 610)
  glow.addColorStop(0, '#fffed9')
  glow.addColorStop(0.38, '#ffdc80')
  glow.addColorStop(0.75, '#ed9444')
  glow.addColorStop(1, '#a9452a')
  g.fillStyle = glow
  g.fillRect(0, 0, 768, 864)
  const pine = '#593438',
    oak = '#814533',
    ink = '#382d39',
    rim = '#ffd47e'
  g.lineCap = 'round'
  for (let x = 0; x < 768; x += 74) rect(x, 0, 3, 864, '#97422e22')
  for (let i = 0; i < 9; i++) {
    const h = 81 + ((i * 41) % 44)
    rect(27 + i * 32, 189 - h, 29, h, [oak, '#b55736', '#6c5145'][i % 3])
    rect(29 + i * 32, 205 - h, 24, 6, rim)
  }
  rect(0, 189, 345, 14, pine)
  path('M40 202h70l-70 49M294 202h29l-29 38', oak)
  // The hands are separate meshes driven by the bay clock.
  g.save()
  g.translate(542, 103)
  g.scale(0.81, 0.81)
  g.translate(-542, -132)
  dot(542, 135, 98, oak)
  dot(542, 132, 90, '#ecae54')
  dot(542, 132, 81, '#fff0bd')
  for (let i = 0; i < 12; i++)
    dot(542 + 68 * Math.cos((i * Math.PI) / 6), 132 + 68 * Math.sin((i * Math.PI) / 6), 4, oak)
  dot(542, 132, 6, pine)
  g.restore()
  // Lamp, shade and desk.
  path('M552 454L625 353L687 689M637 685H729', oak, 14)
  dot(625, 353, 14, pine)
  dot(530, 483, 33, '#fffeda')
  path('M442 477Q454 384 528 390Q593 406 605 500Z', '#42605a')
  path('M444 477L606 500', rim, 9)
  rect(0, 694, 768, 170, pine)
  rect(0, 694, 768, 12, '#cd7543')
  for (let i = 0; i < 4; i++) rect(593 - i * 8, 676 - i * 16, 152, 13, i % 2 ? oak : ink)
  path('M301 660Q410 635 484 667L597 653L551 693H292Z', '#fff6ca')
  path('M471 672L564 664M452 682L550 677', '#b57c4a', 3)
  // Keeper in profile. The cap, round spectacles, beard and pencil catch the lamplight.
  path('M0 864V420Q63 386 152 409Q236 405 270 487L309 602L408 637L415 694H312L259 864Z', ink)
  path('M45 464Q100 409 174 444L231 562L291 620L401 638L382 704L195 683L87 595Z', '#514047')
  path('M80 443Q140 404 179 438L232 542M265 603L297 621L385 634', '#ba6941', 8)
  path('M396 636L435 613L478 629L496 654L467 671L408 662Z', oak)
  path('M500 571L458 676', ink, 8)
  path(
    'M127 424L145 350Q125 255 212 239Q306 221 326 315L327 344L358 382L331 389L322 431L257 472L216 448L199 483Z',
    '#894639',
  )
  path('M129 386Q78 286 160 252L237 262L226 338Q186 311 194 369Z', '#e8a360')
  path('M106 317L88 237Q181 179 278 227L326 277L382 305L365 325L242 305L173 326Z', ink)
  path('M104 295Q222 244 333 289', '#75605a', 13)
  path('M308 302L321 334L344 372M288 392Q319 370 340 390L326 399', rim, 6)
  path('M214 372Q236 419 282 397L331 413Q321 466 245 500L203 445Z', '#ffd38c')
  path('M211 342L280 353', pine, 6)
  dot(307, 351, 30, pine)
  dot(307, 351, 25, '#f7b167')
  dot(321, 351, 7, ink)
  path('M0 368Q47 375 81 402L147 864H0Z', pine)
  if (answered) {
    // A red paper glider pinned beside the log, matching the player's wing mark.
    path('M410 260L606 278L492 380L480 314Z', '#fff7bf')
    path('M418 264L599 280L480 314Z', '#ff6740')
    path('M480 314L599 280L495 373Z', '#bd352b')
    path('M480 314L495 373L506 323Z', '#7a3028')
    dot(491, 292, 10, '#da3026')
    dot(491, 292, 6, '#ff815b')
  }
  let seed = 54
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 26000; i++)
    rect(noise() * 768, noise() * 864, 2, 3, i % 2 ? '#ffeeaa13' : '#370d1b0b')
  const texture = new CanvasTexture(c)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function keeperWindow() {
  const group = new Group()
  group.name = '守夜人的窗'
  group.position.set(outX * 2.32, sill.y, outZ * 2.32)
  group.rotation.y = azimuth
  const p = parts()
  const sea = 0x265663,
    cream = 0xffdfac,
    gold = 0xda9253
  p.box(0, 0, -0.225, 1.89, 2.09, 0.45, sea)
  p.box(0, 0, 0.01, 1.64, 1.86, 0.046, 0x284251)
  for (const s of [-1, 1]) {
    p.box(s * 0.86, 0, 0.055, 0.12, 1.98, 0.19, cream)
    p.box(s * 0.783, 0, 0.087, 0.046, 1.91, 0.122, gold)
    p.box(0, s * 0.943, 0.052, 1.94, 0.128, 0.19, cream)
    p.box(0, s * 0.87, 0.079, 1.61, 0.055, 0.074, gold)
    p.box(s * 1.144, 0, -0.218, 0.45, 1.88, 0.135, sea)
    for (let j = 0; j < 13; j++)
      p.box(s * 1.147, -0.78 + j * 0.129, -0.122, 0.352, 0.097, 0.08, j % 2 ? 0x49847b : 0x3e746e)
    for (const a of [-1, 1]) p.box(s * 1.16, 0.69 * a, -0.055, 0.46, 0.064, 0.055, 0x273442)
    for (let j = 0; j < 3; j++) p.box(s * 0.86, (j - 1) * 0.834, 0.163, 0.039, 0.039, 0.025, gold)
    p.beam([s * 0.64, -1.06, 0.27], [s * 0.64, -1.45, -0.08], 0.056, sea)
  }
  p.box(0, -1.021, 0.13, 2.13, 0.14, 0.58, cream)
  p.box(0, 1.05, 0.002, 2.18, 0.11, 0.54, 0x436972)
  p.box(0, 0.472, 0.085, 1.59, 0.052, 0.073, cream)
  p.box(0.04, 0.675, 0.092, 0.044, 0.39, 0.08, cream)
  group.add(p.finish())
  const panes = [false, true].map((answered) => {
    const map = room(answered)
    const geo = new PlaneGeometry(1.55, 1.736)
    geo.setAttribute(
      'color',
      new Float32BufferAttribute([0.9, 0.78, 0.7, 0.9, 0.78, 0.7, 1, 1, 1, 1, 1, 1], 3),
    )
    const mat = new MeshBasicMaterial({ map, vertexColors: true })
    mat.addEventListener('dispose', () => map?.dispose())
    const m = new Mesh(geo, mat)
    m.name = answered ? '窗边的红飞机' : '值夜的老周'
    m.userData.emissive = true
    m.position.z = 0.045
    group.add(m)
    return m
  })
  const hands = [0.061, 0.103].map((length, i) => {
    const hand = parts()
    hand.box(0, length * 0.45, 0, 0.011, length, 0.008, 0x402832)
    const mesh = hand.finish()
    mesh.position.set((542 / 768 - 0.5) * 1.55, (0.5 - 103 / 864) * 1.736, 0.054 + i * 0.01)
    mesh.userData.emissive = true
    mesh.name = i ? '值班室分针' : '值班室时针'
    group.add(mesh)
    return mesh
  })
  const haze = new PlaneGeometry(5.7, 5.7, 24, 24)
  const v = haze.getAttribute('position')
  const rgb = []
  for (let i = 0; i < v.count; i++) {
    const radius = Math.hypot(v.getX(i), v.getY(i))
    const power = Math.max(0, 1 - radius / 2.8) ** 3
    rgb.push(power, power * 0.43, power * 0.12)
  }
  haze.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  const aura = new Mesh(
    haze,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      fog: false,
    }),
  )
  aura.position.z = 0.22
  aura.userData.emissive = true
  group.add(aura)
  return {
    group,
    update(t: number, lamps: number, answered: boolean, flash: number, hour = 22) {
      hands[0].rotation.z = (-hour * Math.PI) / 6
      hands[1].rotation.z = -hour * Math.PI * 2
      panes[0].visible = !answered
      panes[1].visible = answered
      const power = 0.24 + 0.76 * lamps
      for (const m of panes) m.material.color.setScalar(power * (0.91 + flash * 0.8))
      aura.visible = lamps > 0
      aura.material.opacity = lamps * (0.37 + 0.027 * Math.sin(t * 2.1) + flash * 1.45)
    },
  }
}

// Night response is timed by the simulation so pausing a photo also holds the knock.
export function replyFlash(age: number) {
  if (age < 0) return 0
  const pulse = (center: number) => Math.exp(-(((age - center) / 0.127) ** 2))
  return pulse(1.22) + pulse(1.74)
}
export function watchSequence() {
  let age = -1,
    beat = 0
  const at = [0, 0.3, 1.1, 1.62]
  return {
    start() {
      age = 0
      beat = 0
    },
    stop() {
      age = -1
    },
    get active() {
      return age >= 0
    },
    get flash() {
      return replyFlash(age)
    },
    tick(dt: number, knock: (inside: boolean) => void) {
      if (age < 0 || dt <= 0) return false
      age += dt
      while (beat < at.length && age >= at[beat]) {
        knock(beat >= 2)
        beat++
      }
      if (age < 2.17) return false
      age = -1
      return true
    },
  }
}
