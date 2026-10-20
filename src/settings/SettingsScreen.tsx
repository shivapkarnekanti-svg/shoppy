import { lazy, Suspense, useRef, useState, type KeyboardEvent } from 'react'
import { signOut } from 'firebase/auth'
import type { Actor } from '../data/actions'
import type { WithId } from '../data/group'
import type { Role, Store } from '../data/types'
import { services } from '../firebase'
import { StoresTab } from './StoresTab'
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
      <div className="st-tabs" role="tablist" aria-label="Settings" onKeyDown={onKeyDown}>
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
      <div className="st-panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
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
