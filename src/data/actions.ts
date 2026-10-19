import {
  collection,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import seed from '../../seed/seed.json'
import { FAMILY_ID } from '../firebase'
import { mergeFields, type ItemFields } from '../routing'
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
  void updateDoc(entryRef(a.db, id), { ...fields, ...stamp(a) })
}

export function setChecked(a: Actor, id: string, checked: boolean): void {
  void updateDoc(entryRef(a.db, id), {
    checked,
    checkedBy: checked ? a.uid : null,
    checkedAt: checked ? serverTimestamp() : null,
    ...stamp(a),
  })
}

/** Soft delete: the entry stays in the database, so Undo is just clearing `deletedAt`. */
export function setDeleted(a: Actor, id: string, deleted: boolean): void {
  void updateDoc(entryRef(a.db, id), {
    deletedAt: deleted ? serverTimestamp() : null,
    ...stamp(a),
  })
}

/** Writes the stores and items from seed/seed.json in one batch. Used by "Set up starter stores". */
export function seedStarterStores(a: Actor): void {
  const batch = writeBatch(a.db)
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
  void updateDoc(entryRef(a.db, id), { storeId, ...stamp(a) })
}

const itemRef = (db: Firestore, id: string) => doc(db, `families/${FAMILY_ID}/items/${id}`)

/**
 * Saves what the family chose: creates the item when `id` is null, otherwise updates it.
 * Returns the item id at once (it is generated on the device), so the entry can point to it.
 */
export function rememberItem(a: Actor, id: string | null, fields: ItemFields): string {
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
  batch.update(itemRef(a.db, target.id), { ...mergeFields(target, source), ...stamp(a) })
  for (const id of entryIds) batch.update(entryRef(a.db, id), { itemId: target.id, ...stamp(a) })
  batch.delete(itemRef(a.db, source.id))
  void batch.commit()
}
