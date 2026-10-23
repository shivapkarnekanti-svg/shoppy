import { Timestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { newEntries, newSinceLine, sinceLabel } from './newSince'

const HOUR = 3_600_000
const at = (ms: number) => Timestamp.fromMillis(ms)
const entry = (id: string, by: string, name: string, ms: number | null, checked = false) => ({
  id,
  addedBy: by,
  addedByName: name,
  displayText: id,
  checked,
  createdAt: ms === null ? null : at(ms),
})

describe('newEntries', () => {
  it('keeps open entries added by others after lastSeen', () => {
    const list = [
      entry('old', 'p', 'Priya', 1000),
      entry('mine', 'me', 'Me', 5000),
      entry('done', 'p', 'Priya', 5000, true),
      entry('pending', 'p', 'Priya', null),
      entry('curd', 'p', 'Priya', 6000),
      entry('eggs', 'p', 'Priya', 5500),
    ]
    expect(newEntries(list, 'me', 2000).map((e) => e.id)).toEqual(['eggs', 'curd'])
  })
})

describe('newSinceLine', () => {
  const now = new Date(2026, 9, 22, 12).getTime()
  const yesterday = now - 24 * HOUR

  it('names who added what', () => {
    const fresh = ['curd', 'coriander', 'eggs'].map((n, i) => entry(n, 'p', 'Priya', i))
    expect(newSinceLine(fresh, yesterday, now)).toBe(
      '3 new since yesterday: Priya added curd, coriander, eggs',
    )
  })

  it('caps at 3 names and counts the rest', () => {
    const fresh = ['a', 'b', 'c', 'd', 'e'].map((n, i) => entry(n, 'p', 'Priya', i))
    expect(newSinceLine(fresh, yesterday, now)).toBe(
      '5 new since yesterday: Priya added a, b, c +2',
    )
  })

  it('handles several people', () => {
    const two = [entry('a', 'p', 'Priya', 1), entry('b', 's', 'Sam', 2)]
    expect(newSinceLine(two, yesterday, now)).toContain('Priya and Sam added a, b')
    const three = [...two, entry('c', 'z', 'Zed', 3)]
    expect(newSinceLine(three, yesterday, now)).toContain('Priya and 2 others added')
  })
})

describe('sinceLabel', () => {
  const now = new Date(2026, 9, 22, 12).getTime()
  it('speaks in days', () => {
    expect(sinceLabel(now - HOUR, now)).toBe('you last looked')
    expect(sinceLabel(now - 24 * HOUR, now)).toBe('yesterday')
    expect(sinceLabel(now - 72 * HOUR, now)).toBe('3 days ago')
  })
})
