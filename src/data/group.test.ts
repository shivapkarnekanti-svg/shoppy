import { Timestamp } from 'firebase/firestore'
import { expect, it } from 'vitest'
import { groupEntries, summarize, type WithId } from './group'
import type { Entry, Store } from './types'

const store = (id: string, sortOrder: number): WithId<Store> => ({
  id,
  name: id,
  color: 'blue',
  emoji: '',
  sortOrder,
  archived: false,
  addedBy: 'u',
  createdAt: null,
  updatedAt: null,
  updatedBy: 'u',
})

const entry = (id: string, storeId: string | null, checked = false, t = 0): WithId<Entry> => ({
  id,
  itemId: null,
  displayText: id,
  storeId,
  quantity: '',
  note: '',
  addedBy: 'u',
  addedByName: 'U',
  createdAt: Timestamp.fromMillis(t),
  updatedAt: null,
  updatedBy: 'u',
  checked,
  checkedBy: null,
  checkedAt: null,
  deletedAt: null,
})

it('groups by store order, puts no-store last, and skips empty groups', () => {
  const groups = groupEntries(
    [entry('a', 'b'), entry('b', null), entry('c', 'a'), entry('d', 'gone')],
    [store('a', 1), store('b', 0), store('empty', 2)],
  )
  expect(groups.map((g) => g.key)).toEqual(['b', 'a', 'none'])
  expect(groups[2]?.entries.map((e) => e.id)).toEqual(['b', 'd'])
})

it('lists oldest first whether checked or not, and counts only unchecked', () => {
  const [g] = groupEntries(
    [entry('x', 'a', true, 1), entry('y', 'a', false, 3), entry('z', 'a', false, 2)],
    [store('a', 0)],
  )
  expect(g?.entries.map((e) => e.id)).toEqual(['x', 'z', 'y'])
  expect(g?.open).toBe(2)
})

it('keeps a row in place when it is checked', () => {
  const rows = (checked: boolean) =>
    groupEntries(
      [entry('a', 'a', false, 1), entry('b', 'a', checked, 2), entry('c', 'a', false, 3)],
      [store('a', 0)],
    )[0]?.entries.map((e) => e.id)
  expect(rows(true)).toEqual(rows(false))
})

it('summarizes open items and the real stores that have some', () => {
  const groups = groupEntries(
    [entry('a', 'a'), entry('b', 'a'), entry('c', 'b', true), entry('d', null)],
    [store('a', 0), store('b', 1)],
  )
  expect(summarize(groups)).toEqual({ items: 3, stores: 1 })
})
