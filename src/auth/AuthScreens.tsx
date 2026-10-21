import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { services, startAppCheck } from '../firebase'
import { redirectPending } from './redirectFlag'

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/invalid-email': 'That email address does not look right.',
  'auth/email-already-in-use': 'That email already has an account. Try signing in.',
  'auth/weak-password': 'Use at least 8 characters for the password.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups and try again.',
  'auth/account-exists-with-different-credential':
    'That email already has an account with a password. Sign in with your email and password.',
  'auth/operation-not-allowed': 'Google sign-in is not turned on yet. Use your email instead.',
  'auth/unauthorized-domain': 'Google sign-in is not allowed on this web address.',
}

// The person closed the Google window themselves: nothing to report.
const SILENT = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])

export const messageFor = (e: unknown) => {
  const code = (e as { code?: string })?.code ?? ''
  return SILENT.has(code) ? '' : (MESSAGES[code] ?? 'Something went wrong. Please try again.')
}

export function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="auth">
      <p className="brand" aria-hidden="true">
        Shoppy
      </p>
      <h1>{title}</h1>
      {children}
    </main>
  )
}

export function Field(props: {
  label: string
  type?: string
  value: string
  onChange: (v: string) => void
  autoComplete: string
  maxLength?: number
}) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <input
        type={props.type ?? 'text'}
        value={props.value}
        autoComplete={props.autoComplete}
        required
        maxLength={props.maxLength}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </label>
  )
}

type Mode = 'login' | 'create' | 'forgot'

export function SignedOutScreen() {
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Back from a Google redirect (the pop-up fallback): finish the sign-in or show why it failed.
  useEffect(() => {
    void (async () => {
      try {
        if (!redirectPending()) return
        await (await import('./google')).finishGoogleRedirect(services().auth)
      } catch (err) {
        setError(messageFor(err))
      }
    })()
  }, [])

  async function continueWithGoogle() {
    setBusy(true)
    setError('')
    setNotice('')
    startAppCheck()
    try {
      await (await import('./google')).signInWithGoogle(services().auth)
    } catch (err) {
      setError(messageFor(err))
    } finally {
      setBusy(false)
    }
  }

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

  const title = { login: 'Sign in', create: 'Create account', forgot: 'Reset password' }[mode]
  return (
    <Shell title={title}>
      {mode !== 'forgot' && (
        <>
          <button
            className="secondary"
            type="button"
            disabled={busy}
            onClick={() => void continueWithGoogle()}
          >
            Continue with Google
          </button>
          <p className="divider">or use email</p>
        </>
      )}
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
        {mode !== 'create' && (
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
    </Shell>
  )
}

export function VerifyScreen({ email, recheck }: { email: string; recheck: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function resend() {
    const user = services().auth.currentUser
    if (!user) return
    try {
      await sendEmailVerification(user)
      setMessage('Sent again. Check your inbox and spam folder.')
    } catch (err) {
      setMessage(messageFor(err))
    }
  }

  async function check() {
    setBusy(true)
    setMessage('')
    try {
      await recheck()
    } catch {
      setMessage('Could not check right now. Try again in a moment.')
    }
    setBusy(false)
  }

  return (
    <Shell title="Check your email">
      <p>
        We sent a link to <strong>{email}</strong>. Open it, then come back here.
      </p>
      <button className="primary" type="button" disabled={busy} onClick={() => void check()}>
        I&apos;ve verified my email
      </button>
      <button type="button" className="secondary" onClick={() => void resend()}>
        Send the email again
      </button>
      {message && <p role="status">{message}</p>}
      <SignOutLink />
    </Shell>
  )
}

export function ErrorScreen({ message, retry }: { message: string; retry: () => void }) {
  return (
    <Shell title="Can't connect">
      <p role="alert">{message}</p>
      <button className="primary" type="button" onClick={retry}>
        Try again
      </button>
      <SignOutLink />
    </Shell>
  )
}

export function LoadingScreen() {
  return (
    <main className="auth">
      <p role="status">Loading…</p>
    </main>
  )
}

export function SignOutLink() {
  return (
    <button type="button" className="link" onClick={() => void signOut(services().auth)}>
      Sign out
    </button>
  )
}
