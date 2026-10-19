import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
import { services, USE_EMULATORS } from './firebase'

let cached: Firestore | undefined

/** Firestore with the offline cache, created on first use (after sign-in). */
export function database(): Firestore {
  if (cached) return cached
  const db = initializeFirestore(services().app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })
  if (USE_EMULATORS) connectFirestoreEmulator(db, '127.0.0.1', 8080)
  cached = db
  return db
}
