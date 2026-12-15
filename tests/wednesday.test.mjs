import test from 'node:test'
import assert from 'node:assert/strict'
import { createFlight, enterFlight, advanceFlight, toggleGuide } from '../src/world/flight.ts'
import { createGlider } from '../src/world/glider.ts'
import { createJournal } from '../src/world/journal.ts'
import { writeLetter, returnLetter, parseLetter } from '../src/world/letters.ts'
import { previousPage, withReply, postscript, readEssay } from '../src/world/wednesday.ts'

const copy = (letter) => parseLetter(JSON.stringify(letter))
const line = '今天我也去海边了。'

test('no page for opening or closing a letter without writing', () => {
  const original = writeLetter(createFlight())
  assert.equal(previousPage(original), undefined)
  assert.equal(withReply(original, '  \n', true), original)
  const pending = withReply(original, line, false)
  assert.equal(original.reply, '')
  assert.equal(previousPage(withReply(pending, '', false)), undefined)
})

test('one pending reply goes into the next letter, but the exercise book survives later flights', () => {
  const f = createFlight()
  enterFlight(f)
  toggleGuide(f)
  advanceFlight(f, 50)
  assert.equal(f.homecoming, 1)
  const first = withReply(returnLetter(f), line, false)
  const second = returnLetter(f, copy(first))
  assert.equal(second.reply, '')
  assert.equal(second.paragraphs[1], '「' + line + '」')
  const third = returnLetter(f, copy(second))
  assert.ok(!third.paragraphs.join('').includes(line))
  assert.ok(!third.paragraphs.join('').includes('等你告诉我'))
  assert.equal(previousPage(copy(third)).line, line)
  const replaced = withReply(copy(third), '  下次见。 ', true)
  assert.equal(previousPage(copy(replaced)).line, '下次见。')
  assert.equal(previousPage(copy(third)).line, line)
})

test('a saved letter remembers what happened even if opened after a reload elsewhere', () => {
  const f = createFlight()
  f.sawPier = true
  f.companion.seen = true
  const pair = writeLetter(f)
  f.companion.sawWave = true
  const wave = writeLetter(f)
  enterFlight(f)
  for (const [letter, scene] of [
    [wave, 'wave'],
    [pair, 'pair'],
  ]) {
    const record = withReply(copy(letter), line, false)
    assert.equal(record.essay.scene, scene)
    assert.equal(returnLetter(f, record).essay.scene, scene)
  }
  assert.match(postscript(withReply(copy(wave), line, true).essay), /格子/)
  assert.equal(withReply(writeLetter(f), line, false).essay.scene, 'sea')
  assert.equal(withReply(writeLetter(f), line, true).essay.scene, 'window')
  f.sawPier = true
  assert.equal(withReply(writeLetter(f), line, false).essay.scene, 'bell')
  f.sawLeap = true
  assert.equal(withReply(writeLetter(f), line, false).essay.scene, 'whale')
})

test('old pending and quoted v2 replies remain accessible without resending quoted text', () => {
  const f = createFlight()
  f.companion.sawWave = true
  const pending = { paragraphs: writeLetter(f).paragraphs, reply: line }
  assert.deepEqual(previousPage(copy(pending)), { line, scene: 'wave' })
  const old = { paragraphs: writeLetter(f, line).paragraphs, reply: '' }
  assert.equal(previousPage(copy(old)).line, line)
  const next = returnLetter(f, copy(old))
  assert.equal(next.reply, '')
  assert.equal(next.essay.line, line)
  assert.ok(!next.paragraphs.join('').includes(line))
})

test('only plain bounded data reaches the page, invalid scenes leave the letter usable', () => {
  const letter = writeLetter(createFlight())
  for (const entry of [
    null,
    {},
    'torn',
    { scene: '__proto__', line: 'a' },
    { scene: 'sea', line: [] },
    { scene: 'bell', line: ' ' },
  ]) {
    assert.equal(readEssay(entry), undefined)
    assert.deepEqual(copy({ ...letter, essay: entry }), letter)
  }
  const text = '<b>不是标签</b>\n' + '一'.repeat(70)
  assert.equal(copy(withReply(letter, text, false)).essay.line, text.slice(0, 60))
})

test('only turning the page makes a journal entry, without affecting the keeper or the first photo', () => {
  const data = new Map()
  const storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) }
  const j = createJournal(storage)
  const f = createFlight()
  enterFlight(f)
  advanceFlight(f, 15)
  j.collect(f, () => undefined)
  assert.equal(j.records.has('wednesday'), false)
  const photo = 'data:image/jpeg;base64,Zmlyc3Q='
  assert.ok(j.answer(() => photo, 'wednesday'))
  assert.equal(j.records.has('keeper'), false)
  j.save({ ...j.records.get('wednesday'), note: '一格是海' })
  const later = createJournal(storage)
  assert.equal(
    later.answer(() => assert.fail('recapture'), 'wednesday'),
    false,
  )
  assert.equal(later.records.get('wednesday').photo, photo)
  assert.equal(later.records.get('wednesday').note, '一格是海')
  assert.ok(later.answer(() => undefined))
})

test('the timetable marks travel with the left fold and are absent before reading', () => {
  const g = createGlider(),
    f = createFlight()
  assert.equal(g.squares.visible, false)
  assert.equal(g.squares.parent, g.plane)
  g.squares.visible = true
  enterFlight(f)
  advanceFlight(f, 14)
  g.update(f, 14)
  const vertices = g.squares.geometry.getAttribute('position')
  assert.equal(vertices.count, 12)
  for (let i = 0; i < vertices.count; i++) {
    assert.ok(vertices.getX(i) < -0.55 && vertices.getX(i) > -1.64)
    assert.ok(vertices.getZ(i) > 0.38 && vertices.getZ(i) < 1.29)
  }
  assert.equal(g.squares.visible, true)
})
