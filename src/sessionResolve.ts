import type { User } from 'firebase/auth'
import { doc, getDoc, getDocFromCache } from 'firebase/firestore'
import { memberConverter } from './data/converters'
import { database } from './database'
import type { Session } from './session'

// Split from session.ts so the sign-in screens load without Firestore. Both functions expect a
// signed-in user whose email is verified.

const OFFLINE: Session = {
  status: 'error',
  message: 'Could not reach the server. Check your connection and try again.',
}

const isDenied = (e: unknown) => (e as { code?: string })?.code === 'permission-denied'
const emailOf = (user: User) => (user.email ?? '').toLowerCase()
const nameOf = (user: User) =>
  (user.displayName?.trim() || emailOf(user).split('@')[0] || 'Member').slice(0, 40)

const familyIdOf = (data: { familyId?: unknown } | undefined) =>
  typeof data?.familyId === 'string' && data.familyId ? data.familyId : null

/**
 * `users/{uid}` and then the member doc from the local cache, without waiting for the network, so a
 * returning member sees the cached list at once (also offline). Null when either is not cached
 * yet (first sign-in on this device); the full check in `resolve` then decides.
 */
export async function resolveFromCache(user: User): Promise<Session | null> {
  try {
    const db = database()
    const familyId = familyIdOf((await getDocFromCache(doc(db, `users/${user.uid}`))).data())
    if (!familyId) return null
    const path = `families/${familyId}/members/${user.uid}`
    const member = (await getDocFromCache(doc(db, path).withConverter(memberConverter))).data()
    if (!member) return null
    return {
      status: 'ready',
      uid: user.uid,
      familyId,
      email: emailOf(user),
      displayName: member.displayName,
      role: member.role,
    }
  } catch (e) {
    // Expected on a first sign-in on this device: nothing cached yet.
    console.debug('Session not in the local cache', e)
    return null
  }
}

/**
 * Works out what a signed-in user may see: `users/{uid}` names their family, the member doc proves
 * they are still in it. Neither (never joined, left, or removed) means onboarding. The rules are
 * the real gate; this only decides which screen to show.
 */
export async function resolve(user: User): Promise<Session> {
  const db = database()
  const email = emailOf(user)
  const onboarding: Session = {
    status: 'onboarding',
    uid: user.uid,
    email,
    displayName: nameOf(user),
  }
  try {
    const familyId = familyIdOf((await getDoc(doc(db, `users/${user.uid}`))).data())
    if (!familyId) return onboarding
    const path = `families/${familyId}/members/${user.uid}`
    const member = (await getDoc(doc(db, path).withConverter(memberConverter))).data()
    if (!member) return onboarding
    return {
      status: 'ready',
      uid: user.uid,
      familyId,
      email,
      displayName: member.displayName,
      role: member.role,
    }
  } catch (e) {
    // Without a member doc reads are denied: that means "not in this family (any more)".
    return isDenied(e) ? onboarding : OFFLINE
  }
}
