import type { Flight } from './flight.ts'
import type { Letter } from './letters.ts'

const scenes = {
  wave: '我把“我”改成“我们”的时候，格子已经写满了。那个“们”字只好站在外面，正好挨着你。',
  pair: '有一小会儿，两架飞机都在望远镜里。我画了两个小箭头。一个画歪了，没舍得擦。',
  window: '老周说，那天夜里，窗外敲了两下。我把这页纸放在窗边，用橡皮压住，留给下次来的你。',
  whale: '画到鲸鱼喷水的时候，蓝铅笔用完了。我去找老周借，他给了我一整盒，里面全是蓝的。',
  bell: '栈桥的钟响了。我往外跑，跑到一半又折回来，把你这句话也揣进了口袋。',
  sea: '下课铃一响，我就往海边跑。跑到一半才想起来，今天不用赶了。你已经来了。',
}
export type Essay = { line: string; scene: keyof typeof scenes }
export const postscript = (page: Essay) => scenes[page.scene]

export function sceneOf(f: Flight): Essay['scene'] {
  return f.companion.sawWave
    ? 'wave'
    : f.companion.seen
      ? 'pair'
      : f.sawLeap
        ? 'whale'
        : f.sawPier
          ? 'bell'
          : 'sea'
}

export function validScene(scene: unknown): scene is Essay['scene'] {
  return typeof scene === 'string' && Object.hasOwn(scenes, scene)
}

function source(letter: Letter): Essay['scene'] {
  if (letter.scene) return letter.scene
  // Only the authored third paragraph can carry evidence from older saves.
  const memory = letter.paragraphs[2]
  if (memory.startsWith('你慢下来的时候，那架白的也慢了')) return 'wave'
  if (memory.startsWith('刚才有一小会儿，我的望远镜里有两架纸飞机')) return 'pair'
  if (memory.startsWith('你飞过栈桥的时候，钟响了一声')) return 'bell'
  if (memory.startsWith('鲸跳起来的时候')) return 'whale'
  return 'sea'
}

export function readEssay(raw: unknown): Essay | undefined {
  if (!raw || typeof raw !== 'object' || !('line' in raw) || !('scene' in raw)) return
  if (typeof raw.line !== 'string' || !raw.line.trim() || !validScene(raw.scene)) return
  return { line: raw.line.trim().slice(0, 60), scene: raw.scene }
}

// A reply already quoted in an older v2 letter is recoverable without re-sending it.
export function previousPage(letter: Letter): Essay | undefined {
  if (letter.essay) return letter.essay
  if (letter.reply.trim()) return readEssay({ line: letter.reply, scene: source(letter) })
  const [first, second] = letter.paragraphs
  if (first.startsWith('上次你捎来的那句话') && second.startsWith('「') && second.endsWith('」'))
    return readEssay({ line: second.slice(1, -1), scene: 'sea' })
}

export function withReply(letter: Letter, text: string, atWindow: boolean): Letter {
  const reply = text.trim().slice(0, 60)
  if (reply === letter.reply) return letter
  const next = { ...letter, reply }
  const scene = source(letter)
  if (reply)
    next.essay = {
      line: reply,
      scene: atWindow && (scene === 'sea' || scene === 'bell') ? 'window' : scene,
    }
  else if (letter.reply) {
    delete next.essay
    const old = previousPage(next)
    if (old) next.essay = old
  }
  return next
}
