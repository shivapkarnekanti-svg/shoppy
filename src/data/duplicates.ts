import { canon } from '../routing'
import type { WithId } from './group'
import { LIMITS, type Entry } from './types'

export interface DuplicateGroup {
  /** The entry that stays (the oldest). */
  keep: string
  /** The entries to soft-delete. */
  drop: string[]
  /** The combined quantity for the kept entry, e.g. "2 + 1". */
  quantity: string
}

/** "2" and "1" become "2 + 1". An empty quantity counts as 1. */
export function combineQuantities(quantities: string[]): string {
  return quantities.map((q) => q.trim() || '1').join(' + ')
}

const created = (e: Entry) => e.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER

/** The oldest open (unchecked, not deleted) entry named like `name`, in any store. */
export function findOpenSame(entries: WithId<Entry>[], name: string): WithId<Entry> | null {
  const key = canon(name)
  if (!key) return null
  let found: WithId<Entry> | null = null
  for (const e of entries) {
    if (e.checked || e.deletedAt || canon(e.displayText) !== key) continue
    if (
      !found ||
      created(e) < created(found) ||
      (created(e) === created(found) && e.id < found.id)
    ) {
      found = e
    }
  }
  return found
}

/**
 * Finds open entries that two different people added for the same item and store (what happens
 * when both add "milk" while one of them is offline). Pure: the caller decides when to write.
 * The oldest entry is kept and ties break by id, so every device picks the same one.
 * A group whose combined quantity would not fit in the field is left alone.
 */
export function findDuplicates(entries: WithId<Entry>[]): DuplicateGroup[] {
  const groups = new Map<string, WithId<Entry>[]>()
  for (const e of entries) {
    if (e.checked || e.deletedAt) continue
    const key = `${e.storeId ?? ''}\u0000${canon(e.displayText)}`
    groups.set(key, [...(groups.get(key) ?? []), e])
  }
  const found: DuplicateGroup[] = []
  for (const same of groups.values()) {
    if (new Set(same.map((e) => e.addedBy)).size < 2) continue
    const [keep, ...rest] = [...same].sort(
      (a, b) => created(a) - created(b) || a.id.localeCompare(b.id),
    )
    if (!keep) continue
    const quantity = combineQuantities([keep, ...rest].map((e) => e.quantity))
    if (quantity.length > LIMITS.quantity) continue
    found.push({ keep: keep.id, drop: rest.map((e) => e.id), quantity })
  }
  return found
}
