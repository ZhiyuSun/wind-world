// Drag relative to the first contact point, so either thumb can steer.
const steering = ['ArrowRight', 'KeyD', 'ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW', 'ArrowDown', 'KeyS']
export function pilotInput(stick: HTMLElement) {
  const modifiers = ['ShiftLeft', 'ShiftRight']
  let latched = false
  const keys = new Set<string>()
  const thumb = stick.querySelector('i')!
  let origin: PointerEvent | undefined
  let x = 0,
    y = 0
  function release() {
    origin = undefined
    stick.hidden = true
    x = y = 0
  }
  function axis(positive: number, negative: number, analog: number) {
    const pressed = (n: number) => Number(keys.has(steering[n]) || keys.has(steering[n + 1]))
    return pressed(positive) - pressed(negative) || analog
  }
  return {
    key(code: string, active: boolean) {
      if (!steering.includes(code) && !modifiers.includes(code)) return false
      if (active) keys.add(code)
      else keys.delete(code)
      return true
    },
    start(e: PointerEvent) {
      if (origin) return
      origin = e
      stick.style.left = e.clientX + 'px'
      stick.style.top = e.clientY + 'px'
      thumb.style.transform = ''
      stick.hidden = false
    },
    move(e: PointerEvent) {
      if (!origin || origin.pointerId !== e.pointerId) return
      const dx = e.clientX - origin.clientX,
        dy = e.clientY - origin.clientY
      const length = Math.hypot(dx, dy)
      const scale = length < 4 ? 0 : 1 / Math.max(52, length)
      x = dx * scale
      y = -dy * scale
      thumb.style.transform = 'translate(' + x * 39 + 'px,' + -y * 39 + 'px)'
    },
    end(id: number) {
      if (origin?.pointerId === id) release()
    },
    slow: () => latched || modifiers.some((code) => keys.has(code)),
    toggleSlow() {
      latched = !latched
    },
    clear() {
      latched = false
      keys.clear()
      release()
    },
    turn: () => axis(0, 2, x),
    lift: () => axis(4, 6, y),
  }
}
