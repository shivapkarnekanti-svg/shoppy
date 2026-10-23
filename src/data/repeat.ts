import type { Timestamp } from 'firebase/firestore'
import { addEntry, type Actor } from './actions'
import type { WithId } from './group'
import type { Entry, Item } from './types'

const DAY = 86_400_000
const ms = (t: Timestamp | null | undefined) => (t ? t.toMillis() : 0)

/**
 * Items that are due again: a repeat is set, no open entry (not deleted, not checked) is on the
 * list, and the later of `lastBoughtAt` and the latest `checkedAt` of its entries plus the repeat
 * interval has passed. An item never bought is not due: there is nothing to count from.
 */
export function dueRepeats(
  items: WithId<Item>[],
  entries: WithId<Entry>[],
  now: number | Date,
): WithId<Item>[] {
  const t = typeof now === 'number' ? now : now.getTime()
  const open = new Set<string>()
  const checked = new Map<string, number>()
  for (const e of entries) {
    if (!e.itemId) continue
    if (!e.deletedAt && !e.checked) open.add(e.itemId)
    checked.set(e.itemId, Math.max(checked.get(e.itemId) ?? 0, ms(e.checkedAt)))
  }
  return items.filter((i) => {
    if (!i.repeatDays || open.has(i.id)) return false
    const last = Math.max(ms(i.lastBoughtAt), checked.get(i.id) ?? 0)
    return last > 0 && last + i.repeatDays * DAY <= t
  })
}

const pad = (n: number) => String(n).padStart(2, '0')

/** The id of a repeat entry, one per item per day, so two phones make the same row. */
export function repeatEntryId(itemId: string, day: Date): string {
  return `rep-${itemId}-${day.getFullYear()}${pad(day.getMonth() + 1)}${pad(day.getDate())}`
}

/**
 * Puts the due items back on the list, each as an ordinary new entry with a fixed id. A second
 * create of that id (another phone, or the same day again) is refused by the rules and ignored.
 * Never awaited. Returns the ids it tried to create.
 */
export function addDueRepeats(a: Actor, due: WithId<Item>[], now: Date = new Date()): string[] {
  return due.map((i) =>
    addEntry(a, i.canonicalName, i.primaryStoreId, {
      itemId: i.id,
      id: repeatEntryId(i.id, now),
    }),
  )
}
