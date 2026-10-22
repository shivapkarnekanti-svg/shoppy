import { canon } from './normalize'

interface GuessItem {
  canonicalName: string
  storeIds: string[]
  primaryStoreId: string | null
}

const words = (s: string) =>
  canon(s)
    .split(' ')
    .filter((w) => w.length > 2)

/**
 * The store holding the most known items that share a word with `name` ("toor dal" next to
 * "moong dal"). Null on a tie or when nothing overlaps. Only a hint: the caller never files by it.
 */
export function guessStore(
  name: string,
  items: GuessItem[],
  stores: { id: string }[],
): string | null {
  const mine = new Set(words(name))
  if (!mine.size) return null
  const open = new Set(stores.map((s) => s.id))
  const count = new Map<string, number>()
  for (const item of items) {
    const at = item.primaryStoreId ?? item.storeIds[0]
    if (!at || !open.has(at) || !words(item.canonicalName).some((w) => mine.has(w))) continue
    count.set(at, (count.get(at) ?? 0) + 1)
  }
  const ranked = [...count].sort((a, b) => b[1] - a[1])
  return ranked.length && (ranked.length === 1 || ranked[0]![1] > ranked[1]![1])
    ? ranked[0]![0]
    : null
}
