import test from 'node:test'
import assert from 'node:assert/strict'
import { toyLayout } from '../src/ui/toy.ts'

function fixture(t, pathname, toy, ui) {
  const classes = new Set()
  const insets = new Map()
  const controller = new AbortController()
  const world = { classList: classes, style: { setProperty: (k, v) => insets.set(k, v) } }
  for (const [name, value] of Object.entries({
    location: { protocol: 'http:', pathname },
    window: { toy },
    navigator: { maxTouchPoints: 1, userAgent: 'mobile' },
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, value })
    t.after(() => {
      if (old) Object.defineProperty(globalThis, name, old)
      else delete globalThis[name]
    })
  }
  const active = toyLayout(world, controller.signal, ui)
  return { active, classes, insets, controller }
}

test('mobile browser outside Toy keeps the original layout', (t) => {
  const { active, classes } = fixture(t, '/dist/WindWorld.html')
  assert.equal(active, false)
  assert.equal(classes.size, 0)
})

test('mobile preview reserves the host toolbar before SDK availability', (t) => {
  const { active, classes } = fixture(t, '/toy/preview/example/index.html')
  assert.ok(active && classes.has('toy-mobile'))
})

test('Toy safe area follows rotation in CSS pixels and unsubscribes on disposal', async (t) => {
  let update, stopped = false
  const { controller, insets, classes } = fixture(t, '/toy/wind-world/', {
    async isSupport(name) { return name === 'onContainerChange' },
    onContainerChange(listener) {
      update = listener
      listener({ safeArea: { top: 0 } })
      return () => { stopped = true }
    },
  })
  await Promise.resolve()
  assert.ok(classes.has('toy-mobile'))
  assert.equal(insets.get('--toy-top'), '0px')
  update({ safeArea: { top: 127, left: -5, bottom: 31, right: 19 } })
  assert.deepEqual([...insets.values()], ['127px', '19px', '31px', '0px'])
  controller.abort()
  assert.ok(stopped)
  update({ safeArea: { top: 32 } })
  assert.equal(insets.get('--toy-top'), '127px')
})

const portrait = { orientation: 'portrait', immersive: false }
const landscape = { orientation: 'landscape', immersive: true }

async function container(t, { supported = true, request = async () => {} } = {}) {
  const modes = [], messages = [], renders = []
  let update, toggle
  const { controller } = fixture(t, '/toy/wind-world/', {
    async isSupport(name) { return name === 'onContainerChange' || supported },
    onContainerChange(fn) {
      update = fn
      fn(portrait)
      return () => {}
    },
    async setContainerMode(mode) {
      modes.push(mode)
      await request(mode, update)
    },
  }, {
    notice: message => messages.push(message),
    render(wide, busy, action) {
      renders.push({ wide, busy })
      toggle = action
    },
  })
  t.after(() => controller.abort())
  await new Promise(resolve => setImmediate(resolve))
  return { modes, messages, renders, update, toggle, controller }
}

test('Toy only changes the label after confirmation of both orientation and immersive mode', async t => {
  const { modes, renders, update, toggle } = await container(t)
  assert.deepEqual(modes, [])
  assert.deepEqual(renders.at(-1), { wide: false, busy: false })
  await toggle()
  await toggle()
  assert.deepEqual(modes, [landscape])
  update({ ...landscape, immersive: false })
  assert.deepEqual(renders.at(-1), { wide: false, busy: true })
  update(landscape)
  assert.deepEqual(renders.at(-1), { wide: true, busy: false })
  await toggle()
  assert.deepEqual(modes, [landscape, portrait])
  update(portrait)
  assert.deepEqual(renders.at(-1), { wide: false, busy: false })
})

test('a synchronous Toy notification and host-initiated exit both update the action', async t => {
  const { renders, update, toggle } = await container(t, { request: (mode, fn) => fn(mode) })
  await toggle()
  assert.deepEqual(renders.at(-1), { wide: true, busy: false })
  update(portrait)
  assert.deepEqual(renders.at(-1), { wide: false, busy: false })
})

test('Toy clients without mode control keep the original browser button', async t => {
  const { renders, modes } = await container(t, { supported: false })
  assert.deepEqual(renders, [])
  assert.deepEqual(modes, [])
})

test('rejected Toy mode requests leave the current mode usable', async t => {
  const { renders, messages, toggle } = await container(t, { request: () => { throw Error('unsupported') } })
  await toggle()
  assert.equal(messages.length, 1)
  assert.deepEqual(renders.at(-1), { wide: false, busy: false })
})

test('a missing Toy response unlocks retry and disposal cancels the next timeout', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { renders, messages, toggle, controller, update } = await container(t)
  await toggle()
  t.mock.timers.tick(5000)
  assert.equal(messages.length, 1)
  assert.deepEqual(renders.at(-1), { wide: false, busy: false })
  await toggle()
  controller.abort()
  const count = renders.length
  update(landscape)
  t.mock.timers.tick(5000)
  assert.equal(messages.length, 1)
  assert.equal(renders.length, count)
})
