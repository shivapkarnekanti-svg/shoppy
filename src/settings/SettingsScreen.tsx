import { lazy, Suspense, useEffect, useId, useState } from 'react'
import { signOut } from 'firebase/auth'
import type { Actor } from '../data/actions'
import type { WithId } from '../data/group'
import type { Role, Store } from '../data/types'
import { deleteAccount, forgetDeviceHints, OtherMembersError } from '../data/deleteAccount'
import { leaveFamily } from '../data/familyActions'
import { services } from '../firebase'
import { Sheet } from '../ui/Sheet'
import type { Member } from './newMembers'
import { AiHelpSwitch } from './AiHelpSwitch'
import { SettingsGroup, SettingsRow } from './parts'
import { PeoplePage } from './PeoplePage'
import { readySession } from './sessionOf'
import { StoresPage } from './StoresPage'
import { VoiceLangPicker } from './VoiceLangPicker'
import { ThemePicker } from './ThemePicker'
import { UseWithAi } from './UseWithAi'
import { useMembers } from './useMembers'
import './settings.css'

// Admin tools (invite, backup) are only downloaded when an admin opens them.
const InvitePage = lazy(() => import('./AdminPages').then((m) => ({ default: m.InvitePage })))
const BackupSection = lazy(() => import('./AdminPages').then((m) => ({ default: m.BackupSection })))

export type SettingsPage = 'people' | 'invite' | 'stores' | 'ai' | 'backup'

const TITLES: Record<SettingsPage, string> = {
  people: 'People',
  invite: 'Invite someone',
  stores: 'Stores',
  ai: 'Use with AI',
  backup: 'Backup & restore',
}

interface Props {
  actor: Actor
  role: Role
  stores: WithId<Store>[]
  itemCount: number
  onOpenItems: () => void
  /** The sub-page that is open, or undefined for the list of settings. */
  page?: SettingsPage
  onOpen: (page: SettingsPage) => void
  /** Members who joined since the admin last looked, and how to say they were seen. */
  newMembers: Member[]
  onSeen: (members: Member[]) => void
  /** Shows the welcome sheet again. */
  onWelcome: () => void
}

export default function SettingsScreen({
  actor,
  role,
  stores,
  itemCount,
  onOpenItems,
  page,
  onOpen,
  newMembers,
  onSeen,
  onWelcome,
}: Props) {
  const family = useMembers(actor)
  const admin = role === 'admin'
  // Admin pages never open for a plain member, even from a saved history entry.
  useEffect(() => {
    if (admin && page === 'people' && family.loaded && !family.error)
      onSeen(family.members.map((m) => ({ id: m.key, name: m.name })))
  }, [admin, page, family.loaded, family.error, family.members, onSeen])
  const current = page && (admin || (page !== 'invite' && page !== 'backup')) ? page : undefined

  if (current) {
    return (
      <main className="list">
        <h2>{TITLES[current]}</h2>
        <div className="st-panel">
          {current === 'people' && (
            <PeoplePage actor={actor} role={role} family={family} fresh={newMembers} />
          )}
          {current === 'stores' && <StoresPage actor={actor} stores={stores} />}
          {current === 'ai' && <UseWithAi stores={stores} />}
          <Suspense fallback={<p className="empty">Loading…</p>}>
            {current === 'invite' && <InvitePage actor={actor} family={family} />}
            {current === 'backup' && <BackupSection actor={actor} />}
          </Suspense>
        </div>
      </main>
    )
  }

  return (
    <main className="list">
      <h2>Settings</h2>
      <div className="st-panel">
        <div className="st-profile">
          <span className="st-pavatar" aria-hidden="true">
            {actor.name.charAt(0).toUpperCase()}
          </span>
          <span className="st-pwho">
            <span className="st-pname">{actor.name}</span>
            <span className="st-psub">
              {admin ? 'Admin' : 'Member'}
              {family.name && ` · ${family.name}`}
            </span>
          </span>
        </div>
        <SettingsGroup id="g-family" title="Family">
          <SettingsRow
            label="People"
            value={family.loaded ? family.members.length : undefined}
            dot={newMembers.length > 0}
            onClick={() => onOpen('people')}
          />
          {admin && <SettingsRow label="Invite someone" onClick={() => onOpen('invite')} />}
        </SettingsGroup>
        <SettingsGroup id="g-lists" title="Lists">
          <SettingsRow label="Stores" value={stores.length} onClick={() => onOpen('stores')} />
          <SettingsRow label="Items the app remembers" value={itemCount} onClick={onOpenItems} />
        </SettingsGroup>
        <SettingsGroup id="g-app" title="App">
          <ThemePicker />
          <VoiceLangPicker />
          <AiHelpSwitch />
          <SettingsRow label="Use with AI" onClick={() => onOpen('ai')} />
          <SettingsRow label="Show the welcome again" onClick={onWelcome} />
        </SettingsGroup>
        {admin && (
          <SettingsGroup id="g-data" title="Data">
            <SettingsRow label="Backup & restore" onClick={() => onOpen('backup')} />
          </SettingsGroup>
        )}
        <SettingsGroup id="g-account" title="Account">
          <button type="button" className="st-row" onClick={() => void signOut(services().auth)}>
            Sign out
          </button>
          {!admin && <LeaveRow actor={actor} role={role} />}
          <DeleteRow
            actor={actor}
            role={role}
            alone={family.loaded && family.members.length <= 1}
          />
        </SettingsGroup>
      </div>
    </main>
  )
}

