import { useEffect, useState } from 'react'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { FAMILY_ID, services } from '../firebase'
import { entryConverter, storeConverter } from './converters'
import type { WithId } from './group'
import type { Entry, Store } from './types'

export interface FamilyData {
  stores: WithId<Store>[]
  entries: WithId<Entry>[]
  /** True once both listeners have delivered a first snapshot (from cache or server). */
  loaded: boolean
  error: boolean
}

/** Two of the three listeners (the items listener arrives in M4). Detached on unmount. */
export function useFamilyData(): FamilyData {
  const [stores, setStores] = useState<WithId<Store>[]>([])
  const [entries, setEntries] = useState<WithId<Entry>[]>([])
  const [ready, setReady] = useState({ stores: false, entries: false })
  const [error, setError] = useState(false)

  useEffect(() => {
    const { db } = services()
    const base = `families/${FAMILY_ID}`
    const fail = () => setError(true)
    const offStores = onSnapshot(
      collection(db, `${base}/stores`).withConverter(storeConverter),
      (snap) => {
        setStores(snap.docs.map((d) => ({ ...d.data(), id: d.id })))
        setReady((r) => ({ ...r, stores: true }))
      },
      fail,
    )
    const offEntries = onSnapshot(
      query(
        collection(db, `${base}/entries`).withConverter(entryConverter),
        where('deletedAt', '==', null),
      ),
      (snap) => {
        setEntries(snap.docs.map((d) => ({ ...d.data(), id: d.id })))
        setReady((r) => ({ ...r, entries: true }))
      },
      fail,
    )
    return () => {
      offStores()
      offEntries()
    }
  }, [])

  return { stores, entries, loaded: ready.stores && ready.entries, error }
}
