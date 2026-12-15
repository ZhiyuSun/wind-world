// Development-only comparison. No game state, local storage or user input.
import { createBay } from '../src/world/bay.ts'
import { createFlight, enterFlight } from '../src/world/flight.ts'
import { townView } from '../src/world/views.ts'
import paint from '../src/assets/first-light.jpg'

const output = document.querySelector('pre')
async function measure() {
  const canvas = document.querySelector('canvas')
  const painting = new Image()
  painting.src = paint
  await painting.decode()
  const dpr = Math.min(2, devicePixelRatio)
  const options = new URLSearchParams(location.search)
  const high = options.get('size') === 'high'
  const pace = options.has('pace')
  canvas.style.width = (high ? 2176 : 1280) / dpr + 'px'
  canvas.style.height = (high ? 1224 : 720) / dpr + 'px'
  const now = () => performance.now()
  let interrupted = document.hidden
  document.addEventListener(
    'visibilitychange',
    () => {
      interrupted = true
    },
    { once: true },
  )
  const start = now()
  const bay = createBay(canvas, painting, { matches: false })
  bay.resize()
  const built = now()
  const gl = canvas.getContext('webgl2')
  const pixel = new Uint8Array(4)
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  const f = createFlight()
  bay.setHour(17.67)
  bay.draw(0, 0, f, true)
  sync()
  const ready = now()
  output.textContent =
    '实绘 ' +
    canvas.width +
    ' × ' +
    canvas.height +
    '　场景创建 ' +
    Math.round(built - start) +
    ' ms　含首帧 ' +
    Math.round(ready - start) +
    ' ms\n'
  const tick = () => new Promise(requestAnimationFrame)
  const positions = [
    ['邮局日落', 0, 17.67],
    ['贴海', -1, 12, 3],
    ['穿云', -1, 12, 78],
    ['云顶', -1, 17.67, 117],
    ['小镇', townView, 12],
  ]
  const batches = pace ? 1 : 5,
    frames = pace ? 90 : 12
  const times = positions.map(() => [])
  const show = () =>
    times
      .map((values, i) => {
        if (!values.length) return ''
        const sorted = values.slice().sort((a, b) => a - b)
        if (pace) {
          const quantile = (q) => sorted[Math.ceil(q * sorted.length) - 1].toFixed(2)
          return (
            positions[i][0] +
            '　帧间隔中位值 ' +
            quantile(0.5) +
            ' ms　P95 ' +
            quantile(0.95) +
            ' ms'
          )
        }
        return (
          positions[i][0] +
          '　' +
          sorted[Math.floor(sorted.length / 2)].toFixed(2) +
          ' ms/帧　〔' +
          values.map((x) => x.toFixed(1)).join('，') +
          '〕'
        )
      })
      .join('\n')
  const header = output.textContent
  for (let k = 0; k < batches; k++) {
    for (const [i, [name, id, hour, y]] of positions.entries()) {
      await tick()
      bay.setHour(hour)
      bay.setView(Math.max(id, 0))
      Object.assign(f, createFlight())
      if (id < 0) {
        enterFlight(f, true)
        Object.assign(f, { x: 14, y, z: -61, pitch: y > 85 ? -0.26 : 0.12, heading: 0.12 })
      }
      const draw = (n) => {
        const t = 7 + n / 60
        if (id < 0) f.clock = t
        bay.draw(t, 1 / 60, f, true)
      }
      if (pace) {
        // Keep readbacks out of the browser's presentation loop.
        let last
        for (let j = -10; j <= frames; j++) {
          const stamp = await tick()
          if (interrupted) throw new Error('标签页在后台，请切回前台重新测试')
          if (j > 0) times[i].push(stamp - last)
          last = stamp
          draw(j)
        }
      } else {
        for (let j = -3; j < 0; j++) draw(j)
        sync()
        const t0 = now()
        for (let j = 0; j < frames; j++) draw(j)
        sync()
        times[i].push((now() - t0) / frames)
      }
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw new Error('绘制异常 ' + name)
      output.textContent = header + show()
    }
  }
  output.textContent += pace
    ? '\n计时完成。每处预热 10 帧，采样 90 次浏览器回调间隔。'
    : '\n计时完成。每组 12 帧，组末同步，报告五组中位值。'
  bay.dispose()
}
measure().catch((error) => {
  output.textContent = '计时中断 ' + error.message
  console.error(error)
})
