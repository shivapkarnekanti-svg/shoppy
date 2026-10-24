import { useId, useState, type FormEvent } from 'react'
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth'
import { services } from '../firebase'
import { Sheet } from '../ui/Sheet'
import { Field, messageFor } from './AuthScreens'

type Mode = 'login' | 'create' | 'forgot'

const TITLES: Record<Mode, string> = {
  login: 'Sign in',
  create: 'Create account',
  forgot: 'Reset password',
}

/** The email and password form, in a bottom sheet over the welcome screen. */
export default function EmailSheet({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const titleId = useId()

  const go = (next: Mode) => {
    setMode(next)
    setError('')
    setNotice('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    const { auth } = services()
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password)
      } else if (mode === 'create') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
        await updateProfile(cred.user, { displayName: name.trim().slice(0, 40) })
        await sendEmailVerification(cred.user)
      } else {
        try {
          await sendPasswordResetEmail(auth, email.trim())
        } catch (err) {
          // Never reveal whether an address is registered; only report a dead connection.
          if ((err as { code?: string }).code === 'auth/network-request-failed') throw err
        }
        setNotice('If that email is registered, a reset link is on its way.')
      }
    } catch (err) {
      setError(messageFor(err))
    } finally {
      setBusy(false)
    }
  }

  const title = TITLES[mode]
  return (
    <Sheet labelledBy={titleId} className="email-sheet" onClose={onClose}>
      {() => (
        <>
          <h2 id={titleId}>{title}</h2>
          <form onSubmit={(e) => void submit(e)}>
            {mode === 'create' && (
              <Field label="Your name" value={name} onChange={setName} autoComplete="name" />
            )}
            <Field
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              autoComplete="username"
            />
            {mode !== 'forgot' && (
              <Field
                label="Password"
                type="password"
                value={password}
                onChange={setPassword}
                autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
              />
            )}
            <button className="primary" type="submit" disabled={busy}>
              {title}
            </button>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {notice && <p role="status">{notice}</p>}
          </form>
          <nav className="links" aria-label="Account">
            {mode !== 'login' && (
              <button type="button" className="link" onClick={() => go('login')}>
                Sign in
              </button>
            )}
            {mode === 'login' && (
              <button type="button" className="link" onClick={() => go('create')}>
                Create account
              </button>
            )}
            {mode !== 'forgot' && (
              <button type="button" className="link" onClick={() => go('forgot')}>
                Forgot password
              </button>
            )}
          </nav>
        </>
      )}
    </Sheet>
  )
}
