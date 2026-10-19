import type { Entry, Store } from './types'

export type WithId<T> = T & { id: string }

export interface Group {
  key: string
  store: WithId<Store> | null
  entries: WithId<Entry>[]
  /** Entries still to buy. */
  open: number
}

const created = (e: Entry) => e.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER

/**
 * One group per store that has entries, in store order, then "No store" last. Within a group
 * the unchecked entries come first (oldest first), then the checked ones.
 */
export function groupEntries(entries: WithId<Entry>[], stores: WithId<Store>[]): Group[] {
  const ordered = [...stores].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
  )
  const known = new Set(ordered.map((s) => s.id))
  const slots: { key: string; store: WithId<Store> | null }[] = [
    ...ordered.map((store) => ({ key: store.id, store })),
    { key: 'none', store: null },
  ]
  return slots
    .map(({ key, store }) => {
      const mine = entries
        .filter((e) => (store ? e.storeId === store.id : !e.storeId || !known.has(e.storeId)))
        .sort((a, b) => Number(a.checked) - Number(b.checked) || created(a) - created(b))
      return { key, store, entries: mine, open: mine.filter((e) => !e.checked).length }
    })
    .filter((g) => g.entries.length > 0)
}
