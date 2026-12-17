// One real media element shared across user gestures, independent of the
// Web Audio output device. Never route it back into the AudioContext.
type Track = 'bay' | 'takeoff' | 'prelude' | 'ending'

export function toyMedia(audio: HTMLAudioElement, base: string, onFailure: (why: string) => void) {
  let current: Track | undefined
  let generation = 0
  let timer = 0
  let wanted = false
  let offset = 0
  audio.preload = 'auto'
  audio.setAttribute('playsinline', '')
  function stop() {
    generation++
    wanted = false
    window.clearTimeout(timer)
    audio.pause()
  }
  function play(track: Track, time?: number) {
    const id = ++generation
    wanted = true
    window.clearTimeout(timer)
    const changed = current !== track
    current = track
    const failed = (reason: string) => {
      if (generation !== id) return
      stop()
      current = undefined
      onFailure(reason)
    }
    try {
      if (changed) {
        audio.loop = track === 'bay'
        audio.src = base + track + '.mp3'
        audio.load()
      }
      offset = time ?? (changed ? 0 : audio.currentTime)
      if (time !== undefined && Math.abs(audio.currentTime - time) > 0.08) audio.currentTime = time
      const began = audio.currentTime
      // A resolved play promise alone doesn't prove the decoder clock advanced.
      timer = window.setTimeout(() => {
        if (audio.paused || audio.currentTime === began) failed('播放停滞')
      }, 4500)
      void audio.play().catch((error) => {
        failed(audio.error ? '媒体错误 ' + audio.error.code : error.name)
      })
    } catch {
      failed('无法播放')
    }
  }
  audio.onended = () => {
    if (!audio.ended || !wanted) return
    if (current === 'takeoff') play('bay')
    else stop()
  }
  audio.ontimeupdate = () => {
    if (wanted && !audio.paused && Math.abs(audio.currentTime - offset) > 0.05)
      window.clearTimeout(timer)
  }
  return {
    play,
    stop,
    get track() { return current },
    get paused() { return audio.paused },
    dispose() {
      stop()
      audio.onended = audio.ontimeupdate = null
      audio.removeAttribute('src')
      audio.load()
      audio.remove()
    },
  }
}
