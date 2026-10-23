import { AI_FORMAT_NO_STORES, AI_FORMAT_WITH_STORES, AI_INTRO, aiRules } from '../settings/aiPrompt'

export const MAX_ASK_CHARS = 200
export const MAX_REPLY_LINES = 50
export const DAILY_LIMIT = 20
export const GAP_MS = 5000
const KEY = 'shoppy.ai.asks'

/** Builds the whole request as plain text from the shared rules, the store names and the user's words. */
export function buildAiRequest(storeNames: string[], text: string): string {
  return [
    AI_INTRO,
    '',
    'Reply with only the list, one item per line, in this format:',
    storeNames.length > 0 ? AI_FORMAT_WITH_STORES : AI_FORMAT_NO_STORES,
    '',
    'Rules:',
    ...aiRules(storeNames),
    '',
    `What I need: ${text.trim().slice(0, MAX_ASK_CHARS)}`,
  ].join('\n')
}

/** Strips code fences, bullets, numbering and blank lines. Keeps at most 50 lines. */
export function cleanReply(raw: string): string {
  return raw
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim())
    .filter((l) => l && !l.startsWith('```'))
    .slice(0, MAX_REPLY_LINES)
    .join('\n')
}

type Store = Pick<Storage, 'getItem' | 'setItem'>
export type AskBlock = 'wait' | 'daily'

/**
 * Per-device limit: 20 asks a day, 5 s apart. Returns why the ask is refused, or null and counts it.
 * Storage that throws means no limit is kept.
 */
export function takeAsk(now = Date.now(), store?: Store): AskBlock | null {
  try {
    const s = store ?? localStorage
    const day = new Date(now).toDateString()
    const saved = JSON.parse(s.getItem(KEY) ?? 'null') as {
      day?: string
      n?: number
      at?: number
    } | null
    const n = saved?.day === day ? (saved.n ?? 0) : 0
    if (n >= DAILY_LIMIT) return 'daily'
    if (typeof saved?.at === 'number' && now - saved.at < GAP_MS && now >= saved.at) return 'wait'
    s.setItem(KEY, JSON.stringify({ day, n: n + 1, at: now }))
  } catch {
    // no storage or bad data: ask anyway
  }
  return null
}