function LeaveRow({ actor, role }: { actor: Actor; role: Role }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const titleId = useId()
  const [asking, setAsking] = useState(false)

  async function leave() {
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
    <>
      <button
        type="button"
        className="st-row st-danger"
        disabled={busy}
        onClick={() => setAsking(true)}
      >
        Leave family
      </button>
      {asking && (
        <Sheet
          role="alertdialog"
          labelledBy={titleId}
          initialFocus=".leave-cancel"
          className="leave-sheet"
          onClose={() => setAsking(false)}
        >
          {({ close }) => (
            <>
              <h2 id={titleId}>Leave this family?</h2>
              <p>
                You'll stop seeing this family's list. You can create or join a family again
                afterwards.
              </p>
              <div className="leave-actions">
                <button type="button" className="leave-cancel" onClick={close}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    close()
                    void leave()
                  }}
                >
                  Leave family
                </button>
              </div>
            </>
          )}
        </Sheet>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  )
}

const WRONG_PASSWORD = ['auth/wrong-password', 'auth/invalid-credential', 'auth/missing-password']

function DeleteRow({ actor, role, alone }: { actor: Actor; role: Role; alone: boolean }) {
  const titleId = useId()
  const [asking, setAsking] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const admin = role === 'admin'
  const user = services().auth.currentUser
  const withGoogle = !!user?.providerData.some((p) => p.providerId === 'google.com')
  const blocked = admin && !alone

  async function erase() {
    if (!user) return
    setBusy(true)
    setError('')
    try {
      await deleteAccount(readySession(actor, role), user, password)
      forgetDeviceHints()
      // Signed out now: forget the saved Settings view and show the sign-in page.
      history.replaceState(null, '')
      window.location.reload()
    } catch (e) {
      const code = (e as { code?: string })?.code ?? ''
      setError(
        e instanceof OtherMembersError
          ? 'Remove the other members first.'
          : WRONG_PASSWORD.includes(code)
            ? 'Wrong password.'
            : code.startsWith('auth/popup') || code === 'auth/cancelled-popup-request'
              ? 'Google sign-in did not finish. Try again.'
              : 'Could not delete the account. Check your connection and try again. If it keeps failing, reload the page.',
      )
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className="st-row st-danger" onClick={() => setAsking(true)}>
        Delete account
      </button>
      {asking && (
        <Sheet
          role="alertdialog"
          labelledBy={titleId}
          initialFocus=".leave-cancel"
          className="leave-sheet"
          onClose={() => {
            setAsking(false)
            setPassword('')
            setError('')
          }}
        >
          {({ close }) => (
            <>
              <h2 id={titleId}>Delete your account?</h2>
              {blocked ? (
                <p>
                  You are the admin and others are still in the family. Remove the other members
                  first.
                </p>
              ) : (
                <>
                  <p>
                    {admin
                      ? "You're the only one left, so the whole family is erased: its list, stores and remembered items. "
                      : 'Your account is deleted and you leave the family. The family keeps its list. '}
                    This cannot be undone.
                  </p>
                  {withGoogle ? (
                    <p>You'll be asked to sign in with Google again.</p>
                  ) : (
                    <label className="field">
                      <span>Your password</span>
                      <input
                        type="password"
                        value={password}
                        autoComplete="current-password"
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </label>
                  )}
                </>
              )}
              {error && <p role="alert">{error}</p>}
              <div className="leave-actions">
                <button type="button" className="leave-cancel" disabled={busy} onClick={close}>
                  Cancel
                </button>
                {!blocked && (
                  <button
                    type="button"
                    className="danger"
                    disabled={busy || (!withGoogle && !password)}
                    onClick={() => void erase()}
                  >
                    {busy ? 'Deleting…' : 'Delete my account'}
                  </button>
                )}
              </div>
            </>
          )}
        </Sheet>
      )}
    </>
  )
}
