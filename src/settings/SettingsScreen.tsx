import { lazy, Suspense, useRef, useState, type KeyboardEvent } from 'react'
import { signOut } from 'firebase/auth'
import type { Actor } from '../data/actions'
import type { WithId } from '../data/group'
import type { Role, Store } from '../data/types'
import { leaveFamily } from '../data/familyActions'
import { services } from '../firebase'
import { readySession } from './sessionOf'
import { StoresTab } from './StoresTab'
import { ThemePicker } from './ThemePicker'
import { UseWithAi } from './UseWithAi'
import './settings.css'

// Admin tools (family list, invites, backup) are only downloaded when an admin opens the tab.
const AdminSection = lazy(() => import('./AdminSection'))

interface Props {
  actor: Actor
  role: Role
  stores: WithId<Store>[]
  itemCount: number
  onOpenItems: () => void
}

const TABS = [
  { id: 'stores', label: 'Stores' },
  { id: 'family', label: 'Family & account' },
] as const
type TabId = (typeof TABS)[number]['id']

export default function SettingsScreen({ actor, role, stores, itemCount, onOpenItems }: Props) {
  const [tab, setTab] = useState<TabId>('stores')
  const refs = useRef<Record<TabId, HTMLButtonElement | null>>({ stores: null, family: null })

  // Arrow keys move between the two tabs, as in a normal tab list.
  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End')
      return
    e.preventDefault()
    const next = e.key === 'ArrowLeft' || e.key === 'Home' ? TABS[0] : TABS[1]
    setTab(next.id)
    refs.current[next.id]?.focus()
  }

  return (
    <main className="list">
      <h2>Settings</h2>
      <div
        className="st-tabs"
        role="tablist"
        aria-label="Settings"
        data-tab={tab}
        onKeyDown={onKeyDown}
      >
        {/* The two tabs are equal columns, so the pill slides by exactly one column. */}
        <span className="st-pill" aria-hidden="true" />
        {TABS.map((t) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[t.id] = el
            }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        key={tab}
        className="st-panel"
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
      >
        {tab === 'stores' ? (
          <StoresTab
            actor={actor}
            stores={stores}
            itemCount={itemCount}
            onOpenItems={onOpenItems}
          />
        ) : (
          <>
            {role === 'admin' && (
              <Suspense fallback={<p className="empty">Loading…</p>}>
                <AdminSection actor={actor} stores={stores} />
              </Suspense>
            )}
            <UseWithAi stores={stores} />
            <ThemePicker />
            {role !== 'admin' && <LeaveSection actor={actor} role={role} />}
            <section aria-labelledby="account-h" className="st-section">
              <h3 id="account-h">Account</h3>
              <button
                type="button"
                className="st-signout"
                onClick={() => void signOut(services().auth)}
              >
                Sign out
              </button>
            </section>
          </>
        )}
      </div>
    </main>
  )
}

function LeaveSection({ actor, role }: { actor: Actor; role: Role }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function leave() {
    if (!window.confirm('Leave this family? You can create or join a family again afterwards.'))
      return
    setBusy(true)
    setError('')
    try {
      await leaveFamily(readySession(actor, role))
      // Re-resolves the session: with no family left, the onboarding screen shows.
      // Forget the saved Settings view, so a later join opens on Home.
      history.replaceState(null, '')
      window.location.reload()
    } catch {
      setError('Could not leave. Check your connection and try again.')
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="leave-h" className="st-section">
      <h3 id="leave-h">Membership</h3>
      <button type="button" disabled={busy} onClick={() => void leave()}>
        Leave family
      </button>
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
