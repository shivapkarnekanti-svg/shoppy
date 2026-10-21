import { useCallback, useEffect, useState } from 'react'
import { collection, getDocs } from 'firebase/firestore'
import type { Actor } from '../data/actions'
import type { Role } from '../data/types'

/** Check at most this often. Each check reads one document per member. */
const EVERY_MS = 6 * 60 * 60 * 1000

export interface Member {
  id: string
  name: string
}

/**
 * Who is new since the admin last looked. The first time, nobody is new: the people already
 * in the family become the baseline.
 */
export function diffMembers(
  seen: string[] | null,
  current: Member[],
  selfId: string,
): { fresh: Member[]; nextSeen: string[] } {
  const nextSeen = current.map((m) => m.id)
  if (seen === null) return { fresh: [], nextSeen }
  const known = new Set(seen)
  return { fresh: current.filter((m) => m.id !== selfId && !known.has(m.id)), nextSeen: [...known] }
}

const seenKey = (familyId: string) => `shoppy.seenMembers.${familyId}`
const checkedKey = (familyId: string) => `shoppy.membersChecked.${familyId}`

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch (e) {
    console.info('Could not read', key, e)
    return fallback
  }
}

function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (e) {
    console.info('Could not save', key, e)
  }
}

/**
 * Admin only. Looks for new members when the app opens and when it comes back to the front, at
 * most every 6 hours, with one read of the members. No listener, no Cloud Function.
 * `markSeen` clears the notice (the People page calls it).
 */
export function useNewMembers(actor: Actor, role: Role) {
  const [fresh, setFresh] = useState<Member[]>([])

  useEffect(() => {
    if (role !== 'admin') return
    let live = true
    async function check() {
      const last = load<number>(checkedKey(actor.familyId), 0)
      if (Date.now() - last < EVERY_MS) return
      try {
        const snap = await getDocs(collection(actor.db, `families/${actor.familyId}/members`))
        if (!live) return
        const current = snap.docs.map((d) => ({ id: d.id, name: String(d.get('displayName')) }))
        const seen = load<string[] | null>(seenKey(actor.familyId), null)
        const { fresh: found, nextSeen } = diffMembers(seen, current, actor.uid)
        if (seen === null) save(seenKey(actor.familyId), nextSeen)
        save(checkedKey(actor.familyId), Date.now())
        setFresh(found)
      } catch (e) {
        console.info('Could not check for new members', e)
      }
    }
    void check()
    const onShow = () => document.visibilityState === 'visible' && void check()
    document.addEventListener('visibilitychange', onShow)
    return () => {
      live = false
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [actor.db, actor.familyId, actor.uid, role])

  const markSeen = useCallback(
    (members: Member[]) => {
      save(
        seenKey(actor.familyId),
        members.map((m) => m.id),
      )
      setFresh((f) => (f.length ? [] : f))
    },
    [actor.familyId],
  )

  return { fresh, markSeen }
}
