import type { User } from 'firebase/auth'
import { doc, getDoc, getDocFromCache, serverTimestamp, setDoc } from 'firebase/firestore'
import { memberConverter } from './data/converters'
import { database } from './database'
import type { Session } from './session'

// Split from session.ts so the sign-in screens load without Firestore. Both functions expect a
// signed-in user whose email is verified.

const OFFLINE: Session = {
  status: 'error',
  message: 'Could not reach the server. Check your connection and try again.',
}

/** The family of the pre-multi-family deployment. Only used for the temporary legacy claim. */
const LEGACY_FAMILY_ID = 'family'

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
    let familyId = familyIdOf((await getDoc(doc(db, `users/${user.uid}`))).data())
    if (!familyId) {
      familyId = await claimLegacyFamily(user)
      if (!familyId) return onboarding
    }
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

/**
 * Temporary migration: a member of the old single family has no `users` doc yet. If their member
 * doc exists, create the `users` doc the rules now ask for. Returns the family id, or null.
 */
async function claimLegacyFamily(user: User): Promise<string | null> {
  const db = database()
  try {
    const legacy = await getDoc(doc(db, `families/${LEGACY_FAMILY_ID}/members/${user.uid}`))
    if (!legacy.exists()) return null
    await setDoc(doc(db, `users/${user.uid}`), {
      familyId: LEGACY_FAMILY_ID,
      createdAt: serverTimestamp(),
    })
    return LEGACY_FAMILY_ID
  } catch (e) {
    if (isDenied(e)) return null
    throw e
  }
}
