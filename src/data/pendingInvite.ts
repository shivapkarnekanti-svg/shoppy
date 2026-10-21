import { readInviteFromQuery } from './inviteCode'

const KEY = 'shoppy.pendingInvite'

/** The code from an invite link, kept across sign-up and the verification email. */
export function pendingInvite(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch (e) {
    console.info('Could not read the pending invite', e)
    return ''
  }
}

export function clearPendingInvite(): void {
  try {
    localStorage.removeItem(KEY)
  } catch (e) {
    console.info('Could not clear the pending invite', e)
  }
}

/**
 * Call once at start. A `?join=CODE` link saves the code and is removed from the address bar,
 * so it stays out of history and of the Referer header.
 */
export function captureInvite(): void {
  const code = readInviteFromQuery(location.search)
  if (!code) return
  try {
    localStorage.setItem(KEY, code)
  } catch (e) {
    console.info('Could not save the pending invite', e)
  }
  const url = new URL(location.href)
  url.searchParams.delete('join')
  history.replaceState(history.state, '', url.pathname + url.search + url.hash)
}
