import { paperPath } from './epilogue.ts'
import { shotSeconds } from './prelude.ts'
import type { Essay } from './wednesday.ts'
import { keeperWindow, seesKeeper, sill } from './keeper.ts'
import { keepsakes } from './keepsakes.ts'
import { meetsBoat, seesSeat, type LetterPlace } from './unsent.ts'
import { observePair } from './companion.ts'
import { seePier } from './pier.ts'
import { photoRig } from './photo.ts'
import { lighting } from './daylight.ts'
import { lanternGlint } from './welcome.ts'
import { beacon, lightScene } from './lighting.ts'
import { columns } from './breeze.ts'
import { createWind, thermal } from './wind.ts'
import {
  FogExp2,
  Group,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import { createHorizon } from './horizon.ts'
import { createSea } from './sea.ts'
import { createFleet, createFlock } from './sailing.ts'
import { createIslands } from './islands.ts'
import { createGlider } from './glider.ts'
import {
  follow,
  scoutFrame,
  mailHeading,
  nightFrame,
  drift,
  takeoffFrame,
  summerFrame,
  closingFrame,
  photoArc,
  catFrame,
  companionFrame,
  pairInFrame,
  bakeryFrame,
  keeperFrame,
  pierFrame,
  returnFrame,
  benchFrame,
  catView,
  townFrame,
  townView,
  quayView,
  windFrame,
  windView,
  windPull,
  framing,
  pixelRatio,
  shotNames,
  vista,
  breachFrame,
  kiteFrame,
  isletFrame,
  isletView,
  whaleFrame,
  whaleView,
  reefView,
  reefFrame,
} from './views.ts'
import { clearance, createFlight, type Flight } from './flight.ts'

export function createBay(
  canvas: HTMLCanvasElement,
  sky: HTMLImageElement,
  motion: MediaQueryList,
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.autoClear = false
  renderer.setClearColor(0x000000, 0)
  const camera = new PerspectiveCamera(49, 1, 0.1, 500)
  const rig = photoRig(camera)
  const sea = createSea(camera, sky)
  const scene = new Scene()
  scene.fog = new FogExp2(0xb1e6fb, 0.0058)
  const fleet = createFleet(),
    flock = createFlock()
  const islands = createIslands(),
    glider = createGlider()
  const keeper = keeperWindow()
  const filmPilot = createFlight()
  let replyAt = -Infinity
  let savedLens: { fov: number; zoom: number } | undefined
  islands.town.add(keeper.group)
  let byWindow = false,
    arrivedAt = 0,
    answered = false,
    flash = 0
  const sceneMail = keepsakes(islands.town, glider.plane)
  let letterPlace: LetterPlace = 'bench'
  const horizon = createHorizon()
  const wind = createWind()
  const streams = columns.map((_, i) => thermal(i))
  scene.add(wind.mesh, ...streams.map((stream) => stream.mesh))
  const coast = new Group()
  coast.add(fleet.group, islands.town, islands.mill, horizon.group)
  scene.add(coast, flock.group, glider.group)
  const illuminate = lightScene(scene, horizon.materials, glider.plane)
  const tower = beacon()
  coast.add(tower.shaft, tower.halo)
  let hour = 8.6
  const position = new Vector3(),
    target = new Vector3(),
    look = new Vector3()
  const chase = new Vector3(),
    focus = new Vector3()
  let night = 0
  let baking = false
  let doorstep = false
  let index = 0
  const shot = () =>
    index === 0 || index >= windView ? vista(camera.aspect) : framing(index - 1, camera.aspect)
  let frame = shot()
  let yaw = 0,
    pitch = 0,
    zoom = 1
  let aimX = 0,
    aimY = 0,
    aimZoom = 1
  let cameraHeading = 0,
    tailing = false
  let lit = false

  function resize() {
    const w = Math.max(1, canvas.clientWidth)
    const h = Math.max(1, canvas.clientHeight)
    const dpr = pixelRatio(w, h, window.devicePixelRatio || 1)
    renderer.setDrawingBufferSize(w, h, dpr)
    cut ||= camera.aspect !== w / h
    camera.aspect = w / h
    frame = shot()
    sea.coast.setSize(Math.ceil(w * dpr), Math.ceil(h * dpr))
    sea.mirror.setSize(Math.ceil(w * dpr * 0.54), Math.ceil(h * dpr * 0.54))
  }

  let cut = false
  function setView(id: number, closeUp = false) {
    doorstep = closeUp && id === townView
    const previous = index
    index = id === isletView ? id : MathUtils.euclideanModulo(id, shotNames.length)
    // Do not fly the camera through the whole bay between distant shots.
    cut ||= (previous >= windView || index >= windView) && index !== previous
    frame = shot()
    aimX = aimY = 0
    aimZoom = 1
  }

  function viewpoint(t: number, dt: number, snap: boolean, breach: number) {
    const ease = snap || cut ? 1 : 1 - Math.exp(-dt * 3.1)
    cut = false
    const input = snap ? 1 : 1 - Math.exp(-dt * 10)
    position.lerp(look.fromArray(frame.eye), ease)
    target.lerp(look.fromArray(frame.target), ease)
    camera.fov = byWindow
      ? keeperFrame(t, camera.aspect, position, target, motion.matches ? 6 : t - arrivedAt)
      : doorstep
        ? bakeryFrame(t, camera.aspect, position, target)
        : index === catView
          ? catFrame(t, camera.aspect, position, target)
          : index === townView || index === quayView
            ? townFrame(index === quayView, t, camera.aspect, position, target)
            : index === windView
              ? windFrame(t, camera.aspect, position, target)
              : index === isletView
                ? isletFrame(t, camera.aspect, position, target)
                : index === whaleView
                  ? whaleFrame(t, camera.aspect, position, target, breach)
                  : index === reefView
                    ? reefFrame(t, camera.aspect, position, target)
                    : MathUtils.lerp(camera.fov, frame.fov, ease)
    yaw = MathUtils.lerp(yaw, aimX, input)
    pitch = MathUtils.lerp(pitch, aimY, input)
    zoom = MathUtils.lerp(zoom, aimZoom, input)
    camera.zoom = zoom * Math.max(1, camera.aspect / 2.38)
    camera.position.copy(position)
    if (index !== catView && !doorstep && !byWindow) {
      drift(camera.position, t)
    }
    camera.lookAt(target)
    camera.rotateY(yaw)
    camera.rotateX(pitch)
    tailing = false
  }

  function chaseCamera(f: Flight, dt: number, recordedHeading?: number) {
    if (!tailing) cameraHeading = f.clock >= 5 ? f.heading : 0
    tailing = true
    const u = MathUtils.smoothstep(f.clock, 0, 2.9)
    const d = f.heading - cameraHeading
    cameraHeading += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 6.4))
    const h =
      recordedHeading ??
      (motion.matches ? cameraHeading : mailHeading(f, camera.aspect, cameraHeading))
    const dx = Math.sin(h),
      dz = -Math.cos(h)
    const narrow = MathUtils.clamp((1 - camera.aspect) * 1.85, 0, 1)
    const pull = windPull(f)
    const distance = follow.distance + narrow * 3.1 + pull * 1.52
    chase.set(
      f.x - dx * distance,
      f.y + follow.height + narrow * 0.72 - f.pitch * 2 + pull * 0.51,
      f.z - dz * distance,
    )
    focus.set(f.x + dx * 3, f.y + 0.51 + f.pitch * 1.34 + pull * 0.47, f.z + dz * 3)
    kiteFrame(f, camera.aspect, h, chase, focus)
    companionFrame(f, camera.aspect, h, chase, focus)
    chase.y = Math.max(chase.y, clearance(chase.x, chase.z, f.passage) + 1.4)
    breachFrame(f.breach, f.clock + f.swimOffset, camera.aspect, chase, focus)
    let fov = benchFrame(
      f,
      camera.aspect,
      chase,
      focus,
      follow.fov + Math.min(16, Math.max(0, f.speed - 7) * 1.29) + narrow * 7 + 5.2 * pull,
    )
    if (!motion.matches && !f.returning && !f.benchRun) {
      const nextFov = pierFrame(f, h, camera.aspect, chase, focus, fov)
      if (nextFov !== fov) chase.y = Math.max(chase.y, clearance(chase.x, chase.z, f.passage) + 1.4)
      fov = nextFov
    }
    if (f.returnMix) fov = returnFrame(f, camera.aspect, chase, focus, fov)
    if (recordedHeading !== undefined) fov = scoutFrame(f, camera.aspect, chase, focus, fov)
    camera.position.copy(chase)
    look.copy(focus)
    camera.fov = takeoffFrame(f, camera.aspect, camera.position, look, fov)
    camera.lookAt(look)
    camera.rotateZ(f.bank * 0.085 * u)
    camera.zoom = MathUtils.lerp(Math.max(1, camera.aspect / 2.38), 1, u)
  }

  function draw(
    t: number,
    dt: number,
    f: Flight,
    snap = false,
    screenTime = -1,
    ending?: Essay['scene'],
    shot?: { heading: number; nightAge?: number; lift: number; trails: number },
  ) {
    if (screenTime >= 0) savedLens ??= { fov: camera.fov, zoom: camera.zoom }
    else if (savedLens) {
      camera.fov = savedLens.fov
      camera.zoom = savedLens.zoom
      savedLens = undefined
    }
    if (ending) {
      f = filmPilot
      paperPath(f, t, ending)
      camera.fov = closingFrame(t, camera.aspect, camera.position, look, f)
      camera.zoom = 1
      camera.lookAt(look)
    } else if (shot?.nightAge !== undefined) {
      camera.fov = nightFrame(shot.nightAge, camera.aspect, camera.position, look)
      camera.zoom = 1
      camera.lookAt(look)
    } else if (screenTime >= 0) {
      camera.fov = summerFrame(screenTime, camera.aspect, camera.position, look, motion.matches)
      camera.zoom = 1
      camera.lookAt(look)
    } else if (rig.active) rig.apply(dt)
    else if (f.mode === 'ready') viewpoint(t, dt, snap, f.breach)
    else chaseCamera(f, dt, shot?.heading)
    camera.updateProjectionMatrix()
    const light = lighting(hour)
    night = light.night
    illuminate(light)
    glider.illuminate(light)
    tower.update(t, light.lamps, screenTime < 0 && !lit && !rig.active ? lanternGlint(f) : 0)
    sea.update(t, camera, light)
    horizon.update(
      t,
      camera.position,
      f.mode === 'ready' ? t : f.clock + f.swimOffset,
      f.breach,
      light.lamps,
      f.mode === 'ready' ? undefined : f,
    )
    fleet.update(t)
    const lift = shot?.lift ?? 1
    flock.update(t, f, camera.position, lift, night)
    baking = islands.update(t, lit, light.lamps, light.hour, f.bellAge, letterPlace === 'boat')
    keeper.update(t, light.lamps, answered, motion.matches ? 0 : flash, light.hour)
    sceneMail.update(letterPlace, t, f.mailAge)
    if (screenTime >= 0 || f.mode !== 'ready' || index !== 0 || motion.matches) replyAt = -Infinity
    glider.update(f, t, night, t - replyAt, shot?.trails)
    for (const stream of streams) stream.mesh.visible = false
    wind.mesh.visible = false
    flock.group.visible = glider.group.visible = false
    coast.scale.y = -1
    renderer.setRenderTarget(sea.mirror)
    renderer.clear()
    renderer.render(scene, camera)
    coast.scale.y = 1
    const elevated = camera.position.y > 36
    if (elevated) {
      renderer.setRenderTarget(sea.coast)
      renderer.clear()
      renderer.render(scene, camera)
      coast.visible = false
    }
    if (lift > 0) {
      wind.update(f)
      wind.mesh.material.opacity *= lift
      for (const stream of streams) {
        stream.update(t, camera.position, light.night)
        stream.mesh.material.opacity *= lift
      }
    }
    flock.group.visible = true
    glider.group.visible = ending
      ? t >= shotSeconds
      : f.mode !== 'ready' || (index === 0 && shot?.nightAge === undefined)
    renderer.setRenderTarget(null)
    renderer.clear()
    renderer.render(sea.scene, camera)
    renderer.render(scene, camera)
    coast.visible = true
  }

  return {
    rig,
    showWindow(visible: boolean, start: number) {
      if (visible && !byWindow) cut = true
      byWindow = visible
      arrivedAt = start
    },
    setWindow(known: boolean, pulse: number) {
      answered = known
      flash = pulse
    },
    liftWing(t: number) {
      replyAt = t
    },
    showSquares(value: boolean) {
      glider.squares.visible = value
    },
    hitPaper(x: number, y: number) {
      const center = glider.plane.position.clone().project(camera)
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      const radius = Math.max(
        25,
        (h * camera.zoom * 0.78) /
          (Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(glider.plane.position)),
      )
      return center.z > 0 && center.z < 1 &&
        Math.hypot(x - (center.x + 1) * w * 0.5, y - (1 - center.y) * h * 0.5) < radius
    },
    seesWindow: (f: Flight) => seesKeeper(f, camera, night),
    hitWindow(x: number, y: number) {
      const center = sill.clone().project(camera)
      const width = canvas.clientWidth,
        height = canvas.clientHeight
      const size =
        (height * 0.96 * camera.zoom) /
        (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(sill))
      return (
        center.z > 0 &&
        center.z < 1 &&
        Math.abs(x - (center.x + 1) * width * 0.5) < Math.max(23, size) &&
        Math.abs(y - (1 - center.y) * height * 0.5) < Math.max(23, size * 1.15)
      )
    },
    kitchenVolume() {
      if (!baking) return 0
      const origin = islands.town.position
      const d = Math.hypot(
        camera.position.x - origin.x - 18,
        camera.position.z - origin.z - 15.25,
        camera.position.y - 7,
      )
      return 1 - MathUtils.smoothstep(d, 8, 24)
    },
    releaseMail: sceneMail.release,
    hitMail: (x: number, y: number) =>
      sceneMail.hit(camera, x, y, canvas.clientWidth, canvas.clientHeight),
    setLetterPlace(place: LetterPlace) {
      letterPlace = place
    },
    seesSeat: (f: Flight) => seesSeat(f, camera),
    meetsBoat: (f: Flight) => meetsBoat(f, hour, camera),
    observePair: (f: Flight, dt: number) => observePair(f, pairInFrame(f, camera), dt),
    seesPier: (f: Flight) => seePier(f, camera),
    framePhoto(f: Flight) {
      if (f.mode === 'ready') rig.begin(target, byWindow ? 0.18 : photoArc(index))
      else if (f.returnMix > 0.9) rig.begin(focus, photoArc(quayView))
      else if (f.benchMix > 0.9) rig.begin(focus, photoArc(catView))
      else rig.begin(new Vector3(f.x, f.y, f.z))
    },
    resize,
    draw,
    setView,
    setHour(value: number) {
      hour = value
    },
    light(value: boolean) {
      lit = value
    },
    pan(dx: number, dy: number) {
      if (rig.active) return rig.drag(dx, dy)
      aimX = MathUtils.clamp(aimX + (dx * 0.0024) / zoom, -0.65, 0.65)
      aimY = MathUtils.clamp(aimY + (dy * 0.0024) / zoom, -0.4, 0.35)
    },
    magnify(factor: number) {
      if (rig.active) return rig.zoom(factor)
      aimZoom = MathUtils.clamp(aimZoom * factor, 0.82, 1.94)
    },
    dispose() {
      horizon.dispose()
      scene.traverse((obj) => {
        if (obj instanceof Mesh) {
          obj.geometry.dispose()
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material]
          materials.forEach((m) => m.dispose())
        }
      })
      fleet.cloth.dispose()
      sea.dispose()
      renderer.dispose()
    },
  }
}
