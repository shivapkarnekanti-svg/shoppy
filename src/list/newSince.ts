import { useEffect, useMemo, useState } from 'react'
import type { Entry } from '../data/types'

const key = (uid: string) => `shoppy.lastSeen.${uid}`
const DAY_MS = 86_400_000

function read(uid: string): number | null {
  try {
    const n = Number(localStorage.getItem(key(uid)))
    return n > 0 ? n : null
  } catch {
    return null
  }
}

function write(uid: string, ms: number) {
  try {
    localStorage.setItem(key(uid), String(ms))
  } catch {
    // Without storage the line just does not show.
  }
}

type Seen = Pick<Entry, 'addedBy' | 'addedByName' | 'createdAt' | 'checked' | 'displayText'>

/** "yesterday", "3 days ago", or "you last looked" for earlier today. */
export function sinceLabel(lastSeen: number, now: number): string {
  const day = (ms: number) => new Date(ms).setHours(0, 0, 0, 0)
  const days = Math.round((day(now) - day(lastSeen)) / DAY_MS)
  if (days <= 0) return 'you last looked'
  return days === 1 ? 'yesterday' : `${days} days ago`
}

/** Open entries other people added after `lastSeen`, oldest first. */
export function newEntries<T extends Seen & { id: string }>(
  entries: T[],
  uid: string,
  lastSeen: number,
): T[] {
  return entries
    .filter((e) => !e.checked && e.addedBy !== uid && (e.createdAt?.toMillis() ?? 0) > lastSeen)
    .sort((a, b) => a.createdAt!.toMillis() - b.createdAt!.toMillis())
}

/** "3 new since yesterday: Priya added curd, coriander, eggs" (at most 3 names, then "+N"). */
export function newSinceLine(fresh: Seen[], lastSeen: number, now: number): string {
  const who = [...new Set(fresh.map((e) => e.addedByName))]
  const by = who.length <= 2 ? who.join(' and ') : `${who[0]} and ${who.length - 1} others`
  const names = fresh.slice(0, 3).map((e) => e.displayText)
  const more = fresh.length > 3 ? ` +${fresh.length - 3}` : ''
  return `${fresh.length} new since ${sinceLabel(lastSeen, now)}: ${by} added ${names.join(', ')}${more}`
}

/**
 * Each device remembers when it last looked (localStorage only). The first run saves the time and
 * shows nothing. The time is saved again when the page is hidden or the line is dismissed.
 */
export function useNewSince<T extends Seen & { id: string }>(uid: string, entries: T[]) {
  const [seen, setSeen] = useState<number | null>(() => {
    const saved = read(uid)
    if (saved === null) write(uid, Date.now())
    return saved
  })
  const [opened] = useState(Date.now)
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && write(uid, Date.now())
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [uid])
  const fresh = useMemo(
    () => (seen === null ? [] : newEntries(entries, uid, seen)),
    [entries, uid, seen],
  )
  const ids = useMemo(() => new Set(fresh.map((e) => e.id)), [fresh])
  const line = fresh.length > 0 && seen !== null ? newSinceLine(fresh, seen, opened) : ''
  const dismiss = () => {
    const now = Date.now()
    write(uid, now)
    setSeen(now)
  }
  return { line, ids, dismiss }
}
