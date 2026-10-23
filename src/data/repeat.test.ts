import { Timestamp } from 'firebase/firestore'
import { describe, expect, it, vi } from 'vitest'
import type { Actor } from './actions'
import type { WithId } from './group'
import type { Entry, Item } from './types'

const setDoc = vi.fn()
vi.mock('firebase/firestore', async (orig) => ({
  ...(await orig<typeof import('firebase/firestore')>()),
  doc: (_p: unknown, ...segs: string[]) => ({
    id: segs[segs.length - 1] ?? 'auto',
    path: segs.join('/'),
  }),
  collection: (_db: unknown, path: string) => ({ path }),
  setDoc: (...args: unknown[]) => setDoc(...args),
  serverTimestamp: () => 'now',
}))

const { addDueRepeats, dueRepeats, repeatEntryId } = await import('./repeat')

const DAY = 86_400_000
const NOW = Date.UTC(2026, 9, 22, 12)
const at = (daysAgo: number) => Timestamp.fromMillis(NOW - daysAgo * DAY)

const item = (id: string, over: Partial<Item> = {}): WithId<Item> =>
  ({
    id,
    canonicalName: id,
    primaryStoreId: 's1',
    repeatDays: 7,
    lastBoughtAt: at(8),
    ...over,
  }) as WithId<Item>
const entry = (id: string, itemId: string, over: Partial<Entry> = {}): WithId<Entry> =>
  ({ id, itemId, checked: false, checkedAt: null, deletedAt: null, ...over }) as WithId<Entry>

describe('dueRepeats', () => {
  it('is due once the interval since the last purchase has passed', () => {
    expect(dueRepeats([item('milk')], [], NOW).map((i) => i.id)).toEqual(['milk'])
    expect(dueRepeats([item('milk', { lastBoughtAt: at(7) })], [], NOW)).toHaveLength(1)
    expect(dueRepeats([item('milk', { lastBoughtAt: at(6) })], [], NOW)).toHaveLength(0)
  })

  it('skips items with repeat off, never bought, or with an open entry', () => {
    expect(dueRepeats([item('a', { repeatDays: null })], [], NOW)).toHaveLength(0)
    expect(dueRepeats([item('a', { repeatDays: undefined })], [], NOW)).toHaveLength(0)
    expect(dueRepeats([item('a', { lastBoughtAt: null })], [], NOW)).toHaveLength(0)
    expect(dueRepeats([item('a')], [entry('e', 'a')], NOW)).toHaveLength(0)
  })

  it('does not count deleted or checked entries as open, and counts the latest checkedAt', () => {
    const gone = entry('e1', 'a', { deletedAt: at(1) })
    expect(dueRepeats([item('a')], [gone], NOW)).toHaveLength(1)
    const ticked = entry('e2', 'a', { checked: true, checkedAt: at(2) })
    expect(dueRepeats([item('a')], [ticked], NOW)).toHaveLength(0)
    const old = entry('e3', 'a', { checked: true, checkedAt: at(10) })
    expect(dueRepeats([item('a', { lastBoughtAt: null })], [old], NOW)).toHaveLength(1)
  })

  it('uses each item own interval', () => {
    const month = item('m', { repeatDays: 30, lastBoughtAt: at(20) })
    const fortnight = item('f', { repeatDays: 14, lastBoughtAt: at(20) })
    expect(dueRepeats([month, fortnight], [], NOW).map((i) => i.id)).toEqual(['f'])
  })
})

describe('addDueRepeats', () => {
  it('writes one entry per item with a day-based id and ignores a refused second create', () => {
    setDoc.mockReset()
    setDoc.mockReturnValue(Promise.reject(new Error('permission-denied')))
    const a = { db: {}, uid: 'u', name: 'U', familyId: 'f' } as unknown as Actor
    const ids = addDueRepeats(a, [item('milk')], new Date(2026, 9, 22))
    expect(ids).toEqual(['rep-milk-20261022'])
    expect(setDoc).toHaveBeenCalledOnce()
    const data = setDoc.mock.calls[0]![1] as Record<string, unknown>
    expect(data).toMatchObject({
      itemId: 'milk',
      displayText: 'milk',
      storeId: 's1',
      checked: false,
      deletedAt: null,
    })
  })

  it('builds the id from the local date', () => {
    expect(repeatEntryId('x', new Date(2026, 0, 5))).toBe('rep-x-20260105')
  })
})
