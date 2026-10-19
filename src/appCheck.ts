import type { FirebaseApp } from 'firebase/app'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'

declare global {
  // Read by the App Check SDK: `true` prints a debug token to the console on first use.
  var FIREBASE_APPCHECK_DEBUG_TOKEN: boolean | string | undefined
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/**
 * Wires App Check. Call once, right after `initializeApp` and before any Firestore or Auth use.
 * On localhost the SDK uses the debug provider; elsewhere it uses reCAPTCHA Enterprise.
 * Monitor mode in M6, enforcement in M7: until then a missing site key must not break the app.
 */
export function setUpAppCheck(
  app: FirebaseApp,
  siteKey: string | undefined,
  hostname: string = location.hostname,
): boolean {
  const isLocal = LOCAL_HOSTS.has(hostname)
  if (isLocal) globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN = true
  if (!siteKey) {
    if (!isLocal) console.warn('App Check is off: VITE_RECAPTCHA_SITE_KEY is not set')
    // The SDK swaps in its debug provider when the global is set, so the key is ignored.
    return isLocal ? attach(app, 'unused-on-localhost') : false
  }
  return attach(app, siteKey)
}

function attach(app: FirebaseApp, siteKey: string): boolean {
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(siteKey),
    isTokenAutoRefreshEnabled: true,
  })
  return true
}

/**
 * True when Firebase Auth has a signed-in user saved in this browser (Auth's own storage key
 * prefix). Such a visitor is about to talk to the backend, so App Check must start at once.
 */
export function hasSavedSession(storage: Pick<Storage, 'length' | 'key'> | undefined): boolean {
  try {
    if (!storage) return false
    for (let i = 0; i < storage.length; i++) {
      if (storage.key(i)?.startsWith('firebase:authUser:')) return true
    }
  } catch (e) {
    // Storage can be blocked (private mode); then the first interaction starts App Check instead.
    console.debug('Could not look for a saved session', e)
  }
  return false
}
