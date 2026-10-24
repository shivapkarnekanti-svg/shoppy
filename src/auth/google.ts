import {
  browserPopupRedirectResolver,
  getRedirectResult,
  reauthenticateWithPopup,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth'
import type { Auth, User } from 'firebase/auth'
import { setRedirectPending } from './redirectFlag'

// Own module so the popup/redirect resolver (not part of `initializeAuth`) loads only on click.

/** Pop-up first; if the browser blocks it, go to Google in this tab and come back. */
export async function signInWithGoogle(auth: Auth): Promise<void> {
  const provider = new GoogleAuthProvider()
  // An installed iPhone app opens the pop-up outside the app, so go to Google in this window.
  if (isIosStandalone()) return redirect(auth, provider)
  try {
    await signInWithPopup(auth, provider, browserPopupRedirectResolver)
  } catch (err) {
    if ((err as { code?: string }).code !== 'auth/popup-blocked') throw err
    await redirect(auth, provider)
  }
}

const isIosStandalone = () => (navigator as { standalone?: boolean }).standalone === true

async function redirect(auth: Auth, provider: GoogleAuthProvider): Promise<void> {
  setRedirectPending(true)
  try {
    await signInWithRedirect(auth, provider, browserPopupRedirectResolver)
  } catch (redirectErr) {
    setRedirectPending(false)
    throw redirectErr
  }
}

/** Completes a sign-in that came back from the redirect. Throws the auth error if it failed. */
export async function finishGoogleRedirect(auth: Auth): Promise<void> {
  setRedirectPending(false)
  await getRedirectResult(auth, browserPopupRedirectResolver)
}

/** Asks Google again for someone already signed in with it (needed before deleting the account). */
export async function reauthenticateWithGoogle(user: User): Promise<void> {
  await reauthenticateWithPopup(user, new GoogleAuthProvider(), browserPopupRedirectResolver)
}
