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

/**
 * Turns a spoken "honey at Trader Joe's" into "honey @traderjoes" when the words after the last
 * "at", "from", "in" or "for" name a store (at least 3 letters, same matching as "@store").
 * Anything else is returned unchanged, so "bread at home" stays one item.
 */
export function spokenToAt(heard: string, stores: NamedStore[]): string {
  const m = /^(.*\S)\s+(?:at|from|in|for)\s+(?:the\s+)?(\S.*)$/i.exec(heard.trim())
  const token = m ? letters(m[2]!) : ''
  if (!m || token.length < 3 || !stores.some((s) => fits(token, s.name))) return heard
  return `${m[1]} @${token}`
}
