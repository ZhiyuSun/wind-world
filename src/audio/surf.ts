import { toyMedia } from './media.ts'
import type { Flight } from '../world/flight.ts'
import { mixer } from './mix.ts'
import { paperPhrase } from './phrase.ts'
import { summerPlayer } from './summer.ts'
import { kitchen } from './kitchen.ts'
import { createEvening } from './evening.ts'
// The engine is allocated only in response to a user gesture.
function buildSurf(mobileToy: boolean) {
  if (mobileToy) {
    // Use media playback when supported; hosts may not expose a writable session.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    try {
      if (session?.type === 'auto') session.type = 'playback'
    } catch { /* Web Audio still works without the optional session API. */ }
  }
  const Audio = window.AudioContext ?? (window as Window & {
    webkitAudioContext?: typeof AudioContext
  }).webkitAudioContext ?? AudioContext
  const ctx = new Audio()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const noise = ctx.createBuffer(2, 6 * ctx.sampleRate, ctx.sampleRate)
  for (let i = 0; i < 2; i++) {
    const channel = noise.getChannelData(i)
    for (let j = 0; j < channel.length; j++) channel[j] = Math.random() * 2 - 1
  }
  const mix = mixer(ctx, master, noise)
  return {
    ctx,
    master,
    mix,
    noise,
    phrase: paperPhrase(ctx, mix.effects),
    kitchen: kitchen(ctx, mix.effects, noise),
    summer: summerPlayer(ctx, master),
    evening: createEvening(ctx, mix.keys),
  }
}

