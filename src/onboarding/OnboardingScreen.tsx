import { useState, type FormEvent } from 'react'
import { createFamily, InvalidInviteError, joinFamily } from '../data/familyActions'
import { Field, Shell, SignOutLink } from '../auth/AuthScreens'
import { clearPendingInvite, pendingInvite } from '../data/pendingInvite'
import { LIMITS } from '../data/types'

interface Props {
  uid: string
  email: string
  displayName: string
  /** Called after the family exists, so the session is read again. */
  done: () => Promise<void>
}

type Mode = 'choose' | 'create' | 'join'

/** First sign-in (or after leaving or being removed): create a family or join one. Never both. */
export default function OnboardingScreen({ uid, email, displayName, done }: Props) {
  /** A code from an invite link opens the join form with the code filled in. */
  const [invited] = useState(() => pendingInvite() !== '')
  const [mode, setMode] = useState<Mode>(invited ? 'join' : 'choose')
  const [value, setValue] = useState(pendingInvite)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const go = (next: Mode) => {
    setMode(next)
    setValue('')
    setError('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const who = { uid, email, displayName }
    try {
      if (mode === 'create') await createFamily(who, value)
      else await joinFamily(who, value)
      clearPendingInvite()
      await done()
    } catch (err) {
      setError(
        err instanceof InvalidInviteError
          ? err.message
          : 'Could not do that. Check your connection and try again.',
      )
      setBusy(false)
    }
  }

  if (mode === 'choose') {
    return (
      <Shell title="Set up your family">
        <p>Start a new family list, or join one with an invite code from its admin.</p>
        <button className="primary" type="button" onClick={() => go('create')}>
          Create a family
        </button>
        <button className="secondary" type="button" onClick={() => go('join')}>
          Join with code
        </button>
        <SignOutLink />
      </Shell>
    )
  }

  const creating = mode === 'create'
  return (
    <Shell title={creating ? 'Create a family' : 'Join with code'}>
      {invited && !creating && <p>You have been invited. Check the code, then join.</p>}
      <form onSubmit={(e) => void submit(e)}>
        <Field
          label={creating ? 'Family name' : 'Invite code'}
          value={value}
          onChange={setValue}
          autoComplete="off"
          maxLength={creating ? LIMITS.familyName : 24}
        />
        <button className="primary" type="submit" disabled={busy || !value.trim()}>
          {creating ? 'Create family' : 'Join family'}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
      <button type="button" className="link" onClick={() => go('choose')}>
        Back
      </button>
    </Shell>
  )
}
