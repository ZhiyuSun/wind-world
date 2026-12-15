import type { Flight } from './flight.ts'

// One page per first encounter. Route order is deliberately irrelevant.
export const pages = {
  departure: [
    '海风邮局',
    '启程',
    '纸翼上那道红圈，跟着我一起离开了码头。',
    'M8 18 32 10 21 31 18 22Z M18 22 32 10 M8 26l6-3 M12 30l3-3',
  ],
  pier: [
    '栈桥的铜钟',
    '足迹',
    '风从彩旗的一头跑到另一头。飞出好远，耳朵里还留着那一声。',
    'M8 13q12 5 24 0M11 14l2 5 3-4m9 0 3 4 1-5M14 27c4-4 0-8 6-9 6 1 2 5 6 9Z M18 29q2 3 4 0M20 18v-3',
  ],
  keeper: [
    '那扇一直亮着的窗',
    '奇遇',
    '我在玻璃上敲了两下。隔了一小会儿，里面也敲了两下。值夜簿上，我的名字叫「红纸飞机」。',
    'M11 30V16a9 9 0 0 1 18 0v14M8 30h24M11 16h18M20 7v9M14 22l12-3-5 8-2-4Z',
  ],
  wednesday: [
    '星期三的下午',
    '来信',
    '我认出了那道红圈。纸翻过来，背面有一句我写过的话。',
    'M10 8h19v24H10Z M14 13h10m-10 5h11m-11 5h6 M18 11q-6 2-2 5t6-2q0-4-5-3 M21 27l13-6-5 11-3-4Z M26 28l8-7',
  ],
  white: [
    '白色纸飞机',
    '奇遇',
    '那张纸上有三道蓝线。我们并排飞了一小段。',
    'M5 16l16-8-6 15-3-5Z M12 18l9-10 M18 26l17-9-6 16-4-5Z M25 28l10-11 M7 24l-3 3m14 3-3 4',
  ],
  tea: [
    '两只搪瓷杯',
    '来信',
    '我把小满的信捎到了船上。哥哥在背面画了两只杯子，一只红边，一只蓝边。',
    'M9 18h9v6a4.5 4.5 0 0 1-9 0Z M9 20q-5 0 0 5 M22 18h9v6a4.5 4.5 0 0 1-9 0Z M31 20q5 0 0 5 M14 15q-3-2 0-5 M26 15q-3-2 0-5 M10 30h20',
  ],
  sail: [
    '白帆浅滩',
    '足迹',
    '风先吹满了那面帆，才轮到我的纸飞机。',
    'M20 8v17H10L20 9 M23 12l7 12h-7Z M7 27h26l-5 4H12Z',
  ],
  mill: [
    '风车岛',
    '足迹',
    '风车的叶片一圈一圈，把影子扫过屋顶。',
    'M15 31l3-12h4l3 12Z M20 18l-9-6 3-3 6 9 6-10 3 3-9 7 10 6-3 3-7-9-9 9-2-4Z',
  ],
  light: [
    '归航灯塔',
    '足迹',
    '从海上回望，塔顶的小窗刚好装得下一片天。',
    'M12 31h16 M14 31l3-14h6l3 14 M16 24h8 M14 17h12 M16 16v-5h8v5 M14 11l6-4 6 4Z M28 14h5M7 14h5',
  ],
  cloud: [
    '穿过云层',
    '奇遇',
    '眼前白了一会儿。再睁眼，云在脚下。',
    'M13 27a5 5 0 0 1-1-10 8 8 0 0 1 16 2 4 4 0 1 1 0 8Z M10 31h14',
  ],
  sky: [
    '云上邮船',
    '足迹',
    '船底没有水，窗外却有一整片翻涌的白浪。',
    'M10 19C4 10 34 6 32 17S13 26 10 19L6 14v9Z M16 24l2 5h7l2-6 M11 18h21',
  ],
  ocean: [
    '鲸息海峡',
    '足迹',
    '海面隆起一道弧线，又安静地沉了下去。',
    'M20 27Q20 13 7 13Q8 22 17 22L18 27 M20 27Q20 13 33 13Q32 22 23 22L22 27 M8 29q3-3 6 0t6 0t6 0t6 0',
  ],
  arch: [
    '回声石门',
    '足迹',
    '两座石壁之间，有一小块更深的蓝。',
    'M7 28l3-13 7-4 13 3 3 14h-6c0-14-14-14-14 0Z M8 31h24 M10 19h4m12-2h4',
  ],
  gulls: [
    '贴海同行',
    '奇遇',
    '我压低机翼，身旁忽然多了两双翅膀。',
    'M6 17q7-5 14 4 7-9 14-4 M15 25q4-3 8 2 4-5 8-2',
  ],
  wind: [
    '穿石而过',
    '奇遇',
    '出了石门，海鸟和我被同一阵风托了起来。',
    'M8 16h14a4 4 0 1 0-4-4 M10 20h18a3 3 0 1 0-3-3 M7 24h13a4 4 0 1 1-4 4',
  ],
  soaring: [
    '不拍翅膀的鸟',
    '奇遇',
    '海鸥把翅膀摊平，我也跟着试了试。再低头，海面已经离我好远了。',
    'M6 15q6-4 14 4 7-8 14-4 M10 22h14c5 0 5-4 2-4 M7 26h14c6 0 5 6 1 5 M12 30h4 M11 10q3-2 6 1 3-4 6-3',
  ],
  sunset: [
    '追上落日',
    '奇遇',
    '海上铺了一条金色的小路。我沿着它多飞了一会儿。',
    'M6 23h28 M11 23a9 9 0 0 1 18 0 M20 8v3 M9 12l2 2m18 0 2-2M12 27h16m-12 4h8',
  ],
  beacon: [
    '灯火归航',
    '奇遇',
    '还没认出屋顶，先认出了那扇亮着的窗。',
    'M14 32l3-16h6l3 16H14 M14 16h12 M16 16v-5h8v5 M14 11l6-4 6 4 M7 12l6 2-6 3m26-5-6 2 6 3 M17 24h7',
  ],
  islet: [
    '风铃屿',
    '足迹',
    '地图上只画了海。飞近了才看清，黄风筝的线拴在一截旧木桩上。',
    'M6 30q4-3 7 0t7 0t7 0t7 0 M10 26l2-6 6-4 6 4v6Z M16 26v-4h3v4 M23 11l5-3 4 5-6 5Z M26 18q3 3 1 6',
  ],
  chime: [
    '借你一阵风',
    '奇遇',
    '和黄风筝擦肩时，下面的风铃响了。我飞出去好远，还听得见最后一声。',
    'M10 22q4-2 4-8a6 6 0 0 1 12 0q0 6 4 8Z M20 22v5l-3 4 5 1 1-5Z M10 13q-3 3 0 6 M30 13q3 3 0 6',
  ],
  leap: [
    '鲸跃时分',
    '奇遇',
    '原来鲸也有离开海面、在空中停一停的时候。',
    'M8 27Q12 8 26 10Q37 12 28 17Q16 20 13 27 M21 19l1 6 5-8 M8 30q3-3 6 0t6 0t6 0t6 0 M25 13h1',
  ],
} as const
export type Page = keyof typeof pages
export type RecordPage = { id: Page; time: number; note: string; photo?: string }
export const pageIds = Object.keys(pages) as Page[]
export function reached(f: Flight, id: Page) {
  if (f.mode === 'ready') return false
  switch (id) {
    case 'departure':
      return f.departed && f.clock >= 2.8
    case 'pier':
      return f.sawPier
    case 'wednesday':
    case 'keeper':
      return false // A deliberate response at the sill, never a proximity award.
    case 'white':
      return f.companion.seen
    case 'tea':
      return f.deliveredMail
    case 'sail':
      return !!(f.shores & 1)
    case 'mill':
      return !!(f.shores & 2)
    case 'light':
      return !!(f.shores & 4)
    case 'ocean':
      return f.whales
    case 'arch':
      return f.reachedArch
    case 'gulls':
      return f.metGulls && f.escort <= 9.6
    case 'sky':
      return f.balloons
    case 'cloud':
      return f.clouds
    case 'wind':
      return f.passed
    case 'soaring':
      return f.soared
    case 'sunset':
      return f.sawSunset
    case 'beacon':
      return f.nightReturn
    case 'islet':
      return f.island
    case 'chime':
      return f.ringing >= 0.84
    case 'leap':
      return f.sawLeap
  }
}

