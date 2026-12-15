import { postscript, type Essay } from '../world/wednesday.ts'
import './wednesday.css'

export function exerciseBook() {
  const get = (id: string) => document.getElementById(id)!
  const dialog = get('essay') as HTMLDialogElement
  const cells = get('squares')
  const lines = ['　　星期三下午，', '我去海边放飞机。']
  for (const char of lines.join('')) {
    const cell = document.createElement('span')
    cell.textContent = char
    cells.append(cell)
  }
  const extra = document.createElement('i')
  extra.textContent = '们'
  cells.children[8].append(extra)
  let reverse = false
  function show(back: boolean) {
    reverse = back
    dialog.classList.toggle('reverse', back)
    get('frontPage').hidden = back
    get('backPage').hidden = !back
    get('essayTitle').textContent = back ? '星期三的下午' : '长大以后'
    get('turnPage').textContent = back ? '翻回正面' : '翻到背面'
    get('paperFlight').hidden = !back
    get('ending').hidden = !back
    dialog.scrollTop = 0
  }
  return {
    dialog,
    open(page: Essay, back = false) {
      extra.hidden = page.scene !== 'wave'
      get('ownLine').textContent = page.line
      get('childLine').textContent = postscript(page)
      get('drawingPair').style.display = ['pair', 'wave'].includes(page.scene) ? '' : 'none'
      show(back)
      dialog.showModal()
      dialog.scrollTop = 0
    },
    turn() {
      show(!reverse)
      return reverse
    },
  }
}
