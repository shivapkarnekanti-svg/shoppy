import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { sendEmailVerification, signOut } from 'firebase/auth'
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
  'auth/web-storage-unsupported':
    'This browser blocks the storage sign-in needs. Try Safari or Chrome, not private mode.',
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

const EmailSheet = lazy(() => import('./EmailSheet'))

export function SignedOutScreen() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [emailOpen, setEmailOpen] = useState(false)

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
    startAppCheck()
    try {
      await (await import('./google')).signInWithGoogle(services().auth)
    } catch (err) {
      setError(messageFor(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="welcome">
      <div className="welcome-hero">
        <svg className="welcome-art" viewBox="0 0 88 88" width="88" height="88" aria-hidden="true">
          <circle cx="44" cy="44" r="44" fill="var(--accent)" opacity="0.14" />
          <path
            d="M27 36h34l-2.6 24.2a4 4 0 0 1-4 3.6H33.6a4 4 0 0 1-4-3.6z"
            fill="var(--accent)"
          />
          <path
            d="M36 36v-3a8 8 0 0 1 16 0v3"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>
        <h1>Shoppy</h1>
        <p className="tagline">One shopping list for the whole family</p>
      </div>
      <div className="welcome-actions">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button
          className="primary"
          type="button"
          disabled={busy}
          onClick={() => void continueWithGoogle()}
        >
          Continue with Google
        </button>
        <button className="secondary" type="button" onClick={() => setEmailOpen(true)}>
          Continue with email
        </button>
        <p className="fine">No ads. No tracking.</p>
      </div>
      {emailOpen && (
        <Suspense fallback={null}>
          <EmailSheet onClose={() => setEmailOpen(false)} />
        </Suspense>
      )}
    </main>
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
