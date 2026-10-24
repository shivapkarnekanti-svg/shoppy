import { expect, it } from 'vitest'
import { messageFor } from './AuthScreens'

const err = (code: string) => ({ code })

it('maps the Google sign-in errors to plain sentences', () => {
  for (const code of [
    'auth/popup-blocked',
    'auth/account-exists-with-different-credential',
    'auth/operation-not-allowed',
    'auth/unauthorized-domain',
  ]) {
    const message = messageFor(err(code))
    expect(message).not.toBe('')
    expect(message).not.toMatch(/went wrong/)
  }
})

it('stays silent when the person closes the Google window', () => {
  expect(messageFor(err('auth/popup-closed-by-user'))).toBe('')
  expect(messageFor(err('auth/cancelled-popup-request'))).toBe('')
})

it('falls back to a generic message for unknown errors', () => {
  expect(messageFor(err('auth/nope'))).toMatch(/went wrong/)
})

it('explains blocked browser storage in plain words', () => {
  expect(messageFor(err('auth/web-storage-unsupported'))).toMatch(/blocks the storage/)
})
