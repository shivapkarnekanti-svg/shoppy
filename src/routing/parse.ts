interface NamedStore {
  id: string
  name: string
  sortOrder: number
}

interface Parsed {
  /** The text without a matched "@store" suffix. */
  text: string
  /** The store the suffix picked, or null. */
  storeId: string | null
}

const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** True when `token` is the start of the store name or of one of its words ("trader", "joes"). */
function prefixOf(token: string, name: string): boolean {
  const words = name.toLowerCase().split(/\s+/).map(letters)
  return [letters(name), ...words].some((w) => w.startsWith(token))
}

/**
 * Pulls a trailing "@store" off the typed text: "2 atta @indian" gives "2 atta" at the Indian
 * store. The token is a prefix of the store name or of one of its words; the first store in the
 * family's order wins when several fit. A token that fits no store stays in the text.
 */
export function parseAdd(typed: string, stores: NamedStore[]): Parsed {
  const m = /(?:^|\s)@([^\s@]*)$/.exec(typed.trimEnd())
  if (!m) return { text: typed, storeId: null }
  const token = letters(m[1]!)
  if (!token) return { text: typed, storeId: null }
  const ordered = [...stores].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
  )
  const store = ordered.find((s) => prefixOf(token, s.name))
  if (!store) return { text: typed, storeId: null }
  return { text: typed.trimEnd().slice(0, m.index).trim(), storeId: store.id }
}
