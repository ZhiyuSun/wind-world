import { previousPage, readEssay, sceneOf, validScene, type Essay } from './wednesday.ts'
import type { Flight } from './flight.ts'

export interface Letter {
  paragraphs: string[]
  reply: string
  scene?: Essay['scene']
  essay?: Essay
}

export function writeLetter(f: Flight, reply = ''): Letter {
  const first = reply
    ? '上次你捎来的那句话，我抄到作文背面了。怕铅笔蹭花，还在上面贴了一条透明胶。'
    : '今天的作文题是《长大以后》。我写了句“星期三下午，我去海边放飞机”。老师用红笔圈住星期三，问我，大人这天不用上班吗？'
  const page = reply
    ? '「' + reply + '」'
    : '我没舍得改，就把那页纸折成了飞机。你看左边翅膀，那个红圈还在呢。'
  let memory: string
  if (f.ringing >= 0)
    memory =
      '刚才那一阵铃声，是你碰到风筝了吗？我把贴在玻璃上的耳朵换了个边，想听听长大以后的我，会不会也在那头笑。'
  else if (f.island)
    memory = '黄风筝还在呀。我放学得回家吃饭，就把线拴在木桩上了。第二天刮大风，我还以为它早就飞走了。'
  else if (f.nightReturn)
    memory = '你看见塔下那扇小窗了吗？我本来只想等到天黑。后来每次灯扫过海面，我都想，再等它转一圈吧。'
  else if (f.companion.sawWave)
    memory =
      '你慢下来的时候，那架白的也慢了，还晃了两下翅膀。我把作文里的“我”改成了“我们”。挤不下了，那个“们”字写在格子外面。'
  else if (f.sawSunset)
    memory = '刚才太阳快碰到海了，你还在往前飞。我趴在窗台上，用手指比了比，差一点就能把你们一起捏住。'
  else if (f.sawLeap && f.passed)
    memory = '我画了一条鲸从石门底下飞过去。画完才想起来，穿过石门的是你。算了，把你们画在一起吧。'
  else if (f.sawLeap)
    memory =
      '鲸跳起来的时候，你有没有看见它肚皮的颜色？我画画的时候，把蓝蜡笔都用完了，才想起那块应该留白。'
  else if (f.passed)
    memory = '石门那边有回声吗？下次过去，帮我喊一声我的名字吧。我想听听，长大以后我的声音是什么样的。'
  else if (f.balloons && f.whales)
    memory = f.skyFirst
      ? '先是天上有艘船，后来海里又多了两座会动的小岛。原来是鲸！你从云里往下飞的时候，有没有先看见它们的影子？'
      : '你追着那两头鲸飞了好远，又一头钻进云里。我想，要是鲸也能飞就好了。再一看，天上真的有一条，肚子上还画着信封。'
  else if (f.whales)
    memory = '你飞得太远了。我拿着望远镜，找了半天，找到两座小岛。后来小的跟着大的，翻了一下尾巴。'
  else if (f.balloons)
    memory =
      '你钻进云里，我就看不见你了。后来云开了个小洞，里面居然有艘船。它肚子上画着信封，是来接我们的吗？'
  else if (f.clouds)
    memory = '你钻进云里好久。我用手把太阳挡住，仰着头，仰得脖子都酸了。云上面也有影子吗？'
  else if (f.companion.seen)
    memory = '刚才有一小会儿，我的望远镜里有两架纸飞机。我怕一眨眼就少了一架，忍了好久。现在眼睛还有点酸。'
  else if (f.soared)
    memory =
      '我趴在窗台上，想数数那只海鸥拍几下翅膀才能飞过风车。数了半天，一下也没拍。你偷偷跟它学的吧？'
  else if (f.farthest > 240)
    memory = '你飞过最后一座小岛以后，望远镜里就只剩下蓝色。我把镜筒倒过来，试试看能不能再多装一点海。'
  else if (f.metGulls)
    memory = '有两只海鸥一直贴着你飞。你飞得那么低，我都脱了鞋准备下去捞了。还好，我的袜子刚晾干。'
  else if (f.sawPier)
    memory = '你飞过栈桥的时候，钟响了一声。我从楼上跑下来，鞋穿反了。等我跑到码头，彩旗还在动。'
  else
    memory =
      '你绕过风车的时候，我从灯塔上往下跑。跑到一半，又往上爬了两层。那扇小圆窗刚好能看见你拐回来。'
  const end = reply
    ? '这回作文写完啦。最后一句我写的是“那天下午，我等到了长大以后的我”。'
    : '后来，你有没有把哪一个星期三的下午留给自己？我空了两行，等你告诉我。'
  return { paragraphs: [first, page, memory, end], reply: '', scene: sceneOf(f) }
}

export function returnLetter(f: Flight, last?: Letter): Letter {
  const next = writeLetter(f, last?.reply)
  const page = last && previousPage(last)
  if (page) {
    next.essay = page
    if (!last?.reply) {
      next.paragraphs[0] = '上次贴在纸背面的那句话还在。透明胶有一角翘起来了，我刚用指甲把它刮平。'
      next.paragraphs[1] = '今天老师把作文发回来了。她在星期三下面又画了一道线，这回用的是蓝笔。'
      next.paragraphs[3] = '我又空了两行。你有空的时候，往下写就行。'
    }
  }
  return next
}

export function parseLetter(data: string | null): Letter | undefined {
  if (!data) return
  try {
    const v = JSON.parse(data)
    if (
      Array.isArray(v?.paragraphs) &&
      v.paragraphs.length === 4 &&
      v.paragraphs.every((p: unknown) => typeof p === 'string') &&
      typeof v.reply === 'string'
    ) {
      const letter: Letter = { paragraphs: v.paragraphs, reply: v.reply.slice(0, 60) }
      if (validScene(v.scene)) letter.scene = v.scene
      const page = readEssay(v.essay)
      if (page) letter.essay = page
      return letter
    }
  } catch {
    /* A damaged save should never prevent flight. */
  }
}
