import { describe, expect, it } from 'vitest'
import {
  formatInviteCode,
  generateInviteCode,
  INVITE_ALPHABET,
  INVITE_LENGTH,
  inviteUrl,
  normalizeInviteCode,
  readInviteFromQuery,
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
  it('builds an invite link and reads the code back from it', () => {
    const url = inviteUrl('ACDEFGHJKLMN', 'https://shoppy.example')
    expect(url).toBe('https://shoppy.example/?join=ACDEFGHJKLMN')
    expect(readInviteFromQuery(new URL(url).search)).toBe('ACDEFGHJKLMN')
  })
  it('accepts spaced or lower-case codes and refuses anything else', () => {
    expect(readInviteFromQuery('?join=acde%20fghj%20klmn')).toBe('ACDEFGHJKLMN')
    expect(readInviteFromQuery('')).toBeNull()
    expect(readInviteFromQuery('?join=SHORT')).toBeNull()
    expect(readInviteFromQuery('?join=<script>alert(1)</script>')).toBeNull()
    expect(readInviteFromQuery('?join=BBBBBBBBBBBB')).toBeNull()
  })
})
