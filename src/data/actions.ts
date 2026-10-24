import {
  collection,
  deleteDoc,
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
import { mergeFields, type ItemFields } from '../routing'
import type { DuplicateGroup } from './duplicates'
import type { RepeatDays, StoreColor } from './types'

/** What a starter store needs; `key` ties it to the seed items. */
export interface StarterChain {
  key: string
  name: string
  color: StoreColor
  emoji: string
}

export interface Actor {
  db: Firestore
  uid: string
  name: string
  familyId: string
}

const col = (a: Actor, name: string) => collection(a.db, `families/${a.familyId}/${name}`)
const entryRef = (a: Actor, id: string) => doc(a.db, `families/${a.familyId}/entries/${id}`)

// Writes are never awaited: Firestore queues them offline and the listeners show them at once.
// The rules require `updatedAt` and `updatedBy` on every update.
const stamp = (a: Actor) => ({ updatedAt: serverTimestamp(), updatedBy: a.uid })

export function addEntry(
  a: Actor,
  displayText: string,
  storeId: string | null,
  extra: { itemId?: string | null; quantity?: string; id?: string } = {},
): string {
  const ref = extra.id ? doc(col(a, 'entries'), extra.id) : doc(col(a, 'entries'))
  countWrites(1)
  const write = setDoc(ref, {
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
  // A fixed id (repeating items) can already exist, made by another phone: the rules refuse the
  // second create, and that is the answer we want, so it is not an error.
  if (extra.id) write.catch(() => undefined)
  else void write
  return ref.id
}

/**
 * Adds several entries from a pasted list in ONE batch (max 30 rows, far under the 500 limit).
 * Same fields as `addEntry`; never awaited, so it works offline and the listeners show the rows at
 * once. Returns the new entry ids in row order. Rows are `{ text, quantity, storeId }`.
 */
export function addEntries(
  a: Actor,
  rows: { text: string; quantity: string; storeId: string | null }[],
): string[] {
  if (rows.length === 0) return []
  const batch = writeBatch(a.db)
  const ids = rows.map((r) => {
    const ref = doc(col(a, 'entries'))
    batch.set(ref, {
      itemId: null,
      displayText: r.text,
      storeId: r.storeId,
      quantity: r.quantity,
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
  })
  countWrites(rows.length)
  void batch.commit()
  return ids
}

export function editEntry(
  a: Actor,
  id: string,
  fields: { displayText: string; quantity: string; note: string; storeId: string | null },
): void {
  countWrites(1)
  void updateDoc(entryRef(a, id), { ...fields, ...stamp(a) })
}

/** Sets only the quantity (merging a duplicate add, and its Undo). */
export function setQuantity(a: Actor, id: string, quantity: string): void {
  countWrites(1)
  void updateDoc(entryRef(a, id), { quantity, ...stamp(a) })
}

/**
 * `checkedAt` uses the device clock on purpose. A pending serverTimestamp() does not match the
 * "checked in the last 30 days" listener filter, so a fresh check-off would vanish from the list
 * until the server answered (and for good while offline). Thirty days is far wider than clock skew.
 */
export function setChecked(a: Actor, id: string, checked: boolean): void {
  countWrites(1)
  void updateDoc(entryRef(a, id), {
    checked,
    checkedBy: checked ? a.uid : null,
    checkedAt: checked ? Timestamp.now() : null,
    ...stamp(a),
  })
}

/** Soft delete: the entry stays in the database, so Undo is just clearing `deletedAt`. */
export function setDeleted(a: Actor, id: string, deleted: boolean): void {
  countWrites(1)
  void updateDoc(entryRef(a, id), {
    deletedAt: deleted ? serverTimestamp() : null,
    ...stamp(a),
  })
}

/**
 * "Clear list": soft-deletes every given entry, in batches of at most 500 writes. Nothing is
 * hard-deleted.
 */
export function clearEntries(a: Actor, ids: string[]): void {
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500)
    const batch = writeBatch(a.db)
    for (const id of chunk) {
      batch.update(entryRef(a, id), { deletedAt: serverTimestamp(), ...stamp(a) })
    }
    countWrites(chunk.length)
    void batch.commit()
  }
}

/** What "Finish trip" writes: entries to soft-delete and unbought entries to move to another store. */
export interface TripWrites {
  deleteIds: string[]
  moves: { id: string; to: string }[]
  /** Repeating items bought on this trip: their `lastBoughtAt` is stamped in the same batch. */
  stampItemIds?: string[]
}

/**
 * "Finish trip" as ONE batch, so a trip is applied whole or not at all (also offline): soft-delete
 * `deleteIds` and move `moves` to their new store. An entry is in only one of the two lists, so no
 * document is written twice. A batch holds at most 500 writes, far above one trip.
 */
export function writeTrip(a: Actor, trip: TripWrites): void {
  const batch = writeBatch(a.db)
  for (const id of trip.deleteIds) {
    batch.update(entryRef(a, id), { deletedAt: serverTimestamp(), ...stamp(a) })
  }
  for (const m of trip.moves) {
    batch.update(entryRef(a, m.id), { storeId: m.to, ...stamp(a) })
  }
  const bought = trip.stampItemIds ?? []
  for (const id of bought) {
    batch.update(itemRef(a, id), { lastBoughtAt: serverTimestamp(), ...stamp(a) })
  }
  const n = trip.deleteIds.length + trip.moves.length + bought.length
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
    const snaps = await Promise.all(ids.map((id) => tx.get(entryRef(a, id))))
    const open = snaps.every((s) => {
      const d = s.data()
      return d && !d.deletedAt && !d.checked
    })
    if (!open) return false
    tx.update(entryRef(a, group.keep), { quantity: group.quantity, ...stamp(a) })
    for (const id of group.drop) {
      tx.update(entryRef(a, id), { deletedAt: serverTimestamp(), ...stamp(a) })
    }
    countWrites(ids.length)
    return true
  })
}

/** Writes the chosen chains as stores, plus the seed items that belong to them, in one batch. */
export function seedStarterStores(a: Actor, chains: readonly StarterChain[]): void {
  const batch = writeBatch(a.db)
  const items = seed.items.filter((i) => !i.store || chains.some((c) => c.key === i.store))
  countWrites(chains.length + items.length)
  const ids = new Map<string, string>()
  for (const [sortOrder, s] of chains.entries()) {
    const ref = doc(col(a, 'stores'))
    ids.set(s.key, ref.id)
    batch.set(ref, {
      name: s.name,
      color: s.color,
      emoji: s.emoji,
      sortOrder,
      archived: false,
      addedBy: a.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      updatedBy: a.uid,
    })
  }
  for (const i of items) {
    const storeId = i.store ? (ids.get(i.store) ?? null) : null
    batch.set(doc(col(a, 'items')), {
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
  void updateDoc(entryRef(a, id), { storeId, ...stamp(a) })
}

/** Moves a row to another store at a given place in it, in one write. Never awaited. */
export function moveEntryTo(a: Actor, id: string, storeId: string | null, sortKey: number): void {
  countWrites(1)
  void updateDoc(entryRef(a, id), { storeId, sortKey, ...stamp(a) })
}

/** Puts a row at a new place in its store's list. Never awaited. */
export function setEntryOrder(a: Actor, id: string, sortKey: number): void {
  countWrites(1)
  void updateDoc(entryRef(a, id), { sortKey, ...stamp(a) })
}

const itemRef = (a: Actor, id: string) => doc(a.db, `families/${a.familyId}/items/${id}`)

/**
 * Saves what the family chose: creates the item when `id` is null, otherwise updates it.
 * Returns the item id at once (it is generated on the device), so the entry can point to it.
 */
export function rememberItem(a: Actor, id: string | null, fields: ItemFields): string {
  countWrites(1)
  if (id) {
    void updateDoc(itemRef(a, id), { ...fields, lastChosenAt: serverTimestamp(), ...stamp(a) })
    return id
  }
  const ref = doc(col(a, 'items'))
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

/** Turns "repeat" on (7, 14 or 30 days) or off (null) for an item. Never awaited. */
export function setRepeat(a: Actor, itemId: string, days: RepeatDays | null): void {
  countWrites(1)
  void updateDoc(itemRef(a, itemId), { repeatDays: days, ...stamp(a) })
}

/** Deletes a remembered item. Entries keep their itemId; routing falls back to the name. */
export function forgetItem(a: Actor, itemId: string): void {
  countWrites(1)
  void deleteDoc(itemRef(a, itemId))
}

/** Edits an item from the "Items & stores" screen (no "last chosen" change). */
export function editItem(a: Actor, id: string, fields: Partial<ItemFields>): void {
  countWrites(1)
  void updateDoc(itemRef(a, id), { ...fields, ...stamp(a) })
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
  batch.update(itemRef(a, target.id), { ...mergeFields(target, source), ...stamp(a) })
  for (const id of entryIds) batch.update(entryRef(a, id), { itemId: target.id, ...stamp(a) })
  batch.delete(itemRef(a, source.id))
  void batch.commit()
}

const storeRef = (a: Actor, id: string) => doc(a.db, `families/${a.familyId}/stores/${id}`)

/** Adds a store at the end of the order. Any family member may do this. */
export function addStore(
  a: Actor,
  fields: { name: string; color: StoreColor; emoji: string },
  sortOrder: number,
): string {
  const ref = doc(col(a, 'stores'))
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
  void updateDoc(storeRef(a, id), { ...fields, ...stamp(a) })
}

/** Gives the stores the order 0, 1, 2... in the given sequence. Writes only those that change. */
export function reorderStores(a: Actor, ordered: { id: string; sortOrder: number }[]): void {
  const batch = writeBatch(a.db)
  let n = 0
  ordered.forEach((s, index) => {
    if (s.sortOrder === index) return
    batch.update(storeRef(a, s.id), { sortOrder: index, ...stamp(a) })
    n++
  })
  if (n === 0) return
  countWrites(n)
  void batch.commit()
}

/**
 * Writes explicit `sortOrder` values to the given stores in ONE batch, never awaited. Unlike
 * `reorderStores` it touches only the listed stores (so archived stores are left alone). Pass the
 * `changes` from `movedStoreOrders`, or its `undo` list to put the old values back.
 */
export function setStoreOrders(a: Actor, values: { id: string; sortOrder: number }[]): void {
  if (values.length === 0) return
  const batch = writeBatch(a.db)
  for (const v of values) batch.update(storeRef(a, v.id), { sortOrder: v.sortOrder, ...stamp(a) })
  countWrites(values.length)
  void batch.commit()
}
