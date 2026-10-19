import { useCallback, useEffect, useRef, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import type { User } from 'firebase/auth'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { FAMILY_ID, services } from './firebase'
import { memberConverter } from './data/converters'
import type { Role } from './data/types'

export type Session =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'unverified'; email: string }
  | { status: 'notAllowed'; email: string }
  | { status: 'error'; message: string }
  | { status: 'ready'; uid: string; email: string; displayName: string; role: Role }

const OFFLINE: Session = {
  status: 'error',
  message: 'Could not reach the server. Check your connection and try again.',
}

const isDenied = (e: unknown) => (e as { code?: string })?.code === 'permission-denied'

/**
 * Works out what a signed-in user may see. The rules are the real gate: a user with no member
 * doc can only create one if an admin put their email on the allowlist, and the allowlist is
 * unreadable to them, so we try the `member` role and then `admin` and let the rules decide.
 */
async function resolve(user: User | null): Promise<Session> {
  if (!user) return { status: 'signedOut' }
  const email = (user.email ?? '').toLowerCase()
  if (!user.emailVerified) return { status: 'unverified', email }
  const { db } = services()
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

export function useSession(): { session: Session; recheck: () => Promise<void> } {
  const [session, setSession] = useState<Session>({ status: 'loading' })
  const run = useRef(0)

  const apply = useCallback(async (user: User | null) => {
    const mine = ++run.current
    const next = await resolve(user)
    if (mine === run.current) setSession(next)
  }, [])

  useEffect(() => onAuthStateChanged(services().auth, (user) => void apply(user)), [apply])

  /** After the user clicks the link in their email: refresh the user and the token claims. */
  const recheck = useCallback(async () => {
    const user = services().auth.currentUser
    if (user) {
      await user.reload()
      await user.getIdToken(true)
    }
    await apply(services().auth.currentUser)
  }, [apply])

  return { session, recheck }
}
