import { useCallback, useEffect, useState } from 'react'
import { collection, doc, getDoc, getDocs } from 'firebase/firestore'
import type { Actor } from '../data/actions'
import type { Role } from '../data/types'

export interface Person {
  key: string
  name: string
  email: string
  role: Role
  joined: Date | null
}

export interface Family {
  name: string
  inviteCode: string
  members: Person[]
  loaded: boolean
  error: boolean
  reload: () => void
}

/**
 * The family doc and its members, read once when Settings opens (no listener) and again after
 * `reload()`. Any member may read both; the rules enforce that.
 */
export function useMembers(actor: Actor): Family {
  const [state, setState] = useState<Omit<Family, 'reload'>>({
    name: '',
    inviteCode: '',
    members: [],
    loaded: false,
    error: false,
  })
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let live = true
    Promise.all([
      getDocs(collection(actor.db, `families/${actor.familyId}/members`)),
      getDoc(doc(actor.db, `families/${actor.familyId}`)),
    ])
      .then(([m, f]) => {
        if (!live) return
        const code = f.get('inviteCode')
        setState({
          name: String(f.get('name') ?? ''),
          inviteCode: typeof code === 'string' ? code : '',
          members: m.docs.map((d) => ({
            key: d.id,
            name: String(d.get('displayName')),
            email: String(d.get('email')),
            role: d.get('role') as Role,
            joined: (d.get('createdAt') as { toDate?: () => Date } | undefined)?.toDate?.() ?? null,
          })),
          loaded: true,
          error: false,
        })
      })
      .catch(() => live && setState((s) => ({ ...s, loaded: true, error: true })))
    return () => {
      live = false
    }
  }, [actor.db, actor.familyId, version])

  return { ...state, reload }
}
