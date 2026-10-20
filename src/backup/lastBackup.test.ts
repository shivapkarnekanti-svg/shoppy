import { afterEach, expect, it } from 'vitest'
import { describeLastBackup, getLastBackup, rememberBackup } from './lastBackup'

afterEach(() => localStorage.clear())

it('remembers the last backup time on this device', () => {
  expect(getLastBackup()).toBeNull()
  rememberBackup(new Date('2026-10-19T10:00:00Z'))
  expect(getLastBackup()?.toISOString()).toBe('2026-10-19T10:00:00.000Z')
  localStorage.setItem('shoppy.lastBackup', 'garbage')
  expect(getLastBackup()).toBeNull()
})

it('describes the last backup in plain words', () => {
  const now = new Date(2026, 9, 19, 12)
  expect(describeLastBackup(null, now)).toBe('never')
  expect(describeLastBackup(new Date(2026, 9, 19, 8), now)).toBe('today')
  expect(describeLastBackup(new Date(2026, 9, 18, 23), now)).toBe('yesterday')
  expect(describeLastBackup(new Date(2026, 9, 1), now)).toMatch(/2026/)
})
