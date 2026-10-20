import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { database } from '../database'
import { countWrites } from '../dev/counters'
import type { Session } from '../session'
import { generateInviteCode, normalizeInviteCode } from './inviteCode'
import { LIMITS } from './types'

/** Who is signing up. Comes from the signed-in, verified Auth user. */
export interface NewMember {
  uid: string
  email: string
  displayName: string
}

export type ReadySession = Extract<Session, { status: 'ready' }>

/** Thrown by `joinFamily` when no family has this code. */
export class InvalidInviteError extends Error {
  constructor() {
    super('That invite code is not valid')
    this.name = 'InvalidInviteError'
  }
}

const memberDoc = (db: Firestore, familyId: string, uid: string) =>
  doc(db, `families/${familyId}/members/${uid}`)

/**
 * Makes a new family with this person as its admin, plus its first invite code. One batch, so the
 * rules can check the family, the member, the `users` doc and the code belong together.
 * Awaited on purpose: onboarding needs a connection and must know it worked. Returns the family id.
 */
export async function createFamily(who: NewMember, familyName: string): Promise<string> {
  const db = database()
  const familyRef = doc(collection(db, 'families'))
  const inviteCode = generateInviteCode()
  const batch = writeBatch(db)
  countWrites(4)
  batch.set(familyRef, {
    name: familyName.trim().slice(0, LIMITS.familyName),
    createdBy: who.uid,
    inviteCode,
    createdAt: serverTimestamp(),
  })
  batch.set(memberDoc(db, familyRef.id, who.uid), {
    email: who.email,
    displayName: who.displayName,
    role: 'admin',
    createdAt: serverTimestamp(),
  })
  batch.set(doc(db, `users/${who.uid}`), { familyId: familyRef.id, createdAt: serverTimestamp() })
  batch.set(doc(db, `invites/${inviteCode}`), { familyId: familyRef.id })
  await batch.commit()
  return familyRef.id
}

/**
 * Joins the family that owns this invite code. Throws `InvalidInviteError` when the code is unknown
 * (`invites/{code}` can be read one at a time but never listed). Returns the family id.
 */
export async function joinFamily(who: NewMember, typedCode: string): Promise<string> {
  const db = database()
  const code = normalizeInviteCode(typedCode)
  if (!code) throw new InvalidInviteError()
  let familyId: unknown
  try {
    familyId = (await getDoc(doc(db, `invites/${code}`))).data()?.familyId
  } catch (e) {
    if ((e as { code?: string })?.code === 'permission-denied') throw new InvalidInviteError()
    throw e
  }
  if (typeof familyId !== 'string' || !familyId) throw new InvalidInviteError()
  const batch = writeBatch(db)
  countWrites(2)
  batch.set(memberDoc(db, familyId, who.uid), {
    email: who.email,
    displayName: who.displayName,
    role: 'member',
    inviteCode: code,
    createdAt: serverTimestamp(),
  })
  batch.set(doc(db, `users/${who.uid}`), { familyId, createdAt: serverTimestamp() })
  try {
    await batch.commit()
  } catch (e) {
    // The code was regenerated between the read and the write: the rules refuse the old one.
    if ((e as { code?: string })?.code === 'permission-denied') throw new InvalidInviteError()
    throw e
  }
  return familyId
}

/** Admin: replaces the family's invite code. Returns the new code. */
export async function regenerateInvite(session: ReadySession): Promise<string> {
  const db = database()
  const familyRef = doc(db, `families/${session.familyId}`)
  const old = (await getDoc(familyRef)).data()?.inviteCode
  const next = generateInviteCode()
  const batch = writeBatch(db)
  countWrites(3)
  if (typeof old === 'string' && old) batch.delete(doc(db, `invites/${old}`))
  batch.set(doc(db, `invites/${next}`), { familyId: session.familyId })
  batch.update(familyRef, { inviteCode: next })
  await batch.commit()
  return next
}

/** Admin: removes a member, who may then create or join a family again. */
export async function removeMember(session: ReadySession, uid: string): Promise<void> {
  if (uid === session.uid) throw new Error('You cannot remove yourself. Leave the family instead.')
  const db = database()
  const batch = writeBatch(db)
  countWrites(2)
  batch.delete(memberDoc(db, session.familyId, uid))
  batch.delete(doc(db, `users/${uid}`))
  await batch.commit()
}

/** Members leave their family. The admin cannot: a family always keeps one. */
export async function leaveFamily(session: ReadySession): Promise<void> {
  if (session.role === 'admin') {
    throw new Error('The admin cannot leave the family. Remove the other members first.')
  }
  const db = database()
  const batch = writeBatch(db)
  countWrites(2)
  batch.delete(memberDoc(db, session.familyId, session.uid))
  batch.delete(doc(db, `users/${session.uid}`))
  await batch.commit()
}
