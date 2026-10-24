import type { Entry, Store } from './types'

export type WithId<T> = T & { id: string }

export interface Group {
  key: string
  store: WithId<Store> | null
  entries: WithId<Entry>[]
  /** Entries still to buy. */
  open: number
}

/** Stores in the order the family arranged them. */
export const inStoreOrder = (stores: WithId<Store>[]): WithId<Store>[] =>
  [...stores].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))

/**
 * The one shared list for the store card row AND the list sections: archived stores hidden, then
 * `inStoreOrder`. Both must be built from this so they always read in the same order.
 */
export const orderedActiveStores = (stores: WithId<Store>[]): WithId<Store>[] =>
  inStoreOrder(stores.filter((s) => !s.archived))

/**
 * Groups for a drag: the real groups plus an empty placeholder group for every active store that
 * has no items, in store order, "No store" still last (also as an empty placeholder, so items can
 * be dropped there). Placeholders have `entries: []`.
 */
export function withDropPlaceholders(groups: Group[], stores: WithId<Store>[]): Group[] {
  const byKey = new Map(groups.map((g) => [g.key, g]))
  const slots: Group[] = orderedActiveStores(stores).map(
    (store) => byKey.get(store.id) ?? { key: store.id, store, entries: [], open: 0 },
  )
  // Groups of archived stores (they still show their items) keep their place after the active ones.
  const known = new Set(slots.map((g) => g.key))
  const rest = groups.filter((g) => g.store && !known.has(g.key))
  const none = groups.filter((g) => !g.store)
  if (none.length === 0) none.push({ key: 'none', store: null, entries: [], open: 0 })
  return [...slots, ...rest, ...none]
}

const created = (e: Entry) => e.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER

/** Position of a row in its store: the dragged-to key if there is one, else when it was added. */
export const entryOrder = (e: Entry): number => e.sortKey ?? created(e)

/**
 * The `sortKey` that puts entry `id` at `toIndex` in `ordered` (one store's entries in display
 * order). It lands between its new neighbours, so only the moved entry is written.
 */
export function movedEntryKey(
  ordered: WithId<Entry>[],
  id: string,
  toIndex: number,
): number | null {
  const from = ordered.findIndex((e) => e.id === id)
  if (from < 0) return null
  const rest = ordered.filter((e) => e.id !== id)
  const to = Math.max(0, Math.min(rest.length, toIndex))
  if (to === from) return null
  return keyAt(rest, to)
}

/** The `sortKey` that puts a row at `to` among `rest` (a store's other rows, in display order). */
export function keyAt(rest: WithId<Entry>[], to: number): number | null {
  const before = rest[to - 1]
  const after = rest[to]
  if (before && after) return (entryOrder(before) + entryOrder(after)) / 2
  if (before) return entryOrder(before) + 1
  return after ? entryOrder(after) - 1 : null
}

/**
 * One group per store that has entries, in store order, then "No store" last. Within a group
 * entries stay oldest first, checked or not, so ticking one never moves it.
 */
export function groupEntries(entries: WithId<Entry>[], stores: WithId<Store>[]): Group[] {
  // Active stores in card order, then archived ones (their items stay visible), then "No store".
  const ordered = [
    ...orderedActiveStores(stores),
    ...inStoreOrder(stores.filter((s) => s.archived)),
  ]
  const known = new Set(ordered.map((s) => s.id))
  const slots: { key: string; store: WithId<Store> | null }[] = [
    ...ordered.map((store) => ({ key: store.id, store })),
    { key: 'none', store: null },
  ]
  return slots
    .map(({ key, store }) => {
      const mine = entries
        .filter((e) => (store ? e.storeId === store.id : !e.storeId || !known.has(e.storeId)))
        .sort((a, b) => entryOrder(a) - entryOrder(b))
      return { key, store, entries: mine, open: mine.filter((e) => !e.checked).length }
    })
    .filter((g) => g.entries.length > 0)
}

/** The home filter: only the group with this key, or all of them when `key` is null or not there. */
export function onlyGroup(groups: Group[], key: string | null): Group[] {
  return key && groups.some((g) => g.key === key) ? groups.filter((g) => g.key === key) : groups
}

/** "6 items · 2 stores": items still to buy, the stores they are at, and those with no store. */
export function summarize(groups: Group[]): { items: number; stores: number; unrouted: number } {
  return {
    items: groups.reduce((n, g) => n + g.open, 0),
    stores: groups.filter((g) => g.store && g.open > 0).length,
    unrouted: groups.filter((g) => !g.store).reduce((n, g) => n + g.open, 0),
  }
}

/** The line above the store cards. Never "0 stores": items with no store say they need one. */
export function summaryLine(t: ReturnType<typeof summarize>): string {
  if (t.items === 0) return 'Nothing to buy'
  const items = `${t.items} ${t.items === 1 ? 'item' : 'items'}`
  if (t.stores > 0) return `${items} · ${t.stores} ${t.stores === 1 ? 'store' : 'stores'}`
  return `${items} · ${t.unrouted} need a store`
}
