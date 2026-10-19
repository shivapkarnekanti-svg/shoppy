import type { FirebaseApp } from 'firebase/app'
import { initializeAppCheck } from 'firebase/app-check'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { hasSavedSession, setUpAppCheck } from './appCheck'

vi.mock('firebase/app-check', () => ({
  initializeAppCheck: vi.fn(),
  ReCaptchaEnterpriseProvider: class {
    constructor(public siteKey: string) {}
  },
}))

const app = {} as FirebaseApp

describe('setUpAppCheck', () => {
  beforeEach(() => {
    vi.mocked(initializeAppCheck).mockClear()
    globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN = undefined
  })

  it('turns on the debug provider on localhost', () => {
    expect(setUpAppCheck(app, undefined, 'localhost')).toBe(true)
    expect(globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN).toBe(true)
    expect(initializeAppCheck).toHaveBeenCalledOnce()
  })

  it('uses reCAPTCHA Enterprise with the site key when deployed', () => {
    expect(setUpAppCheck(app, 'site-key', 'shoppy-winr.web.app')).toBe(true)
    expect(globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN).toBeUndefined()
    const options = vi.mocked(initializeAppCheck).mock.calls[0]?.[1]
    expect(options?.provider).toMatchObject({ siteKey: 'site-key' })
  })

  it('stays off, without throwing, when deployed with no site key', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(setUpAppCheck(app, undefined, 'shoppy-winr.web.app')).toBe(false)
    expect(initializeAppCheck).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('hasSavedSession', () => {
  const storage = (keys: string[]) => ({ length: keys.length, key: (i: number) => keys[i] ?? null })

  it('finds a signed-in user saved by Firebase Auth', () => {
    expect(hasSavedSession(storage(['theme', 'firebase:authUser:key:[DEFAULT]']))).toBe(true)
  })

  it('is false for an empty or unrelated storage, or when storage is missing or blocked', () => {
    expect(hasSavedSession(storage([]))).toBe(false)
    expect(hasSavedSession(storage(['firebase:host:x', 'theme']))).toBe(false)
    expect(hasSavedSession(undefined)).toBe(false)
    const blocked = {
      get length(): number {
        throw new Error('blocked')
      },
      key: () => null,
    }
    expect(hasSavedSession(blocked)).toBe(false)
  })
})
