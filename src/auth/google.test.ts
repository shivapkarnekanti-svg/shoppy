import { afterEach, expect, it, vi } from 'vitest'
import type { Auth } from 'firebase/auth'

const calls: string[] = []
vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: class {},
  browserPopupRedirectResolver: {},
  signInWithPopup: vi.fn(async () => void calls.push('popup')),
  signInWithRedirect: vi.fn(async () => void calls.push('redirect')),
  getRedirectResult: vi.fn(),
  reauthenticateWithPopup: vi.fn(),
}))
vi.mock('./redirectFlag', () => ({
  setRedirectPending: (on: boolean) => void calls.push(`pending ${on}`),
}))

import { signInWithGoogle } from './google'

afterEach(() => {
  calls.length = 0
  Reflect.deleteProperty(navigator, 'standalone')
})

it('uses the pop-up in a normal browser', async () => {
  await signInWithGoogle({} as Auth)
  expect(calls).toEqual(['popup'])
})

it('goes straight to the redirect in an installed iPhone app', async () => {
  Object.defineProperty(navigator, 'standalone', { configurable: true, value: true })
  await signInWithGoogle({} as Auth)
  expect(calls).toEqual(['pending true', 'redirect'])
})
