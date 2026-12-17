import type { SafetySDK } from './inputSafety.ts'

declare global {
  interface Window { toy?: Toy & SafetySDK }
}

// The Toy preview and the published build share this entry with the offline game.
// Only the hosted game may fetch the SDK. Audio never waits for that request.
type Insets = Record<'top' | 'right' | 'bottom' | 'left', number>
type Mode = { orientation: 'portrait' | 'landscape', immersive: boolean }
type State = Partial<Mode> & { safeArea?: Partial<Insets> }
type OrientationUI = {
  render(wide: boolean, busy: boolean, toggle: () => void): void
  notice(message: string): void
}
type Toy = {
  isSupport(name: string): Promise<boolean>
  onContainerChange(listener: (state: State) => void): () => void
  setContainerMode(mode: Mode): Promise<void>
  getContainerState(): Promise<State>
}

// A resolved request only means the bridge returned. Keep the old label until
// the container confirms both fields, even when rotation spans several events.
function orientationSwitch(sdk: Toy, signal: AbortSignal, ui: OrientationUI) {
  let wide: boolean | undefined
  let pending: Mode | undefined
  let timer: ReturnType<typeof setTimeout>
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true })

  function failed(request: Mode, message: string) {
    if (signal.aborted || request !== pending) return
    clearTimeout(timer)
    pending = undefined
    ui.render(!!wide, false, toggle)
    ui.notice(message)
  }
  async function toggle() {
    if (signal.aborted || pending || wide === undefined) return
    const request: Mode = { orientation: wide ? 'portrait' : 'landscape', immersive: !wide }
    pending = request
    ui.render(wide, true, toggle)
    timer = setTimeout(() => failed(request, '未确认屏幕切换，可再试一次'), 4500)
    try {
      await sdk.setContainerMode(request)
    } catch {
      failed(request, '暂时无法切换方向，请稍后再试')
    }
  }
  return ({ orientation, immersive }: State) => {
    if (signal.aborted || !orientation || immersive === undefined) return
    if (pending) {
      if (pending.orientation !== orientation || pending.immersive !== immersive) return
      clearTimeout(timer)
      pending = undefined
    } else if (wide === (orientation === 'landscape')) return
    wide = orientation === 'landscape'
    ui.render(wide, false, toggle)
  }
}

function inBiliApp() {
  return /BiliApp|BiliDroid|bili-universal|bilibili/i.test(navigator.userAgent)
}

export function isToy() {
  if (location.protocol === 'file:') return false
  return location.pathname.startsWith('/toy/') || inBiliApp()
    || !!window.toy || !!globalThis.document?.documentElement?.dataset.toyMedia
}

export function toyLayout(world: HTMLElement, signal: AbortSignal, ui?: OrientationUI) {
  if (!isToy()) return false
  const mobile = inBiliApp() || navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches
  if (mobile) world.classList.add('toy-mobile')

  function update({ safeArea }: State) {
    if (!safeArea || signal.aborted) return
    world.classList.add('toy-mobile')
    for (const edge of ['top', 'right', 'bottom', 'left'] as const) {
      const px = safeArea[edge] ?? 0
      world.style.setProperty('--toy-' + edge, (Number.isFinite(px) ? Math.max(0, px) : 0) + 'px')
    }
  }
  async function connect() {
    const sdk = window.toy
    if (!sdk || signal.aborted) return
    try {
      if (await sdk.isSupport('onContainerChange')) {
        if (signal.aborted) return
        // The subscription delivers the initial state, then changes on rotation.
        let latest: State | undefined
        let sync: ReturnType<typeof orientationSwitch> | undefined
        const off = sdk.onContainerChange((state) => {
          latest = state
          update(state)
          sync?.(state)
        })
        signal.addEventListener('abort', off, { once: true })
        if (mobile && ui && await sdk.isSupport('setContainerMode').catch(() => false) && !signal.aborted) {
          sync = orientationSwitch(sdk, signal, ui)
          if (latest) sync(latest)
        }
        return
      }
    } catch { /* Some clients only support snapshots. */ }
    try {
      if (!(await sdk.isSupport('getContainerState')) || signal.aborted) return
      let revision = 0
      const refresh = async () => {
        const id = ++revision
        try {
          const state = await sdk.getContainerState()
          if (id === revision) update(state)
        } catch { /* Keep the last valid insets. */ }
      }
      window.addEventListener('resize', refresh, { signal })
      void refresh()
    } catch { /* Web and older clients retain the CSS fallback. */ }
  }
  if (window.toy) void connect()
  else if (location.protocol === 'https:') {
    const existing = document.getElementById('toy-sdk')
    const script = existing ?? document.createElement('script')
    script.addEventListener('load', connect, { signal, once: true })
    if (!existing) {
      script.setAttribute('src', 'https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js')
      document.head.append(script)
    }
  }
  return mobile
}
