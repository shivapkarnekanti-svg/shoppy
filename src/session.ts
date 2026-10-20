import { useCallback, useEffect, useRef, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import type { User } from 'firebase/auth'
import { services, startAppCheck } from './firebase'
import type { Role } from './data/types'

export type Session =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'unverified'; email: string }
  | { status: 'onboarding'; uid: string; email: string; displayName: string }
  | { status: 'error'; message: string }
  | {
      status: 'ready'
      uid: string
      familyId: string
      email: string
      displayName: string
      role: Role
    }

export function useSession(): { session: Session; recheck: () => Promise<void> } {
  const [session, setSession] = useState<Session>({ status: 'loading' })
  const run = useRef(0)

  const apply = useCallback(async (user: User | null) => {
    const mine = ++run.current
    // Signed out or unverified: nothing to read, so Firestore is not even downloaded.
    if (!user) return setSession({ status: 'signedOut' })
    startAppCheck()
    if (!user.emailVerified) {
      return setSession({ status: 'unverified', email: (user.email ?? '').toLowerCase() })
    }
    const { resolve, resolveFromCache } = await import('./sessionResolve')
    const cached = await resolveFromCache(user)
    if (cached && mine === run.current) setSession(cached)
    const next = await resolve(user)
    // Offline with a cached member doc: keep showing the cached list rather than an error screen.
    if (mine === run.current && !(cached && next.status === 'error')) setSession(next)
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
