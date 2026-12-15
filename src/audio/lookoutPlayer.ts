import { scoreRate } from './summer.ts'
import { renderLookout } from './lookout.ts'

// One immutable take per page. Preparing the buffer needs no audio context
// or permission to play. Only a user action can open the output device.
export function prepareLookout() {
  const channels = renderLookout()
  const buffer = new AudioBuffer({
    numberOfChannels: 2,
    sampleRate: scoreRate,
    length: channels[0].length,
  })
  channels.forEach((samples, i) => buffer.getChannelData(i).set(samples))
  return buffer
}

export function soundtrack(buffer: AudioBuffer, ctx = new AudioContext()) {
  const fade = 0.019
  let current:
    | {
        at: number
        start: number
        source: AudioBufferSourceNode
        gain: GainNode
        failed: boolean
      }
    | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  function stop() {
    const voice = current
    if (!voice) return
    current = undefined
    const now = ctx.currentTime
    const param = voice.gain.gain
    // Also works when a pointer drag interrupts the fade-in. Don't jump
    // straight to unit gain, or leave a stale volume ramp on a stopped take.
    const level = Math.min(1, Math.max(0, (now - voice.start) / fade))
    param.cancelScheduledValues(now)
    param.setValueAtTime(level, now)
    param.linearRampToValueAtTime(0, now + fade)
    voice.source.stop(now + fade)
    timer = setTimeout(() => {
      if (!current && ctx.state === 'running') void ctx.suspend().catch(() => {})
    }, 100)
  }

  return {
    start(at: number) {
      stop()
      clearTimeout(timer)
      const source = ctx.createBufferSource(),
        gain = ctx.createGain()
      source.buffer = buffer
      source.connect(gain).connect(ctx.destination)
      const start = ctx.currentTime
      const voice = { source, gain, start, at, failed: false }
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(1, start + fade)
      source.start(start, at)
      current = voice
      void ctx.resume().catch(() => {
        voice.failed = true
      })
    },
    time() {
      if (!current || current.failed) return
      return current.at + (ctx.currentTime - current.start)
    },
    stop,
    dispose() {
      stop()
      clearTimeout(timer)
      void ctx.close()
    },
  }
}
