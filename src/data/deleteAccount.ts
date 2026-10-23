import {
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  type User,
} from 'firebase/auth'
import {
  clearIndexedDbPersistence,
  collection,
  doc,
  getDoc,
  getDocs,
  terminate,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { database } from '../database'
import { countWrites } from '../dev/counters'
import type { ReadySession } from './familyActions'

/** Thrown when an admin tries to delete their account while other members remain. */
export class OtherMembersError extends Error {
  constructor() {
    super('Remove the other members first')
    this.name = 'OtherMembersError'
  }
}

/** Firestore allows 500 writes in one batch. */
const BATCH = 500

/** Proves it is really them (a stolen open session cannot erase an account). Nothing changes on failure. */
export async function reauthenticate(user: User, password: string): Promise<void> {
  if (user.providerData.some((p) => p.providerId === 'google.com')) {
    const { reauthenticateWithGoogle } = await import('../auth/google')
    await reauthenticateWithGoogle(user)
    return
  }
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email ?? '', password))
}

async function deleteAll(db: Firestore, path: string): Promise<void> {
  const refs = (await getDocs(collection(db, path))).docs.map((d) => d.ref)
  for (let i = 0; i < refs.length; i += BATCH) {
    const batch = writeBatch(db)
    const chunk = refs.slice(i, i + BATCH)
    countWrites(chunk.length)
    for (const ref of chunk) batch.delete(ref)
    await batch.commit()
  }
}

/** Members: leave the family. Admin (only when alone): erase the whole family. */
async function eraseData(session: ReadySession): Promise<void> {
  const db = database()
  const { familyId, uid } = session
  const own = [doc(db, `families/${familyId}/members/${uid}`), doc(db, `users/${uid}`)]
  const batch = writeBatch(db)
  if (session.role === 'admin') {
    const members = await getDocs(collection(db, `families/${familyId}/members`))
    if (members.size > 1) throw new OtherMembersError()
    const familyRef = doc(db, `families/${familyId}`)
    const code = (await getDoc(familyRef)).data()?.inviteCode
    // Unlocks the deletes below; the rules allow it only for an admin and never undo it.
    await updateDoc(familyRef, { dissolving: true })
    for (const sub of ['entries', 'items', 'stores', 'sets'])
      await deleteAll(db, `families/${familyId}/${sub}`)
    if (typeof code === 'string' && code) batch.delete(doc(db, `invites/${code}`))
    batch.delete(familyRef)
    countWrites(2)
  }
  for (const ref of own) batch.delete(ref)
  countWrites(2)
  await batch.commit()
}

/**
 * Deletes the signed-in person's account. Order matters: re-authenticate first (a wrong password
 * changes nothing), then the data, then the Auth user. If `deleteUser` fails the data is already
 * gone and the person lands on onboarding; they can sign in and retry.
 */
export async function deleteAccount(
  session: ReadySession,
  user: User,
  password: string,
): Promise<void> {
  await reauthenticate(user, password)
  await eraseData(session)
  await deleteUser(user)
  // Best effort: drop the family's data cached on this device.
  try {
    const db = database()
    await terminate(db)
    await clearIndexedDbPersistence(db)
  } catch {
    /* another tab may still hold the cache */
  }
}

/** Hints and per-family bookkeeping kept on this device. A deleted account starts clean; preferences stay. */
const DEVICE_KEYS =
  /^shoppy\.(welcomeSeen|filedHintSeen|swipeHintSeen|lastBackup|seenMembers\.|membersChecked\.)/

/** Forgets the tour and hint flags so a new account on this device sees them again. */
export function forgetDeviceHints(): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (DEVICE_KEYS.test(key)) localStorage.removeItem(key)
    }
  } catch (e) {
    console.info('Could not clear the device hints', e)
  }
}
