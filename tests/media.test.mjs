import test from 'node:test'
import assert from 'node:assert/strict'
import { toyMedia } from '../src/audio/media.ts'

function fixture(t) {
  let timer
  const old = Object.getOwnPropertyDescriptor(globalThis, 'window')
  globalThis.window = {
    clearTimeout() { timer = undefined },
    setTimeout(fn) { timer = fn; return 1 },
  }
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'window', old)
    else delete globalThis.window
  })
  const audio = {
    src: '', paused: true, ended: false, currentTime: 0,
    setAttribute() {}, removeAttribute() {}, remove() {},
    load() { this.currentTime = 0; this.ended = false },
    async play() { this.paused = false },
    pause() { this.paused = true },
  }
  const errors = []
  const player = toyMedia(audio, './assets/', (msg) => errors.push(msg))
  return { player, audio, errors, tick: () => timer?.() }
}

test('the takeoff phrase leads to a looping bed, not a repeating melody', (t) => {
  const { audio, player } = fixture(t)
  player.play('takeoff', 0)
  assert.equal(audio.loop, false)
  audio.ended = true
  audio.onended()
  assert.equal(audio.src, './assets/bay.mp3')
  assert.equal(audio.loop, true)
  player.stop()
  assert.ok(audio.paused)
  player.dispose()
  assert.equal(audio.onended, null)
})

test('a late play rejection cannot interrupt a new film or a mute', async (t) => {
  const { audio, player, errors } = fixture(t)
  audio.play = async () => { throw new Error('interrupted') }
  player.play('prelude', 0)
  player.stop()
  audio.play = async () => { audio.paused = false }
  player.play('ending', 7.3)
  await Promise.resolve()
  assert.equal(audio.currentTime, 7.3)
  assert.equal(audio.src, './assets/ending.mp3')
  assert.deepEqual(errors, [])
})

test('a stalled media clock or failed decoder reports an error and stops', async (t) => {
  const { audio, player, errors, tick } = fixture(t)
  player.play('bay')
  tick()
  assert.deepEqual(errors, ['播放停滞'])
  assert.ok(audio.paused)
  audio.error = { code: 4 }
  audio.play = async () => { throw new Error('codec') }
  player.play('prelude')
  await Promise.resolve()
  assert.equal(errors.at(-1), '媒体错误 4')
})

test('advancing time or intentional mute cancels the stall warning', (t) => {
  const { audio, player, errors, tick } = fixture(t)
  player.play('prelude', 3)
  audio.currentTime = 3.4
  audio.ontimeupdate()
  tick()
  player.play('ending', 4)
  player.stop()
  tick()
  assert.deepEqual(errors, [])
})
