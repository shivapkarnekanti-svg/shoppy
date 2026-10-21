import { stripCommand } from './normalize'

interface NamedStore {
  id: string
  name: string
  sortOrder: number
}

interface Parsed {
  /** The text without the "@store" suffix (matched or not). */
  text: string
  /** The store the suffix picked, or null. */
  storeId: string | null
  /** The "@token" (without the @) that fits no store, or null. */
  unmatched: string | null
}

const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/**
 * True when `token` is the start of the store name or of one of its words ("trader", "joes"),
 * equals the initials of its words ("tj" for Trader Joe's), or starts its initials.
 */
function fits(token: string, name: string): boolean {
  const parts = name.toLowerCase().split(/\s+/).map(letters).filter(Boolean)
  const initials = parts.map((w) => w[0]).join('')
  return [letters(name), ...parts].some((w) => w.startsWith(token)) || initials.startsWith(token)
}

/**
 * Pulls a trailing "@store" off the typed text: "2 atta @indian" gives "2 atta" at the Indian
 * store. The token is a prefix of the store name or of one of its words, or the name's initials
 * ("@tj"); the first store in the family's order wins when several fit. A token that fits no
 * store is removed from the text and returned as `unmatched`. A bare "@" is left alone.
 */
export function parseAdd(typed: string, stores: NamedStore[]): Parsed {
  const m = /(?:^|\s)@([^\s@]*)$/.exec(typed.trimEnd())
  const token = m ? letters(m[1]!) : ''
  if (!m || !token) return { text: typed, storeId: null, unmatched: null }
  const ordered = [...stores].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
  )
  const store = ordered.find((s) => fits(token, s.name))
  const text = typed.trimEnd().slice(0, m.index).trim()
  return store
    ? { text, storeId: store.id, unmatched: null }
    : { text, storeId: null, unmatched: m[1]! }
}

/** Edit distance, capped: the number of single-letter changes between two short words. */
function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j]! + 1,
        cur[j - 1]! + 1,
        prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    }
    prev = cur
  }
  return prev[b.length]!
}

/** The store whose name (or one of its words) is within a typo or two of what was heard. */
function closeStore(token: string, stores: NamedStore[]): NamedStore | undefined {
  if (token.length < 4) return undefined
  const allowed = token.length >= 7 ? 2 : 1
  return stores.find((s) =>
    [
      letters(s.name),
      ...s.name
        .toLowerCase()
        .split(/\s+/)
        .map(letters)
        .filter((w) => w.length >= 4),
    ].some(
      (w) => distance(token, w.slice(0, token.length)) <= allowed || distance(token, w) <= allowed,
    ),
  )
}

/** The @token for the words heard when they name a store (exact, prefix or a typo away), else null. */
function storeToken(words: string, stores: NamedStore[]): string | null {
  const token = letters(words)
  if (token.length < 3) return null
  if (stores.some((s) => fits(token, s.name))) return token
  const near = closeStore(token, stores)
  return near ? letters(near.name) : null
}

const VERB = /^(?:add|get|buy|grab|put|pick up|need|order)\s+/i

/**
 * "Walmart: milk and eggs", "for Walmart get milk", "at Costco, honey": the store comes first and
 * is followed by a colon, a comma or a verb. Returns "milk and eggs @walmart", or null when the
 * start of the sentence does not name a store.
 */
function storeFirst(heard: string, stores: NamedStore[]): string | null {
  const m = /^(?:(?:at|from|for|in|to|on)\s+)?(?:the\s+)?(.+)$/i.exec(heard.trim())
  const words = (m?.[1] ?? '').split(/\s+/)
  for (let k = Math.min(4, words.length - 1); k >= 1; k--) {
    const head = words.slice(0, k).join(' ')
    const tail = words.slice(k).join(' ')
    const sep = /^[:,]\s*/.test(tail) || /[:,]$/.test(head)
    const rest = tail.replace(/^[:,]\s*/, '')
    if (!sep && !VERB.test(rest)) continue
    const token = storeToken(head.replace(/[:,]$/, ''), stores)
    const item = rest.replace(VERB, '').trim()
    if (token && item) return `${item} @${token}`
  }
  return null
}

/**
 * Turns a spoken "honey at Trader Joe's" into "honey @traderjoes" when the words after the last
 * "at", "from", "in", "for", "to" or "on" name a store (at least 3 letters, same matching as
 * "@store"; a trailing "list" is ignored, as in "on the Walmart list"). A store named first
 * ("Walmart: milk", "for Walmart get milk") works too. Anything else is returned unchanged, so
 * "bread at home" stays one item.
 */
export function spokenToAt(heard: string, stores: NamedStore[]): string {
  const m = /^(.*\S)\s+(?:at|from|in|for|to|on)\s+(?:the\s+)?(\S.*)$/i.exec(heard.trim())
  const token = m ? storeToken(m[2]!.replace(/\s+list$/i, ''), stores) : null
  if (m && token) return `${m[1]} @${token}`
  return storeFirst(heard, stores) ?? heard
}

const clean = (heard: string) => stripCommand(heard).replace(/[.!?]+$/, '')

/**
 * The speech recognizer returns a few guesses. Picks the first whose sentence names one of the
 * family's stores; with none, the top guess. The caller still runs it through `spokenToList`.
 */
export function pickHeard(alternatives: string[], stores: NamedStore[]): string {
  const named = alternatives.find((a) => /\s@\S+$/.test(spokenToList(clean(a), stores)))
  return named ?? alternatives[0] ?? ''
}

/**
 * Splits a spoken sentence with several items ("milk, eggs and bread from Costco") into a
 * comma list and gives each piece the store that was named at the end. One item is returned as
 * `spokenToAt` would. The preview sheet lets the user fix a wrong split ("mac and cheese").
 */
export function spokenToList(heard: string, stores: NamedStore[]): string {
  const withStore = spokenToAt(heard, stores)
  const m = /^(.*?)(?:\s+(@\S+))?$/.exec(withStore)
  const pieces = (m?.[1] ?? '')
    .split(/,\s+(?:and\s+)?|\s+and\s+/i)
    .map((p) => p.trim())
    .filter(Boolean)
  if (pieces.length < 2) return withStore
  const store = m?.[2]
  return pieces.map((p) => (store && !/\s@\S+$/.test(p) ? `${p} ${store}` : p)).join(', ')
}
