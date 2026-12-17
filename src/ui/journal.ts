import { depth } from '../world/arch.ts'
import { createJournal, pages, type RecordPage, type Page } from '../world/journal.ts'
import type { Flight } from '../world/flight.ts'
import { bookmark, bookmarks } from '../world/welcome.ts'
import type { Letter } from '../world/letters.ts'
import { isToy } from './toy.ts'
import { textSubmission } from './inputSafety.ts'
import './journal.css'

function stamp(id: Page) {
  const path = pages[id][3]
  return `<svg aria-hidden="true" viewBox="0 0 40 40" stroke="currentColor" fill="none" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="20" r="18.8"/><circle cx="20" cy="20" r="16.3" stroke-width=".8" stroke-dasharray=".9 1.6"/><path d="${path}"/></svg>`
}
const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const dateFormat = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function journalUI(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const dialog = byId<HTMLDialogElement>('journal'),
    trigger = byId('book')
  const list = byId('pageList'),
    photo = byId<HTMLImageElement>('memory'),
    seal = byId('seal')
  const note = byId<HTMLTextAreaElement>('note')
  const hosted = isToy()
  const submission = textSubmission(dialog, note, byId('noteResult'), 'journal', signal)
  const undo = byId('undoNote')
  const putAway = byId('putAway')
  function edited() {
    return hosted && selected && note.value !== selected.note
  }
  function updateActions() {
    undo.hidden = !edited()
    putAway.textContent = edited() ? '保存并合上' : '合上手记'
    byId('saved').hidden = !!edited()
  }
  function mayLeave() {
    if (!edited()) return true
    const message = byId('noteResult')
    if (message.hidden) {
      message.textContent = '请先保存手记或放弃修改。'
      message.hidden = false
    }
    putAway.scrollIntoView({ block: 'nearest' })
    return false
  }
  const journal = createJournal({
    getItem: (k) => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v),
  })
  let islandAction = ''
  let doorway: string | undefined
  let selected: RecordPage | undefined
  let entries: RecordPage[] = []
  function capture() {
    try {
      // Copy immediately after WebGL draws. The frame buffer is transient.
      const frame = document.createElement('canvas')
      const scale = Math.min(1, 600 / Math.max(canvas.width, canvas.height))
      frame.width = Math.round(canvas.width * scale)
      frame.height = Math.round(canvas.height * scale)
      const ctx = frame.getContext('2d')
      if (!ctx) return
      ctx.drawImage(canvas, 0, 0, frame.width, frame.height)
      return frame.toDataURL('image/jpeg', 0.82)
    } catch {
      return
    }
  }
  function status() {
    byId('saved').textContent = journal.pending.size
      ? '本机存储受限，部分内容仅本次可见'
      : selected
        ? '已保存在此浏览器'
        : '记录仅保存在此浏览器'
  }
  function select(i: number) {
    selected = entries[i]
    const info = selected ? pages[selected.id] : undefined
    const name = info?.[0] ?? '写在起飞之前'
    byId('pageName').textContent = name
    byId('pageType').textContent = info?.[1] ?? '序页'
    byId('pageDate').textContent = selected ? dateFormat.format(selected.time) : '初晴海湾'
    byId('caption').textContent =
      info?.[2] ??
      '这本手记还没有日期。等你起飞，风会把沿途的风景和偶遇，连同那一刻的照片，一页页夹进来。'
    photo.src = selected?.photo ?? byId<HTMLImageElement>('painting').src
    photo.alt = selected?.photo ? name + '的飞行照片' : '初晴海湾的云'
    seal.innerHTML = stamp(selected?.id ?? 'departure')
    const atSill = selected?.id === 'keeper'
    const atPost = selected?.id === 'wednesday'
    byId('revisit').hidden = !atPost && !atSill && selected?.id !== 'islet' && selected?.id !== 'chime'
    byId('revisit').classList.toggle('toTower', atSill || atPost)
    byId('revisit').textContent = atPost ? '看作文' : atSill ? '回灯塔' : islandAction
    submission.reset()
    byId('notePrivacy').hidden = !hosted || !selected
    note.hidden = !selected
    note.value = selected?.note ?? ''
    updateActions()
    for (const [j, b] of Array.from(list.children).entries())
      b.setAttribute('aria-pressed', String(i === j))
    if (selected) list.children[i]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    status()
  }
  function open(letter?: Letter) {
    islandAction = byId('revisit').textContent ?? ''
    journal.reload()
    const stage = bookmark(letter, journal.records.has('wednesday'))
    byId('bookHint').hidden = !!stage
    byId('bookLetter').hidden = !stage
    byId('bookmark').textContent = stage ? bookmarks[stage] : ''
    entries = Array.from(journal.records.values()).sort((a, b) => b.time - a.time)
    list.replaceChildren(
      ...entries.map(({ id }, i) => {
        const b = document.createElement('button')
        b.innerHTML = stamp(id) + '<span>' + pages[id][0] + '</span>'
        b.onclick = () => { if (mayLeave()) select(i) }
        return b
      }),
    )
    trigger.classList.remove('fresh')
    trigger.setAttribute('aria-label', '风行手记')
    dialog.showModal()
    select(0)
    dialog.scrollTop = 0
  }
  note.addEventListener(
    'input',
    () => {
      if (!selected) return
      if (hosted) return updateActions()
      selected.note = note.value
      journal.save(selected)
      status()
    },
    { signal },
  )
  dialog.addEventListener(
    'keydown',
    (e) => {
      if (e.target === note || e.altKey || e.metaKey || e.ctrlKey) return
      if (e.code === 'KeyJ') {
        e.preventDefault()
        if (mayLeave()) dialog.close()
        return
      }
      if (!selected || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) return
      e.preventDefault()
      if (!mayLeave()) return
      const delta = ['ArrowRight', 'ArrowDown'].includes(e.code) ? 1 : -1
      const i = (entries.indexOf(selected) + entries.length + delta) % entries.length
      select(i)
      ;(list.children[i] as HTMLElement).focus({ preventScroll: true })
    },
    { signal },
  )
  undo.addEventListener('click', () => {
    submission.reset()
    note.value = selected?.note ?? ''
    updateActions()
  }, { signal })
  putAway.addEventListener('click', async () => {
    const page = selected
    if (page && edited()) {
      const text = note.value.trim() ? note.value : ''
      if (!(await submission.approve(text)) || page !== selected) return
      page.note = text
      journal.save(page)
      note.value = text
      updateActions()
      status()
      if (journal.pending.has(page.id)) return
    }
    dialog.close()
  }, { signal })
  byId('closeBook').addEventListener('click', () => { if (mayLeave()) dialog.close() }, { signal })
  dialog.addEventListener('cancel', (event) => {
    if (!mayLeave()) event.preventDefault()
  }, { signal })
  return {
    dialog,
    mayLeave,
    open,
    departed: () => journal.records.has('departure'),
    unfolded: () => journal.records.has('wednesday'),
    atPost: () => selected?.id === 'wednesday',
    atWindow: () => selected?.id === 'keeper',
    answered: () => journal.records.has('keeper'),
    answer(id: 'keeper' | 'wednesday' = 'keeper') {
      if (journal.answer(capture, id)) {
        trigger.classList.add('fresh')
        trigger.setAttribute('aria-label', '风行手记，有新记录')
      }
    },
    foundIsland: () => journal.records.has('islet'),
    record(f: Flight) {
      // Frame the stone silhouette on entry, but only file it after the exit.
      if (f.inside && !doorway && !journal.records.has('wind') && depth(f) * f.passage < 3.3)
        doorway = capture()
      if (
        journal.collect(f, () =>
          f.passed && !journal.records.has('wind') && doorway ? doorway : capture(),
        )
      ) {
        trigger.classList.add('fresh')
        trigger.setAttribute('aria-label', '风行手记，有新记录')
      }
      if (!f.inside) doorway = undefined
    },
  }
}