export function createSound(mobileToy = false, report?: (why: string) => void) {
  let surf: ReturnType<typeof buildSurf> | undefined
  let enabled = false
  let screening = false
  let audibleFilm = false
  let suspendTimer = 0
  let quietUntil = 0
  let revision = 0
  const wantsAudio = () => (screening ? audibleFilm : enabled) && !document.hidden
  let filmOffset = 0
  let endingFilm = false
  let media: ReturnType<typeof toyMedia> | undefined
  const base = mobileToy && document.documentElement?.dataset.toyMedia
  if (base) {
    const audio = document.createElement('audio')
    audio.hidden = true
    document.body.append(audio)
    media = toyMedia(audio, base, (why) => {
      media?.dispose()
      media = undefined
      if (wantsAudio() && screening) surf?.summer.play(filmOffset, endingFilm)
      report?.(why)
    })
  }
  function prepare() {
    try {
      surf ??= buildSurf(mobileToy)
    } catch (error) {
      if (!media) throw error
    }
  }
  async function syncContext() {
    if (!surf) return
    const { ctx, master } = surf
    window.clearTimeout(suspendTimer)
    const audible = wantsAudio()
    master.gain.setTargetAtTime(audible ? 0.65 : 0, ctx.currentTime, 0.11)
    if (!audible) {
      suspendTimer = window.setTimeout(() => void ctx.suspend().catch(() => {}), 560)
      return
    }
    // resume() can stay pending indefinitely when the host blocks playback.
    let timeout = 0
    try {
      await Promise.race([
        ctx.resume(),
        new Promise<never>((_, reject) => {
          timeout = window.setTimeout(() => reject(new Error('Audio resume timeout')), 2000)
        }),
      ])
      if (ctx.state && ctx.state !== 'running') throw new Error('Audio interrupted')
    } finally {
      window.clearTimeout(timeout)
    }
  }
  async function sync(takeoff = false) {
    if (!media) return syncContext()
    if (!wantsAudio()) media.stop()
    else if (screening) media.play(endingFilm ? 'ending' : 'prelude', filmOffset)
    else if (takeoff) media.play('takeoff', 0)
    else media.play(media.track === 'takeoff' ? 'takeoff' : 'bay')
    // A blocked effects context must not stop the media player.
    await syncContext().catch(() => {})
  }
  return {
    // A user explicitly requests sound for this screening. Restore the
    // original ambient mix when control returns to the pilot.
    film(offset: number, playing: boolean, audible: boolean, ending = false) {
      screening = offset >= 0
      audibleFilm = audible
      filmOffset = offset
      endingFilm = ending
      if (screening && audible) prepare()
      void sync().catch(() => {})
      if (!surf) return
      if (screening) {
        surf.phrase.release()
        surf.mix.film(offset, ending)
      } else {
        // Leave a breath of surf before the dusk accompaniment can return.
        quietUntil = surf.ctx.currentTime + 1.8
      }
      if (!media && screening && playing && audible) surf.summer.play(offset, ending)
      else surf.summer.stop(!screening && enabled)
    },
    async toggle(takeoff = false) {
      prepare()
      const change = ++revision
      enabled = !enabled
      if (!enabled) surf?.phrase.release()
      try {
        await sync(takeoff)
      } catch (error) {
        if (change === revision && !screening && !document.hidden) {
          enabled = false
          await sync()
          throw error
        }
      }
      return enabled
    },
    retry() {
      if (!wantsAudio()) return
      if (media?.paused) void sync().catch(() => {})
      else if (surf && surf.ctx.state !== 'running') void syncContext().catch(() => {})
    },
    sync,
    filmFrame(t: number, ending: boolean) {
      filmOffset = t
      if (screening && audibleFilm) surf?.mix.film(t, ending)
    },
    bay(flight: Flight, reading: boolean, paused: boolean, hour: number) {
      if (!surf || !enabled || screening || document.hidden) return
      surf.mix.bay(flight, reading, paused)
      if (!reading && !paused) surf.evening(hour, quietUntil)
    },
    phrase(kind: 'takeoff' | 'reply', starting = false) {
      if (!enabled || screening || document.hidden) return
      if (kind === 'takeoff' && media && !starting) media.play('takeoff', 0)
      if (!surf) return
      quietUntil = surf.ctx.currentTime + 2.8
      surf.evening(0)
      if (kind !== 'takeoff' || !media) surf.phrase.play(kind)
    },
    bakery(dt: number, near: number) {
      if (enabled && !screening && !document.hidden) surf?.kitchen(dt, near)
    },
    paper() {
      if (!surf || !enabled || screening || document.hidden) return
      const { ctx, master, noise } = surf
      for (const [offset, pitch, level] of [[0, 2600, 0.075], [0.13, 1480, 0.05]]) {
        const rustle = ctx.createBufferSource(), band = ctx.createBiquadFilter(), env = ctx.createGain()
        const t = ctx.currentTime + offset
        rustle.buffer = noise
        band.type = 'bandpass'
        band.frequency.setValueAtTime(pitch, t)
        band.frequency.exponentialRampToValueAtTime(pitch * 0.42, t + 0.23)
        env.gain.setValueAtTime(0, t)
        env.gain.linearRampToValueAtTime(level, t + 0.045)
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
        rustle.connect(band).connect(env).connect(master)
        rustle.start(t, offset, 0.29)
      }
    },
    knock(inside: boolean) {
      if (!surf || !enabled || screening || document.hidden) return
      const { ctx, mix } = surf
      const at = ctx.currentTime
      for (const ratio of [1, 2.83]) {
        const tone = ctx.createOscillator(),
          volume = ctx.createGain()
        tone.frequency.value = ratio * (inside ? 468 : 685)
        const peak = (inside ? 0.054 : 0.078) / ratio
        volume.gain.setValueAtTime(0, at)
        volume.gain.linearRampToValueAtTime(peak, at + 0.004)
        volume.gain.exponentialRampToValueAtTime(0.00001, at + 0.19)
        tone.connect(volume).connect(mix.effects)
        tone.start(at)
        tone.stop(at + 0.2)
      }
    },
    pier(side: number) {
      if (!surf || !enabled || screening || document.hidden) return
      const { ctx, mix } = surf
      const pan = ctx.createStereoPanner()
      pan.pan.value = Math.max(-0.78, Math.min(0.78, side / 19))
      pan.connect(mix.effects)
      // A single bronze strike. The bright partials fade ahead of the low pair.
      const start = ctx.currentTime + 0.035
      for (const [hz, level, life] of [
        [392, 0.043, 2.6],
        [393.6, 0.024, 2.15],
        [782, 0.038, 1.73],
        [1037, 0.018, 1.04],
        [1581, 0.01, 0.48],
        [2085, 0.005, 0.19],
      ]) {
        const oscillator = ctx.createOscillator(),
          gain = ctx.createGain()
        oscillator.frequency.value = hz
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(level, start + 0.009)
        gain.gain.exponentialRampToValueAtTime(0.00005, start + life)
        oscillator.connect(gain).connect(pan)
        oscillator.start(start)
        oscillator.stop(start + life + 0.01)
      }
    },
    chime(index: number) {
      if (!surf || !enabled || screening || document.hidden) return
      const { ctx, mix } = surf
      const motifs = [
        [74, 81], // Crossing the clouds. The mail ship completes the phrase.
        [69, 74, 78],
        [71, 74, 81],
        [66, 69, 73, 76, 74],
        [50, 57, 62, 66, 69],
        [85, 90],
        [69, 76, 81, 83, 88],
        [45, 52, 57, 62, 66, 69, 73, 76, 74, 69, 64, 66, 62],
        [90, 97, 93],
        [93, 100, 102, 97, 90, 95, 97, 88],
        [76, 81],
        [81, 76],
      ]
      const sky = index === 0 || index === 5
      const strength = sky ? 0.58 : 1
      motifs[index].forEach((note, i) => {
        const start =
          ctx.currentTime +
          i * (index === 7 ? 0.34 : index >= 8 ? 0.285 : 0.235) +
          (index >= 8 ? 0.092 * Math.sin(i * 2) : 0)
        for (const [ratio, amount] of [
          [1, index >= 8 ? 0.04 : 0.072],
          [index >= 8 ? 2.68 : 2.01, index >= 8 ? 0.005 : 0.019],
          [3.98, index >= 8 ? 0.001 : 0.007],
        ]) {
          const tone = ctx.createOscillator(),
            env = ctx.createGain()
          tone.frequency.value = 440 * 2 ** ((note - 69) / 12) * ratio
          env.gain.setValueAtTime(0, start)
          env.gain.linearRampToValueAtTime(
            amount * strength,
            start + (index === 7 ? 0.18 : sky ? 0.112 : 0.024),
          )
          env.gain.exponentialRampToValueAtTime(0.0001, start + 2.6 / Math.sqrt(ratio))
          tone.connect(env).connect(mix.effects)
          tone.start(start)
          tone.stop(start + 2.7)
        }
      })
    },
    dispose() {
      window.clearTimeout(suspendTimer)
      media?.dispose()
      void surf?.ctx.close()
    },
  }
}
