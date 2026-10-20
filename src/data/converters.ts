import { Timestamp } from 'firebase/firestore'
import type {
  DocumentData,
  FirestoreDataConverter,
  QueryDocumentSnapshot,
  SnapshotOptions,
} from 'firebase/firestore'
import type { Entry, Item, Member, Store } from './types'

// `serverTimestamps: 'estimate'` makes a pending serverTimestamp() read as a
// local time instead of null, so a new row shows "just now" straight away.
const OPTIONS: SnapshotOptions = { serverTimestamps: 'estimate' }

function converter<T extends object>(): FirestoreDataConverter<T> {
  return {
    toFirestore: (value) => value as DocumentData,
    fromFirestore: (snap: QueryDocumentSnapshot) => snap.data(OPTIONS) as T,
  }
}

export const memberConverter = converter<Member>()
export const storeConverter = converter<Store>()
export const itemConverter = converter<Item>()

/**
 * A pending createdAt reads as an estimate rounded to whole seconds, so rows added together tie, and
 * once the server confirms one its (later) time puts it behind the rows still pending. So an entry
 * this device created keeps the moment it first saw it, to the millisecond, for the rest of the
 * session: rows stay in the order they were added and never jump when a write is confirmed.
 */
const firstSeen = new Map<string, number>()

export const entryConverter: FirestoreDataConverter<Entry> = {
  toFirestore: (value) => value as DocumentData,
  fromFirestore: (snap: QueryDocumentSnapshot) => {
    const entry = snap.data(OPTIONS) as Entry
    let at = firstSeen.get(snap.id)
    if (at === undefined) {
      if (!snap.metadata.hasPendingWrites || snap.get('createdAt', { serverTimestamps: 'none' })) {
        return entry
      }
      at = Date.now()
      firstSeen.set(snap.id, at)
    }
    return { ...entry, createdAt: Timestamp.fromMillis(at) }
  },
}
