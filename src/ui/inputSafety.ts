// Only text explicitly submitted by the player goes to Toy. Never send save data.
type Scene = 'journal' | 'reply'
export type SafetySDK = {
  checkInputSafety(req: { text: string; scene: Scene }): Promise<{
    passed: boolean
    status: 'ok' | 'rejected' | 'unavailable'
  }>
}

const unavailable = '暂时无法检测，文字尚未保存。请稍后重试。'

export async function checkText(text: string, scene: Scene): Promise<string> {
  if (!text.trim()) return ''
  if (!window.toy?.checkInputSafety) return unavailable
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const result = await Promise.race([
      window.toy.checkInputSafety({ text, scene }),
      new Promise<undefined>((resolve) => { timer = setTimeout(resolve, 8000) }),
    ])
    if (result?.status === 'ok' && result.passed === true) return ''
    return result?.status === 'rejected' ? '这句话没有通过检测，请改一改再保存。' : unavailable
  } catch (error) {
    const code = (error as { code?: unknown })?.code ?? error
    return String(code) === '307044' ? '检测次数较多，请稍后再试。' : unavailable
  } finally {
    clearTimeout(timer)
  }
}

// A closed dialog can be reopened before the old request resolves.
export function textSubmission(dialog: HTMLDialogElement, field: HTMLTextAreaElement,
  message: HTMLElement, scene: Scene, signal: AbortSignal) {
  let revision = 0
  let busy = false
  function reset() {
    revision++
    busy = false
    field.readOnly = false
    message.textContent = ''
    message.hidden = true
  }
  field.addEventListener('input', reset, { signal })
  return {
    reset,
    async approve(text: string) {
      if (busy || !dialog.open || signal.aborted) return false
      const id = ++revision
      busy = field.readOnly = true
      message.hidden = false
      message.textContent = '正在检测文字…'
      const original = field.value
      const error = await checkText(text, scene)
      if (id !== revision || signal.aborted) return false
      reset()
      if (!dialog.open || original !== field.value) return false
      if (error) {
        message.hidden = false
        message.textContent = error
        message.scrollIntoView({ block: 'nearest' })
        return false
      }
      return true
    },
  }
}
