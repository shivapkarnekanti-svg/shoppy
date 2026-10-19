import { initializeApp } from 'firebase/app'
import { browserLocalPersistence, connectAuthEmulator, initializeAuth } from 'firebase/auth'
import type { Auth } from 'firebase/auth'
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
import { setUpAppCheck } from './appCheck'

/** One family per deployment. The id is public config, not a secret. */
export const FAMILY_ID: string = import.meta.env.VITE_FAMILY_ID || 'family'

const USE_EMULATORS = import.meta.env.VITE_USE_EMULATORS === 'true'

interface Services {
  auth: Auth
  db: Firestore
}

let cached: Services | undefined

/** Created on first use, so screens that never touch Firebase can render in unit tests. */
export function services(): Services {
  if (cached) return cached
  const env = import.meta.env
  const app = initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY || 'demo-key',
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'demo-shoppy.firebaseapp.com',
    projectId: env.VITE_FIREBASE_PROJECT_ID || 'demo-shoppy',
    appId: env.VITE_FIREBASE_APP_ID || 'demo-app-id',
  })
  // The emulators do not check App Check, and the debug provider would call the real service.
  if (!USE_EMULATORS) setUpAppCheck(app, env.VITE_RECAPTCHA_SITE_KEY)
  // Explicit persistence: a family member stays signed in across browser restarts.
  const auth = initializeAuth(app, { persistence: browserLocalPersistence })
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })
  if (USE_EMULATORS) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
  cached = { auth, db }
  return cached
}
