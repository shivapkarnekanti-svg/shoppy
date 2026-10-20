import type { Timestamp } from 'firebase/firestore'
import { canon } from '../routing'
import type { WithId } from './group'
import type { Entry, Item } from './types'

export const DAY_MS = 86_400_000
const WINDOW_MS = 30 * DAY_MS

/** Same key an entry and its item share: the item id, or the normalized text for old entries. */
const keyOf = (e: Entry) => e.itemId ?? `n:${canon(e.displayText)}`

export interface Suggestion {
  item: WithId<Item>
  /** When it was last checked off, within the 30 days the list keeps. */
  boughtAt: Timestamp | null
}

/**
 * Items whose name (or alias) starts with the typed text or has a word that does, best first:
 * name starts with it, then the most chosen. Reads only what is already loaded.
 */
export function suggestItems(
  query: string,
  items: WithId<Item>[],
  entries: WithId<Entry>[],
  limit = 3,
): Suggestion[] {
  const q = canon(query)
  if (!q) return []
  const rank = (i: WithId<Item>): number | null => {
    let best: number | null = null
    for (const text of [i.canonicalName, ...i.aliases]) {
      const c = canon(text)
      if (c.startsWith(q)) return 0
      if (c.split(' ').some((w) => w.startsWith(q))) best = 1
    }
    return best
  }
  const total = (i: Item) => Object.values(i.timesChosen).reduce((a, b) => a + b, 0)
  const lastBought = new Map<string, Timestamp>()
  for (const e of entries) {
    if (!e.checked || !e.checkedAt) continue
    const key = keyOf(e)
    const seen = lastBought.get(key)
    if (!seen || seen.toMillis() < e.checkedAt.toMillis()) lastBought.set(key, e.checkedAt)
  }
  return items
    .flatMap((item) => {
      const r = rank(item)
      return r === null ? [] : [{ item, r }]
    })
    .sort(
      (a, b) =>
        a.r - b.r ||
        total(b.item) - total(a.item) ||
        a.item.canonicalName.localeCompare(b.item.canonicalName),
    )
    .slice(0, limit)
    .map(({ item }) => ({
      item,
      boughtAt: lastBought.get(item.id) ?? lastBought.get(`n:${canon(item.canonicalName)}`) ?? null,
    }))
}

export interface Due {
  text: string
  itemId: string | null
  storeId: string | null
}

/**
 * Things checked off in the last 30 days that are not on the list now, most often bought first
 * (ties: the most recent). The text and store come from the latest time it was bought.
 */
export function dueAgain(entries: WithId<Entry>[], now: number = Date.now(), limit = 3): Due[] {
  const open = new Set(entries.filter((e) => !e.checked).map(keyOf))
  const seen = new Map<string, { count: number; last: number; e: WithId<Entry> }>()
  for (const e of entries) {
    if (!e.checked || !e.checkedAt) continue
    const at = e.checkedAt.toMillis()
    if (now - at > WINDOW_MS) continue
    const key = keyOf(e)
    if (open.has(key)) continue
    const cur = seen.get(key)
    if (!cur) seen.set(key, { count: 1, last: at, e })
    else if (at > cur.last) seen.set(key, { count: cur.count + 1, last: at, e })
    else cur.count += 1
  }
  return [...seen.values()]
    .sort((a, b) => b.count - a.count || b.last - a.last)
    .slice(0, limit)
    .map(({ e }) => ({ text: e.displayText, itemId: e.itemId, storeId: e.storeId }))
}
