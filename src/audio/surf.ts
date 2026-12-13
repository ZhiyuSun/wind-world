// The engine is allocated only in response to a user gesture.
function buildSurf() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const noise = ctx.createBuffer(2, 6 * ctx.sampleRate, ctx.sampleRate)
  for (let i = 0; i < 2; i++) {
    const channel = noise.getChannelData(i)
    for (let j = 0; j < channel.length; j++) channel[j] = Math.random() * 2 - 1
  }
  const source = ctx.createBufferSource()
  source.buffer = noise
  source.loop = true
  for (const [frequency, level, period] of [
    [265, 0.24, 7.6],
    [960, 0.082, 6.1],
    [3680, 0.016, 4.9],
  ]) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = frequency
    filter.Q.value = 0.71
    const layer = ctx.createGain()
    layer.gain.value = level
    const swell = ctx.createOscillator(),
      depth = ctx.createGain()
    swell.frequency.value = 1 / period
    depth.gain.value = level * 0.73
    swell.connect(depth).connect(layer.gain)
    swell.start()
    source.connect(filter).connect(layer).connect(master)
  }
  source.start()
  return { ctx, master }
}

export function createSound() {
  let surf: ReturnType<typeof buildSurf> | undefined
  let enabled = false
  let suspendTimer = 0
  async function sync() {
    if (!surf) return
    const { ctx, master } = surf
    window.clearTimeout(suspendTimer)
    const audible = enabled && !document.hidden
    master.gain.setTargetAtTime(audible ? 0.65 : 0, ctx.currentTime, 0.11)
    if (audible) await ctx.resume()
    else suspendTimer = window.setTimeout(() => void ctx.suspend(), 560)
  }
  return {
    async toggle() {
      surf ??= buildSurf()
      enabled = !enabled
      await sync()
      return enabled
    },
    sync,
    dispose() {
      window.clearTimeout(suspendTimer)
      void surf?.ctx.close()
    },
  }
}
