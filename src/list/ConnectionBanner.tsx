import { useEffect, useState } from 'react'

const GRACE_MS = 4000

/**
 * True when the phone says it is offline, or when Firestore has only been answering from its local
 * cache for a few seconds (weak signal, where `navigator.onLine` still says true).
 */
export function useOffline(fromCache: boolean): boolean {
  const [online, setOnline] = useState(() => navigator.onLine)
  const [stale, setStale] = useState(false)

  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])

  useEffect(() => {
    if (!fromCache) return
    const timer = window.setTimeout(() => setStale(true), GRACE_MS)
    return () => window.clearTimeout(timer)
  }, [fromCache])

  return !online || (fromCache && stale)
}

/** "Offline, changes will sync", shown while offline. A landmark of its own, so it is never loose page content. */
export function OfflineNotice({ offline }: { offline: boolean }) {
  if (!offline) return null
  return (
    <aside className="notice" aria-label="Connection">
      <p role="status">Offline. Changes will sync when you are back online.</p>
    </aside>
  )
}

/** The "Synced / Saving / Offline" pill in the header. */
export function SyncState({ pending, offline = false }: { pending: boolean; offline?: boolean }) {
  const state = offline ? 'offline' : pending ? 'saving' : 'synced'
  const label = { offline: 'Offline', saving: 'Saving…', synced: 'Synced' }[state]
  const mark = { offline: '○', saving: '↻', synced: '✓' }[state]
  return (
    <span className={`sync ${state}`} role="status">
      <span aria-hidden="true">{mark}</span> {label}
    </span>
  )
}
