import { askAi } from './askAi'
import { buildAiRequest, cleanReply, takeAsk } from './request'

export const AI_TIMEOUT_MS = 8000

export type HelperResult =
  | { kind: 'list'; list: string }
  /** Over the daily or 5 s limit: nothing was asked. */
  | { kind: 'blocked' }
  | { kind: 'failed' }

/** Asks the AI to turn the person's words into a list. Never throws; gives up after about 8 s. */
export async function askForList(storeNames: string[], text: string): Promise<HelperResult> {
  if (takeAsk()) return { kind: 'blocked' }
  let timer: number | undefined
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(new Error('timeout')), AI_TIMEOUT_MS)
    })
    const list = cleanReply(await Promise.race([askAi(buildAiRequest(storeNames, text)), timeout]))
    return list ? { kind: 'list', list } : { kind: 'failed' }
  } catch {
    return { kind: 'failed' }
  } finally {
    window.clearTimeout(timer)
  }
}
