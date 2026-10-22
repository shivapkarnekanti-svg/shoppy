import { useEffect, useState } from 'react'
import { Icon } from '../ui/icons'
import './chrome.css'

const GRACE_MS = 4000
/** "Saving…" only shows once a write has been pending this long, so quick saves do not flicker. */
const SAVING_DELAY_MS = 400
/** How long "Back online" and the check stay before they fade or slide away. */
const BACK_MS = 1500
const SLIDE_OUT_MS = 220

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

/**
 * "Offline, changes will sync", shown while offline. A landmark of its own, so it is never loose
 * page content. When the connection returns it says "Back online · synced" for a moment, then
 * slides away.
 */
export function OfflineNotice({ offline }: { offline: boolean }) {
  const [was, setWas] = useState(offline)
  const [phase, setPhase] = useState<'idle' | 'back' | 'leaving'>('idle')
  if (was !== offline) {
    setWas(offline)
    setPhase(offline ? 'idle' : 'back')
  }

  useEffect(() => {
    if (phase === 'idle') return
    const timer = window.setTimeout(
      () => setPhase(phase === 'back' ? 'leaving' : 'idle'),
      phase === 'back' ? BACK_MS : SLIDE_OUT_MS,
    )
    return () => window.clearTimeout(timer)
  }, [phase])

  if (!offline && phase === 'idle') return null
  return (
    <aside
      className={`notice inflow${offline ? '' : ' back'}${phase === 'leaving' ? ' leaving' : ''}`}
      aria-label="Connection"
    >
      <p role="status">
        {offline ? 'Offline. Changes will sync when you are back online.' : 'Back online · synced'}
      </p>
    </aside>
  )
}

/**
 * The "Synced / Saving / Offline" pill in the header. Saving shows only after 400 ms; the check
 * pops in when everything is saved and the pill fades out 1.5 s later (it stays in the page for
 * screen readers).
 */
export function SyncState({ pending, offline = false }: { pending: boolean; offline?: boolean }) {
  const [slow, setSlow] = useState(false)
  const [quiet, setQuiet] = useState(false)
  const saving = pending && slow
  const state = offline ? 'offline' : saving ? 'saving' : 'synced'

  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(() => setSlow(true), SAVING_DELAY_MS)
    return () => {
      window.clearTimeout(timer)
      setSlow(false)
    }
  }, [pending])

  useEffect(() => {
    if (state !== 'synced') return
    const timer = window.setTimeout(() => setQuiet(true), BACK_MS)
    return () => {
      window.clearTimeout(timer)
      setQuiet(false)
    }
  }, [state])

  const label = { offline: 'Offline', saving: 'Saving…', synced: 'Synced' }[state]
  const icon = { offline: 'offline', saving: 'sync', synced: 'check' }[state] as
    'offline' | 'sync' | 'check'
  return (
    <span className={`sync ${state}${state === 'synced' && quiet ? ' quiet' : ''}`} role="status">
      <span className={state === 'synced' ? 'mark pop' : 'mark'} aria-hidden="true">
        <Icon name={icon} size={16} />
      </span>{' '}
      {label}
    </span>
  )
}
