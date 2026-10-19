import type { User } from 'firebase/auth'
import { doc, getDoc, getDocFromCache, serverTimestamp, setDoc } from 'firebase/firestore'
import { memberConverter } from './data/converters'
import { database } from './database'
import { FAMILY_ID } from './firebase'
import type { Session } from './session'

// Split from session.ts so the sign-in screens load without Firestore. Both functions expect a
// signed-in user whose email is verified.

const OFFLINE: Session = {
  status: 'error',
  message: 'Could not reach the server. Check your connection and try again.',
}

const isDenied = (e: unknown) => (e as { code?: string })?.code === 'permission-denied'

/**
 * The member doc from the local cache, without waiting for the network, so a returning member sees
 * the cached list at once (also offline). Null when it is not cached yet (first sign-in on this
 * device); the full check in `resolve` then decides.
 */
export async function resolveFromCache(user: User): Promise<Session | null> {
  try {
    const path = `families/${FAMILY_ID}/members/${user.uid}`
    const snap = await getDocFromCache(doc(database(), path).withConverter(memberConverter))
    const data = snap.data()
    if (!data) return null
    return {
      status: 'ready',
      uid: user.uid,
      email: (user.email ?? '').toLowerCase(),
      displayName: data.displayName,
      role: data.role,
    }
  } catch (e) {
    // Expected on a first sign-in on this device: nothing cached yet.
    console.debug('Member doc not in the local cache', e)
    return null
  }
}

/**
 * Works out what a signed-in user may see. The rules are the real gate: a user with no member
 * doc can only create one if an admin put their email on the allowlist, and the allowlist is
 * unreadable to them, so we try the `member` role and then `admin` and let the rules decide.
 */
export async function resolve(user: User): Promise<Session> {
  const email = (user.email ?? '').toLowerCase()
  const db = database()
  const path = `families/${FAMILY_ID}/members/${user.uid}`
  try {
    const snap = await getDoc(doc(db, path).withConverter(memberConverter))
    const data = snap.data()
    if (data) {
      return {
        status: 'ready',
        uid: user.uid,
        email,
        displayName: data.displayName,
        role: data.role,
      }
    }
  } catch (e) {
    // Without a member doc, reads are denied too. That just means "not joined yet".
    if (!isDenied(e)) return OFFLINE
  }
  const displayName = (user.displayName?.trim() || email.split('@')[0] || 'Member').slice(0, 40)
  for (const role of ['member', 'admin'] as const) {
    try {
      await setDoc(doc(db, path), { email, displayName, role, createdAt: serverTimestamp() })
      return { status: 'ready', uid: user.uid, email, displayName, role }
    } catch (e) {
      if (!isDenied(e)) return OFFLINE
    }
  }
  return { status: 'notAllowed', email }
}
