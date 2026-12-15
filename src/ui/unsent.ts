import type { LetterPlace } from '../world/unsent.ts'
import './unsent.css'

const fromBakery = [
  '爸走以后，店里头一回烤出了跟他一样硬的面包。掉在地上，猫吓得跳上了柜台。',
  '上回你说要把店关了，我把你那只蓝边杯子扔了。',
  '扔在面粉袋里。没摔坏。',
  '今晚靠岸，来替我揉一盆面吧。我的手腕又疼了。',
]
const fromBoat = [
  '你写的那句「手腕又疼了」，隔着纸背都摸得出来。',
  '上回让你关店，是想让你歇两天。话才说了一半，你就把卷帘门拉下来了。',
  '面我来揉。明早门口那块「六点开门」，咱俩把六改成八吧。',
  '还有，蓝杯子归我。你那只红的漏水。',
]

const get = (id: string) => document.getElementById(id)!
export function unsentUI() {
  const dialog = get('unsent') as HTMLDialogElement
  const trigger = get('story') as HTMLButtonElement
  let reverse = false
  function update(place: LetterPlace, atBench: boolean, found: boolean, home: boolean) {
    trigger.hidden = place === 'bench' && !atBench && !found && !home
    get('storyLabel').textContent =
      place === 'boat'
        ? '哥哥的回信'
        : place === 'wing'
          ? '右翼上的信'
          : home && !found
            ? '长椅上的信'
            : '读小满的信'
  }
  function read(place: LetterPlace, original = false) {
    reverse = place === 'boat' && !original
    dialog.classList.toggle('reverse', reverse)
    get('address').textContent = reverse ? '小满，' : '哥，'
    get('origin').textContent = reverse ? '归帆码头 · 信纸背面' : '面包店 · 午睡长椅'
    get('lines').replaceChildren(
      ...(reverse ? fromBoat : fromBakery).map((text) => {
        const p = document.createElement('p')
        p.textContent = text
        return p
      }),
    )
    get('signed').textContent = reverse ? '哥　阿川' : '小满'
    get('marginNote').textContent = reverse
      ? '信纸的折痕里，夹着一点面粉。'
      : place === 'bench'
        ? '信封上还有一行小字。「要是往码头去，能替我捎给红顶渔船上的阿川吗？」'
        : place === 'wing'
          ? '信夹在右翼。日落时从海风邮局直飞，或跟着红顶渔船回港。'
          : '信纸背面，多了几行蓝墨水写的字。'
    get('later').textContent = reverse
      ? '翻到正面'
      : place === 'bench'
        ? '放回长椅'
        : place === 'wing'
          ? '先收好'
          : '合上信纸'
    get('accept').textContent = reverse
      ? '回长椅看看'
      : place === 'bench'
        ? '替她捎信'
        : place === 'wing'
          ? '去码头伴船归港'
          : '翻到背面'
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
  }
  return {
    dialog,
    trigger,
    update,
    read,
    get reverse() {
      return reverse
    },
  }
}
