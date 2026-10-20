import {
  connectFirestoreEmulator,
  disableNetwork,
  enableNetwork,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
import { services, USE_EMULATORS } from './firebase'

let cached: Firestore | undefined

/** Hidden for less than this, the old connection is very likely still alive. */
const STALE_AFTER_MS = 5_000

/**
 * Phones freeze a backgrounded PWA, and the SDK can take a long time to notice its stream died.
 * Reopen the connection as soon as the app is visible again (or the network returns) so the other
 * person's changes arrive within a second instead of whenever the dead stream times out. Listeners
 * resume from their resume tokens, so only documents that changed meanwhile are read.
 */
function reconnectOnResume(db: Firestore) {
  let hiddenAt = 0
  let busy = false
  const reconnect = () => {
    if (busy) return
    busy = true
    disableNetwork(db)
      .then(() => enableNetwork(db))
      .catch((e: unknown) => console.info('Could not reconnect Firestore', e))
      .finally(() => (busy = false))
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now()
    else if (hiddenAt && Date.now() - hiddenAt > STALE_AFTER_MS) reconnect()
  })
  window.addEventListener('online', reconnect)
}

/** Firestore with the offline cache, created on first use (after sign-in). */
export function database(): Firestore {
  if (cached) return cached
  const db = initializeFirestore(services().app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })
  if (USE_EMULATORS) connectFirestoreEmulator(db, '127.0.0.1', 8080)
  reconnectOnResume(db)
  cached = db
  return db
}
