import type { Actor } from '../data/actions'
import type { ReadySession } from '../data/familyActions'
import type { Role } from '../data/types'

/** The family actions need only the ids and role; the actor and role are already known here. */
export const readySession = (actor: Actor, role: Role): ReadySession => ({
  status: 'ready',
  uid: actor.uid,
  familyId: actor.familyId,
  email: '',
  displayName: actor.name,
  role,
})
