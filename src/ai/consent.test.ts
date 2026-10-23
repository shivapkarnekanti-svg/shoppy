import { expect, it } from 'vitest'
import { aiConsent, setAiConsent } from './consent'

function mem() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  }
}

it('is null until answered, then remembers yes or no', () => {
  const s = mem()
  expect(aiConsent(s)).toBeNull()
  setAiConsent('yes', s)
  expect(aiConsent(s)).toBe('yes')
  setAiConsent('no', s)
  expect(aiConsent(s)).toBe('no')
})

it('ignores unknown values and storage that throws', () => {
  expect(aiConsent({ getItem: () => 'maybe' })).toBeNull()
  const bad = {
    getItem: () => {
      throw new Error('no')
    },
    setItem: () => {
      throw new Error('no')
    },
  }
  expect(aiConsent(bad)).toBeNull()
  expect(() => setAiConsent('yes', bad)).not.toThrow()
})
