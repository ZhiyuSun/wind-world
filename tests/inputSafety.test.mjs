import test from 'node:test'
import assert from 'node:assert/strict'
import { checkText, textSubmission } from '../src/ui/inputSafety.ts'
import { isToy } from '../src/ui/toy.ts'

const ok = { passed: true, status: 'ok' }
function use(t, checkInputSafety) {
  const old = globalThis.window
  globalThis.window = { toy: { checkInputSafety } }
  t.after(() => { if (old) globalThis.window = old; else delete globalThis.window })
}

test('Toy forwards only submitted text and its scene, never blank text', async t => {
  const calls = []
  use(t, async req => { calls.push(req); return ok })
  for (const scene of ['reply', 'journal']) {
    assert.equal(await checkText('  ', scene), '')
    assert.equal(await checkText('明天见', scene), '')
  }
  assert.deepEqual(calls, ['reply','journal'].map(scene => ({ text: '明天见', scene })))
})

test('Toy detection fails closed for missing SDK, rejected, unavailable, errors and malformed replies', async t => {
  use(t)
  delete window.toy
  assert.match(await checkText('草稿', 'journal'), /重试/)
  for (const value of [null, {}, {status:'rejected', passed:true}, {status:'unavailable'}, {status:'ok',passed:false}]) {
    window.toy = { checkInputSafety: async () => value }
    assert.ok(await checkText('草稿','reply'))
  }
  for (const error of [{code:307044},new Error('offline')]) {
    window.toy = { checkInputSafety: async () => {throw error} }
    assert.match(await checkText('草稿', 'reply'), error.code ? /稍后/ : /重试/)
  }
})

test('stalled bridge times out and does not allow a pending draft', async t => {
  use(t, () => new Promise(() => {}))
  t.mock.timers.enable({apis:['setTimeout']})
  const result = checkText('草稿','reply')
  t.mock.timers.tick(8001)
  assert.match(await result, /重试/)
})

test('only one pending submit and no stale approval after undo, edit, close or teardown', async t => {
  const requests = []
  use(t, () => new Promise(resolve => requests.push(resolve)))
  const dialog = {open:true}, field = new EventTarget(), msg={scrollIntoView(){}}
  const ctrl = new AbortController()
  const form = textSubmission(dialog, field, msg, 'journal', ctrl.signal)
  field.value = '草稿'
  const first = form.approve(field.value)
  assert.equal(await form.approve(field.value),false)
  assert.equal(requests.length,1)
  form.reset()
  const retry = form.approve(field.value)
  requests.shift()(ok)
  assert.equal(await first,false)
  assert.ok(field.readOnly)
  requests.shift()({passed:false,status:'rejected'})
  assert.equal(await retry,false)
  assert.equal(field.value,'草稿')
  assert.equal(field.readOnly,false)
  assert.match(msg.textContent,/改一改/)
  for (const action of [()=>{field.value='别的文字'},()=>{dialog.open=false},()=>ctrl.abort()]) {
    dialog.open=true
    const pending = form.approve(field.value)
    action()
    requests.shift()(ok)
    assert.equal(await pending,false)
  }
})

test('packaged Toy requires moderation on custom paths even before SDK loads, offline file does not', t => {
  use(t)
  delete window.toy
  globalThis.location={protocol:'https:',pathname:'/other/'}
  globalThis.document={documentElement:{dataset:{toyMedia:'./assets/'}}}
  t.after(()=>{delete globalThis.location; delete globalThis.document})
  assert.equal(isToy(),true)
  location.protocol='file:'
  assert.equal(isToy(),false)
})
