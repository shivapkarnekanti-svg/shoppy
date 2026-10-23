import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  Timestamp,
  writeBatch,
  type Firestore,
  type WriteBatch,
} from 'firebase/firestore'
import { countReads, countWrites } from '../dev/counters'
import type { Actor } from '../data/actions'
import { entryConverter, itemConverter, setConverter, storeConverter } from '../data/converters'
import { buildBackup, type Backup } from './backup'

const BATCH_SIZE = 400
const col = (a: Actor, name: string) => collection(a.db, `families/${a.familyId}/${name}`)
const time = (iso: string | null) => (iso ? Timestamp.fromDate(new Date(iso)) : null)

/** Reads every store, item and entry once, including old and deleted entries. */
export async function exportAll(a: Actor, now: Date): Promise<Backup> {
  const [stores, items, entries, sets] = await Promise.all([
    getDocs(col(a, 'stores').withConverter(storeConverter)),
    getDocs(col(a, 'items').withConverter(itemConverter)),
    getDocs(col(a, 'entries').withConverter(entryConverter)),
    getDocs(col(a, 'sets').withConverter(setConverter)),
  ])
  countReads(stores.size + items.size + entries.size + sets.size)
  const withId = <T extends object>(s: { docs: { id: string; data(): T }[] }) =>
    s.docs.map((d) => ({ ...d.data(), id: d.id }))
  return buildBackup(a.familyId, withId(stores), withId(items), withId(entries), now, withId(sets))
}

/** Runs the writes in batches. Each batch is awaited: an import needs a connection and must be sure. */
async function commitAll(db: Firestore, writes: ((batch: WriteBatch) => void)[]): Promise<void> {
  for (let i = 0; i < writes.length; i += BATCH_SIZE) {
    const batch = writeBatch(db)
    for (const write of writes.slice(i, i + BATCH_SIZE)) write(batch)
    countWrites(Math.min(BATCH_SIZE, writes.length - i))
    await batch.commit()
  }
}

/**
 * Puts the backup back. Documents that exist are updated, the ones that are gone are created with
 * the same id (so entries keep pointing at their items and stores). Nothing is deleted: what was
 * added since the backup stays. The rules decide who may write, and they stamp `addedBy` and
 * `createdAt` again with the person importing, so those two fields are not restored.
 * New entries must start open, so deleted or checked ones get a second pass.
 */
export async function importBackup(a: Actor, backup: Backup): Promise<void> {
  const db = a.db
  const [stores, items, entries, sets] = await Promise.all([
    getDocs(col(a, 'stores')),
    getDocs(col(a, 'items')),
    getDocs(col(a, 'entries')),
    getDocs(col(a, 'sets')),
  ])
  countReads(stores.size + items.size + entries.size + sets.size)
  const have = (s: { docs: { id: string }[] }) => new Set(s.docs.map((d) => d.id))
  const hasStore = have(stores)
  const hasItem = have(items)
  const hasEntry = have(entries)
  const hasSet = have(sets)

  const update = { updatedAt: serverTimestamp(), updatedBy: a.uid }
  const create = { ...update, addedBy: a.uid, createdAt: serverTimestamp() }
  const first: ((batch: WriteBatch) => void)[] = []
  const second: ((batch: WriteBatch) => void)[] = []

  for (const { id, ...s } of backup.stores) {
    const ref = doc(col(a, 'stores'), id)
    first.push((b) =>
      hasStore.has(id) ? b.update(ref, { ...s, ...update }) : b.set(ref, { ...s, ...create }),
    )
  }
  for (const { id, lastChosenAt, lastBoughtAt, repeatDays, ...i } of backup.items) {
    const ref = doc(col(a, 'items'), id)
    const fields = {
      ...i,
      lastChosenAt: time(lastChosenAt),
      repeatDays: repeatDays ?? null,
      lastBoughtAt: time(lastBoughtAt ?? null),
    }
    first.push((b) =>
      hasItem.has(id)
        ? b.update(ref, { ...fields, ...update })
        : b.set(ref, { ...fields, ...create }),
    )
  }
  for (const { id, ...s } of backup.sets) {
    const ref = doc(col(a, 'sets'), id)
    first.push((b) =>
      hasSet.has(id) ? b.update(ref, { ...s, ...update }) : b.set(ref, { ...s, ...create }),
    )
  }
  for (const e of backup.entries) {
    const ref = doc(col(a, 'entries'), e.id)
    const content = {
      itemId: e.itemId,
      displayText: e.displayText,
      storeId: e.storeId,
      quantity: e.quantity,
      note: e.note,
      addedByName: e.addedByName,
    }
    const state = {
      checked: e.checked,
      checkedBy: e.checkedBy,
      checkedAt: time(e.checkedAt),
      deletedAt: time(e.deletedAt),
    }
    if (hasEntry.has(e.id)) {
      first.push((b) => b.update(ref, { ...content, ...state, ...update }))
    } else {
      const open = { checked: false, checkedBy: null, checkedAt: null, deletedAt: null }
      first.push((b) => b.set(ref, { ...content, ...open, ...create }))
      if (e.checked || e.deletedAt) second.push((b) => b.update(ref, { ...state, ...update }))
    }
  }
  await commitAll(db, first)
  await commitAll(db, second)
}
