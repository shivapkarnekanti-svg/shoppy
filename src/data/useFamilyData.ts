import { useEffect, useMemo, useState } from 'react'
import {
  and,
  collection,
  onSnapshot,
  or,
  query,
  Timestamp,
  where,
  type Firestore,
  type Query,
} from 'firebase/firestore'
import { countReads } from '../dev/counters'
import { database } from '../database'
import { entryConverter, itemConverter, storeConverter } from './converters'
import type { WithId } from './group'
import type { Entry, Item, Store } from './types'

interface FamilyData {
  stores: WithId<Store>[]
  entries: WithId<Entry>[]
  items: WithId<Item>[]
  /** True once all three listeners have delivered a first snapshot (from cache or server). */
  loaded: boolean
  error: boolean
  /** True while any listener is answering from the local cache only (offline or still connecting). */
  fromCache: boolean
  /** True while this device has writes the server has not confirmed yet. */
  pending: boolean
}

const DAY_MS = 86_400_000
const col = (db: Firestore, familyId: string, name: string) =>
  collection(db, `families/${familyId}/${name}`)

const storesQuery = (db: Firestore, fid: string) =>
  col(db, fid, 'stores').withConverter(storeConverter)
const itemsQuery = (db: Firestore, fid: string) =>
  col(db, fid, 'items').withConverter(itemConverter)

/**
 * Open entries, plus entries checked in the last 30 days. Older checked entries stay out of the
 * live listener; a history view would fetch them once. `checkedAt` is written with the device
 * clock (see `setChecked`), so a fresh check still matches this filter before the server answers.
 */
const entriesQuery = (db: Firestore, fid: string) =>
  query(
    col(db, fid, 'entries').withConverter(entryConverter),
    and(
      where('deletedAt', '==', null),
      or(
        where('checked', '==', false),
        where('checkedAt', '>=', Timestamp.fromMillis(Date.now() - 30 * DAY_MS)),
      ),
    ),
  )

interface Status {
  ready: boolean
  fromCache: boolean
  pending: boolean
}
const WAITING: Status = { ready: false, fromCache: true, pending: false }

/**
 * One snapshot listener, detached on unmount. Documents that did not change keep the same object,
 * so memoized rows do not re-render when a neighbour changes.
 */
function useListener<T extends object>(
  familyId: string,
  build: (db: Firestore, familyId: string) => Query<T>,
  onError: (e: Error) => void,
): { docs: WithId<T>[]; status: Status } {
  const [byId, setById] = useState<Map<string, WithId<T>>>(() => new Map())
  const [status, setStatus] = useState<Status>(WAITING)

  useEffect(() => {
    let first = true
    return onSnapshot(
      build(database(), familyId),
      // Metadata changes carry "the server has confirmed this" (fromCache false) even when no
      // document changed. Without them a list that matches the saved copy keeps saying "offline".
      { includeMetadataChanges: true },
      (snap) => {
        const fresh = first
        first = false
        const changes = snap.docChanges().map((c) => ({
          type: c.type,
          id: c.doc.id,
          data: c.type === 'removed' ? null : { ...c.doc.data(), id: c.doc.id },
        }))
        if (!snap.metadata.fromCache) {
          countReads(
            snap
              .docChanges()
              .filter((c) => c.type !== 'removed' && !c.doc.metadata.hasPendingWrites).length,
          )
        }
        // Metadata-only events carry no document changes: skip the copy so nothing re-renders.
        if (fresh || changes.length > 0)
          setById((prev) => {
            const next = fresh ? new Map<string, WithId<T>>() : new Map(prev)
            for (const c of changes) {
              if (c.data) next.set(c.id, c.data)
              else next.delete(c.id)
            }
            return next
          })
        const { fromCache, hasPendingWrites: pending } = snap.metadata
        setStatus((s) =>
          s.ready && s.fromCache === fromCache && s.pending === pending
            ? s
            : { ready: true, fromCache, pending },
        )
      },
      onError,
    )
  }, [familyId, build, onError])

  return { docs: useMemo(() => [...byId.values()], [byId]), status }
}

const logAndFlag = (setError: (v: boolean) => void) => (e: Error) => {
  console.error('Firestore listener failed', e)
  setError(true)
}

/** The three listeners (stores, entries, items), detached on unmount. */
export function useFamilyData(familyId: string): FamilyData {
  const [error, setError] = useState(false)
  const onError = useMemo(() => logAndFlag(setError), [])
  const stores = useListener(familyId, storesQuery, onError)
  const entries = useListener(familyId, entriesQuery, onError)
  const items = useListener(familyId, itemsQuery, onError)
  const all = [stores.status, entries.status, items.status]

  return {
    stores: stores.docs,
    entries: entries.docs,
    items: items.docs,
    loaded: all.every((s) => s.ready),
    error,
    fromCache: all.some((s) => s.fromCache),
    pending: all.some((s) => s.pending),
  }
}
