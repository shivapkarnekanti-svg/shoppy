import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import seed from '../../seed/seed.json'
import { countWrites } from '../dev/counters'
import { FAMILY_ID } from '../firebase'
import { mergeFields, type ItemFields } from '../routing'
import type { DuplicateGroup } from './duplicates'
import type { StoreColor } from './types'

export interface Actor {
  db: Firestore
  uid: string
  name: string
}

const col = (db: Firestore, name: string) => collection(db, `families/${FAMILY_ID}/${name}`)
const entryRef = (db: Firestore, id: string) => doc(db, `families/${FAMILY_ID}/entries/${id}`)

// Writes are never awaited: Firestore queues them offline and the listeners show them at once.
// The rules require `updatedAt` and `updatedBy` on every update.
const stamp = (a: Actor) => ({ updatedAt: serverTimestamp(), updatedBy: a.uid })

export function addEntry(
  a: Actor,
  displayText: string,
  storeId: string | null,
  extra: { itemId?: string | null; quantity?: string } = {},
): string {
  const ref = doc(col(a.db, 'entries'))
  countWrites(1)
  void setDoc(ref, {
    itemId: extra.itemId ?? null,
    displayText,
    storeId,
    quantity: extra.quantity ?? '',
    note: '',
    addedBy: a.uid,
    addedByName: a.name,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: a.uid,
    checked: false,
    checkedBy: null,
    checkedAt: null,
    deletedAt: null,
  })
  return ref.id
}

export function editEntry(
  a: Actor,
  id: string,
  fields: { displayText: string; quantity: string; note: string; storeId: string | null },
): void {
  countWrites(1)
  void updateDoc(entryRef(a.db, id), { ...fields, ...stamp(a) })
}

/**
 * `checkedAt` uses the device clock on purpose. A pending serverTimestamp() does not match the
 * "checked in the last 30 days" listener filter, so a fresh check-off would vanish from the list
 * until the server answered (and for good while offline). Thirty days is far wider than clock skew.
 */
export function setChecked(a: Actor, id: string, checked: boolean): void {
  countWrites(1)
  void updateDoc(entryRef(a.db, id), {
    checked,
    checkedBy: checked ? a.uid : null,
    checkedAt: checked ? Timestamp.now() : null,
    ...stamp(a),
  })
}

/** Soft delete: the entry stays in the database, so Undo is just clearing `deletedAt`. */
export function setDeleted(a: Actor, id: string, deleted: boolean): void {
  countWrites(1)
  void updateDoc(entryRef(a.db, id), {
    deletedAt: deleted ? serverTimestamp() : null,
    ...stamp(a),
  })
}

/**
 * "Clear list" and its Undo: soft-deletes every given entry (or clears `deletedAt` on Undo), in
 * batches of at most 500 writes. Nothing is hard-deleted, so Undo restores the list as it was.
 */
export function clearEntries(a: Actor, ids: string[], undo: boolean): void {
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500)
    const batch = writeBatch(a.db)
    for (const id of chunk) {
      batch.update(entryRef(a.db, id), { deletedAt: undo ? null : serverTimestamp(), ...stamp(a) })
    }
    countWrites(chunk.length)
    void batch.commit()
  }
}

/** What "Finish trip" writes: entries to soft-delete and unbought entries to move to another store. */
export interface TripWrites {
  deleteIds: string[]
  moves: { id: string; from: string | null; to: string }[]
}

/**
 * "Finish trip" and its Undo as ONE batch, so a trip is applied whole or not at all (also offline).
 * Forward: soft-delete `deleteIds` and move `moves` to their new store. Undo: clear `deletedAt`
 * and put each moved entry back in the store it came from. An entry is in only one of the two
 * lists, so no document is written twice. A batch holds at most 500 writes, far above one trip.
 */
export function writeTrip(a: Actor, trip: TripWrites, undo: boolean): void {
  const batch = writeBatch(a.db)
  for (const id of trip.deleteIds) {
    batch.update(entryRef(a.db, id), { deletedAt: undo ? null : serverTimestamp(), ...stamp(a) })
  }
  for (const m of trip.moves) {
    batch.update(entryRef(a.db, m.id), { storeId: undo ? m.from : m.to, ...stamp(a) })
  }
  const n = trip.deleteIds.length + trip.moves.length
  if (n === 0) return
  countWrites(n)
  void batch.commit()
}

/**
 * Merges entries that two people added for the same item and store: the oldest keeps the combined
 * quantity and the others are soft-deleted. It is a transaction, so it needs a connection and
 * never runs on the add or check path. It re-reads every entry and does nothing if another device
 * (or a check-off) got there first. Returns whether it merged.
 */