export function parsePage(id: Page, raw: string | null): RecordPage | undefined {
  if (!raw) return
  try {
    const row = JSON.parse(raw)
    if (
      row?.id !== id ||
      typeof row.time !== 'number' ||
      !Number.isFinite(new Date(row.time).valueOf())
    )
      return
    const note = typeof row.note === 'string' ? row.note.slice(0, 80) : ''
    const photo =
      typeof row.photo === 'string' && row.photo.startsWith('data:image/jpeg;base64,')
        ? row.photo
        : undefined
    return { id, time: row.time, note, photo }
  } catch {
    return
  }
}

const key = 'wind-world.journal.v1.'
export function createJournal(storage: Pick<Storage, 'getItem' | 'setItem'>) {
  const records = new Map<Page, RecordPage>()
  const pending = new Set<Page>()
  function read(id: Page) {
    try {
      return parsePage(id, storage.getItem(key + id))
    } catch {
      return
    }
  }
  function reload() {
    for (const id of pageIds) {
      if (pending.has(id)) continue
      const entry = read(id)
      if (entry) records.set(id, entry)
    }
  }
  function save(row: RecordPage) {
    records.set(row.id, row)
    pending.add(row.id)
    try {
      storage.setItem(key + row.id, JSON.stringify(row))
      pending.delete(row.id)
    } catch {
      // Keep text even with too little space left for another photograph.
      try {
        storage.setItem(key + row.id, JSON.stringify({ ...row, photo: undefined }))
      } catch {
        /* The in-memory book remains usable with storage disabled. */
      }
    }
  }
  reload()
  return {
    records,
    reload,
    save,
    pending,
    answer(capture: () => string | undefined, id: 'keeper' | 'wednesday' = 'keeper') {
      const previous = records.get(id) ?? read(id)
      if (previous) {
        records.set(id, previous)
        return false
      }
      save({ id, time: Date.now(), note: '', photo: capture() })
      return true
    },
    collect(f: Flight, capture: () => string | undefined) {
      let added = false
      let photo: string | undefined
      for (const id of pageIds) {
        if (records.has(id) || !reached(f, id)) continue
        const existing = read(id)
        if (existing) {
          records.set(id, existing)
          continue
        }
        if (!added) photo = capture()
        save({ id, time: Date.now(), note: '', photo })
        added = true
      }
      return added
    },
  }
}
