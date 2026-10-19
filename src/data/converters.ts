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
export const entryConverter = converter<Entry>()
