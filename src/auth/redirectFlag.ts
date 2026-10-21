// Marks that this tab left for Google and should pick up the redirect result on return.
const KEY = 'shoppy.googleRedirect'

export function setRedirectPending(on: boolean) {
  try {
    if (on) sessionStorage.setItem(KEY, '1')
    else sessionStorage.removeItem(KEY)
  } catch {
    // Private mode: a redirect result is simply not picked up.
  }
}

export function redirectPending(): boolean {
  try {
    return sessionStorage.getItem(KEY) !== null
  } catch {
    return false
  }
}
