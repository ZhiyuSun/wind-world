import {
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three'
import { parts } from './geometry.ts'
import { wrapHour } from './daylight.ts'

export const opensAt = (together: boolean) => (together ? 8 : 6)
export const beforeOpening = (together: boolean) => opensAt(together) - 0.2
export function shopHours(hour: number, together: boolean) {
  const h = wrapHour(hour)
  const minutes = (h - opensAt(together)) * 60
  const fold = 1 - MathUtils.smoothstep(h, 18.75, 19)
  const rise = (start: number, duration: number) =>
    MathUtils.smoothstep(minutes, start, start + duration) * fold
  return {
    shutter: rise(0, 6),
    door: rise(1, 7),
    canopy: rise(3, 10),
    first: rise(7, 4),
    second: rise(12, 4),
    third: rise(17, 4),
    oven: rise(0, 8) * (1 - MathUtils.smoothstep(h, 10.61, 12.26)),
    kitchen: h >= opensAt(together) && h < 18.75,
  }
}

// Two hand-drawn boards, made once. The old time still shows through the chalk.
function chalk(together: boolean) {
  if (typeof document === 'undefined') return
  const c = document.createElement('canvas')
  c.width = 480
  c.height = 640
  const ctx = c.getContext('2d')!
  const cream = '#fff1cc',
    gold = '#ffcf72'
  ctx.fillStyle = '#153f40'
  ctx.fillRect(0, 0, 480, 640)
  let seed = 179
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 8200; i++) {
    ctx.fillStyle = i % 2 ? '#87bca414' : '#0a20271a'
    ctx.fillRect(rand() * 480, rand() * 640, 4 + rand() * 11, 1 + rand() * 4)
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const draw = (path: string, ink: string, w: number) => {
    ctx.lineWidth = w
    ctx.strokeStyle = ink
    ctx.stroke(new Path2D(path))
  }
  draw('M19 109 L21 22 460 18 462 622 20 621 19 115', '#96b8a7', 4)
  draw(
    'M139 118 Q130 79 182 61 Q227 41 293 60 Q347 79 341 118 Q335 135 163 132 Q147 131 139 118 Z M190 62 l20 30 M234 55l19 31M278 59l18 28',
    gold,
    9,
  )
  draw('M69 79l25 14M85 126l16-4M377 91l28-16M379 125l18 5', cream, 6)
  const text = (label: string, y: number, size: number, color: string) => {
    ctx.font = '600 ' + size + 'px "Kaiti SC","STKaiti","Songti SC",serif'
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.fillText(label, 240, y)
  }
  text('开 门', 231, 71, cream)
  draw('M92 257 Q254 254 393 256', '#84a496', 3)
  ctx.save()
  ctx.translate(240, together ? 345 : 411)
  ctx.rotate(-0.034)
  ctx.globalAlpha = together ? 0.54 : 1
  ctx.font = 'italic 600 ' + (together ? 107 : 142) + 'px Georgia, serif'
  ctx.fillStyle = cream
  ctx.fillText('6:00', 0, 31)
  ctx.restore()
  if (together) {
    draw('M93 369L389 311 M105 381L364 335', '#ed8d67', 11)
    ctx.save()
    ctx.translate(241, 493)
    ctx.rotate(-0.055)
    ctx.font = 'italic 700 156px Georgia, serif'
    ctx.fillStyle = gold
    ctx.fillText('8:00', 0, 39)
    ctx.restore()
  }
  draw('M82 579 Q219 571 389 570 M193 588L324 583', cream, 5)
  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function shopFront(y: number, z: number) {
  const group = new Group()
  group.name = '面包店的早晨'
  const frame = parts()
  const bx = 19.61
  for (const side of [-1, 1]) {
    frame.box(bx + side * 0.451, y + 1.12, z + 1.81, 0.083, 1.54, 0.105, 0x904626)
    frame.beam(
      [bx + side * 0.425, y + 1.81, z + 1.81],
      [bx + side * 0.425, y + 0.35, z + 1.18],
      0.039,
      0x713924,
    )
    for (const h of [0.63, 1.78])
      frame.box(bx + side * 0.451, y + h, z + 1.87, 0.026, 0.026, 0.015, 0xf9d488)
  }
  frame.box(bx, y + 1.238, z + 1.809, 0.88, 1.15, 0.07, 0x153f40)
  for (const h of [0.626, 1.847]) frame.box(bx, y + h, z + 1.81, 0.87, 0.086, 0.105, 0xc27540)
  frame.box(bx, y + 0.665, z + 1.902, 0.92, 0.04, 0.127, 0xbf6632)
  frame.box(bx + 0.22, y + 0.7, z + 1.907, 0.145, 0.03, 0.029, 0xfff3d4)
  group.add(frame.finish())
  const boards = [false, true].map((changed) => {
    const texture = chalk(changed)
    // The wooden lip shades the top of the chalk face.
    const face = new PlaneGeometry(0.842, 1.129)
    face.setAttribute(
      'color',
      new Float32BufferAttribute([0.82, 0.84, 0.85, 0.82, 0.84, 0.85, 1, 1, 1, 1, 1, 1], 3),
    )
    const mat = new MeshBasicMaterial({
      vertexColors: true,
      map: texture ?? null,
      color: texture ? 0xffffff : 0x153f40,
    })
    mat.addEventListener('dispose', () => texture?.dispose())
    const m = new Mesh(face, mat)
    m.name = changed ? '改过的八点' : '六点开门'
    m.position.set(bx, y + 1.237, z + 1.85)
    group.add(m)
    return m
  })
  const slats = parts()
  for (const s of [-1, 1]) {
    const x = 18 + s * 1.49
    for (let i = 0; i < 12; i++) {
      slats.box(x, -0.052 - i * 0.099, 0, 1.638, 0.098, 0.063, i % 2 ? 0x32787b : 0x347d81)
      slats.box(x, -0.014 - i * 0.099, 0.034, 1.632, 0.01, 0.006, 0x72a69a)
    }
    slats.box(x, -1.192, 0.008, 1.65, 0.047, 0.087, 0x194652)
    slats.box(x, -1.128, 0.052, 0.31, 0.038, 0.055, 0xd5a552)
  }
  const shutter = slats.finish()
  shutter.name = '橱窗卷帘'
  shutter.position.set(0, y + 2.27, z + 0.463)
  group.add(shutter)
  return {
    group,
    update(state: ReturnType<typeof shopHours>, together: boolean) {
      boards[0].visible = !together
      boards[1].visible = together
      shutter.visible = state.shutter < 1
      shutter.scale.y = Math.max(0.01, 1 - state.shutter)
    },
  }
}
