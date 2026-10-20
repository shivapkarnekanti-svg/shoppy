import { describe, expect, it } from 'vitest'
import {
  formatInviteCode,
  generateInviteCode,
  INVITE_ALPHABET,
  INVITE_LENGTH,
  normalizeInviteCode,
} from './inviteCode'

// Copied from validCode() in firestore.rules. Every generated code must pass it.
const RULES_REGEX = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$/

describe('invite codes', () => {
  it('has 28 distinct characters', () => {
    expect(INVITE_ALPHABET).toHaveLength(28)
    expect(new Set(INVITE_ALPHABET).size).toBe(28)
  })
  it('generates 12 safe characters', () => {
    for (let i = 0; i < 2000; i++) {
      const code = generateInviteCode()
      expect(code).toHaveLength(INVITE_LENGTH)
      expect(code).toMatch(RULES_REGEX)
      expect(code).not.toMatch(/[BS58]/)
      for (const ch of code) expect(INVITE_ALPHABET).toContain(ch)
    }
  })
  it('formats in groups of four and still normalizes back', () => {
    expect(formatInviteCode('ABCDEFGHJKLM')).toBe('ABCD EFGH JKLM')
    expect(normalizeInviteCode('abcd efgh-jklm')).toBe('ABCDEFGHJKLM')
  })
})