export function mergeDuplicates(a: Actor, group: DuplicateGroup): Promise<boolean> {
  const ids = [group.keep, ...group.drop]
  return runTransaction(a.db, async (tx) => {
    const snaps = await Promise.all(ids.map((id) => tx.get(entryRef(a.db, id))))
    const open = snaps.every((s) => {
      const d = s.data()
      return d && !d.deletedAt && !d.checked
    })
    if (!open) return false
    tx.update(entryRef(a.db, group.keep), { quantity: group.quantity, ...stamp(a) })
    for (const id of group.drop) {
      tx.update(entryRef(a.db, id), { deletedAt: serverTimestamp(), ...stamp(a) })
    }
    countWrites(ids.length)
    return true
  })
}

/** Writes the stores and items from seed/seed.json in one batch. Used by "Set up starter stores". */
export function seedStarterStores(a: Actor): void {
  const batch = writeBatch(a.db)
  countWrites(seed.stores.length + seed.items.length)
  const ids = new Map<string, string>()
  for (const s of seed.stores) {
    const ref = doc(col(a.db, 'stores'))
    ids.set(s.key, ref.id)
    batch.set(ref, {
      name: s.name,
      color: s.color as StoreColor,
      emoji: s.emoji,
      sortOrder: s.sortOrder,
      archived: false,
      addedBy: a.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      updatedBy: a.uid,
    })
  }
  for (const i of seed.items) {
    const storeId = i.store ? (ids.get(i.store) ?? null) : null
    batch.set(doc(col(a.db, 'items')), {
      canonicalName: i.canonicalName,
      aliases: i.aliases,
      storeIds: storeId ? [storeId] : [],
      primaryStoreId: storeId,
      timesChosen: {},
      lastChosenAt: null,
      addedBy: a.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      updatedBy: a.uid,
    })
  }
  void batch.commit()
}

/** Moves one entry to another store (or to "any store"). */
export function moveEntry(a: Actor, id: string, storeId: string | null): void {
  countWrites(1)
  void updateDoc(entryRef(a.db, id), { storeId, ...stamp(a) })
}

const itemRef = (db: Firestore, id: string) => doc(db, `families/${FAMILY_ID}/items/${id}`)

/**
 * Saves what the family chose: creates the item when `id` is null, otherwise updates it.
 * Returns the item id at once (it is generated on the device), so the entry can point to it.
 */
export function rememberItem(a: Actor, id: string | null, fields: ItemFields): string {
  countWrites(1)
  if (id) {
    void updateDoc(itemRef(a.db, id), { ...fields, lastChosenAt: serverTimestamp(), ...stamp(a) })
    return id
  }
  const ref = doc(col(a.db, 'items'))
  void setDoc(ref, {
    ...fields,
    lastChosenAt: serverTimestamp(),
    addedBy: a.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: a.uid,
  })
  return ref.id
}

/** Edits an item from the "Items & stores" screen (no "last chosen" change). */
export function editItem(a: Actor, id: string, fields: Partial<ItemFields>): void {
  countWrites(1)
  void updateDoc(itemRef(a.db, id), { ...fields, ...stamp(a) })
}

/** Merges `source` into `target` and points the source's entries at the target. One batch. */
export function mergeItems(
  a: Actor,
  target: { id: string } & ItemFields,
  source: { id: string } & ItemFields,
  entryIds: string[],
): void {
  const batch = writeBatch(a.db)
  countWrites(entryIds.length + 2)
  batch.update(itemRef(a.db, target.id), { ...mergeFields(target, source), ...stamp(a) })
  for (const id of entryIds) batch.update(entryRef(a.db, id), { itemId: target.id, ...stamp(a) })
  batch.delete(itemRef(a.db, source.id))
  void batch.commit()
}

const storeRef = (db: Firestore, id: string) => doc(db, `families/${FAMILY_ID}/stores/${id}`)

/** Adds a store at the end of the order. Any family member may do this. */
export function addStore(
  a: Actor,
  fields: { name: string; color: StoreColor; emoji: string },
  sortOrder: number,
): string {
  const ref = doc(col(a.db, 'stores'))
  countWrites(1)
  void setDoc(ref, {
    ...fields,
    sortOrder,
    archived: false,
    addedBy: a.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: a.uid,
  })
  return ref.id
}

/** Renames, recolors, or archives and restores a store. Stores are never hard-deleted. */
export function updateStore(
  a: Actor,
  id: string,
  fields: { name?: string; color?: StoreColor; emoji?: string; archived?: boolean },
): void {
  countWrites(1)
  void updateDoc(storeRef(a.db, id), { ...fields, ...stamp(a) })
}

/** Gives the stores the order 0, 1, 2... in the given sequence. Writes only those that change. */
export function reorderStores(a: Actor, ordered: { id: string; sortOrder: number }[]): void {
  const batch = writeBatch(a.db)
  let n = 0
  ordered.forEach((s, index) => {
    if (s.sortOrder === index) return
    batch.update(storeRef(a.db, s.id), { sortOrder: index, ...stamp(a) })
    n++
  })
  if (n === 0) return
  countWrites(n)
  void batch.commit()
}
