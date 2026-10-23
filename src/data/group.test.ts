import { Timestamp } from 'firebase/firestore'
import { expect, it } from 'vitest'
import {
  groupEntries,
  movedEntryKey,
  onlyGroup,
  orderedActiveStores,
  summarize,
  summaryLine,
  withDropPlaceholders,
  type WithId,
} from './group'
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

it('uses one order for the card row and the sections, archived stores hidden from the row', () => {
  const stores = [store('c', 2), { ...store('x', 0), archived: true }, store('a', 1), store('b', 1)]
  expect(orderedActiveStores(stores).map((s) => s.id)).toEqual(['a', 'b', 'c'])
  const groups = groupEntries(
    [entry('1', 'c'), entry('2', 'a'), entry('3', 'x'), entry('4', null)],
    stores,
  )
  expect(groups.map((g) => g.key)).toEqual(['a', 'c', 'x', 'none'])
  const cards = orderedActiveStores(stores).map((s) => s.id)
  const sections = groups.filter((g) => g.store && !g.store.archived).map((g) => g.key)
  expect(cards.filter((id) => sections.includes(id))).toEqual(sections)
})

it('adds empty drop placeholders in store order, keeping no-store last', () => {
  const stores = [store('a', 0), store('b', 1), store('c', 2)]
  const groups = withDropPlaceholders(
    groupEntries([entry('1', 'b'), entry('2', null)], stores),
    stores,
  )
  expect(groups.map((g) => g.key)).toEqual(['a', 'b', 'c', 'none'])
  expect(groups[0]?.entries).toEqual([])
  expect(groups[1]?.entries).toHaveLength(1)
})

it('summarizes open items and the real stores that have some', () => {
  const groups = groupEntries(
    [entry('a', 'a'), entry('b', 'a'), entry('c', 'b', true), entry('d', null)],
    [store('a', 0), store('b', 1)],
  )
  expect(summarize(groups)).toEqual({ items: 3, stores: 1, unrouted: 1 })
})

it('movedEntryKey puts a row between its new neighbours and honours sortKey', () => {
  const rows = [entry('a', 's', false, 10), entry('b', 's', false, 20), entry('c', 's', false, 30)]
  expect(movedEntryKey(rows, 'a', 2)).toBe(31)
  expect(movedEntryKey(rows, 'c', 0)).toBe(9)
  expect(movedEntryKey(rows, 'c', 1)).toBe(15)
  expect(movedEntryKey(rows, 'b', 1)).toBeNull()
  const moved = [{ ...rows[0]!, sortKey: 40 }, rows[1]!, rows[2]!]
  expect(groupEntries(moved, [store('s', 0)])[0]!.entries.map((e) => e.id)).toEqual(['b', 'c', 'a'])
})

it('the list sections follow the store card order, also after a store is moved to the back', () => {
  const entries = [entry('1', 'a'), entry('2', 'b'), entry('3', 'c')]
  const order = (stores: WithId<Store>[]) => ({
    cards: orderedActiveStores(stores).map((s) => s.id),
    sections: groupEntries(entries, stores).map((g) => g.key),
  })
  const before = [store('a', 0), store('b', 1), store('c', 2)]
  expect(order(before)).toEqual({ cards: ['a', 'b', 'c'], sections: ['a', 'b', 'c'] })
  const after = [store('a', 2), store('b', 0), store('c', 1)]
  expect(order(after)).toEqual({ cards: ['b', 'c', 'a'], sections: ['b', 'c', 'a'] })
})

it('summaryLine never says "0 stores"', () => {
  const line = (list: ReturnType<typeof entry>[]) =>
    summaryLine(summarize(groupEntries(list, [store('a', 0)])))
  expect(line([])).toBe('Nothing to buy')
  expect(line([entry('1', 'a'), entry('2', 'a')])).toBe('2 items · 1 store')
  expect(line([entry('1', null), entry('2', null)])).toBe('2 items · 2 need a store')
})

it('onlyGroup keeps one group, or all when the key is missing', () => {
  const groups = groupEntries(
    [entry('a', 's1'), entry('b', 's2')],
    [store('s1', 0), store('s2', 1)],
  )
  expect(onlyGroup(groups, 's2').map((g) => g.key)).toEqual(['s2'])
  expect(onlyGroup(groups, null)).toHaveLength(2)
  expect(onlyGroup(groups, 'gone')).toHaveLength(2)
})
