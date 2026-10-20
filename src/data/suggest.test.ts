import { Timestamp } from 'firebase/firestore'
import { expect, it } from 'vitest'
import type { WithId } from './group'
import { DAY_MS, suggestItems } from './suggest'
import type { Entry, Item } from './types'

const NOW = 100 * DAY_MS
const ago = (days: number) => Timestamp.fromMillis(NOW - days * DAY_MS)

const item = (id: string, name: string, chosen = 1, aliases: string[] = []): WithId<Item> => ({
  id,
  canonicalName: name,
  aliases,
  storeIds: ['s'],
  primaryStoreId: 's',
  timesChosen: { s: chosen },
  lastChosenAt: null,
  addedBy: 'u',
  createdAt: null,
  updatedAt: null,
  updatedBy: 'u',
})

const entry = (
  id: string,
  itemId: string | null,
  text: string,
  days: number | null,
): WithId<Entry> => ({
  id,
  itemId,
  displayText: text,
  storeId: 's',
  quantity: '',
  note: '',
  addedBy: 'u',
  addedByName: 'U',
  createdAt: null,
  updatedAt: null,
  updatedBy: 'u',
  checked: days !== null,
  checkedBy: null,
  checkedAt: days === null ? null : ago(days),
  deletedAt: null,
})

it('suggests names that start with the text first, then names with a word that does', () => {
  const items = [item('1', 'milk powder', 5), item('2', 'almond milk', 9), item('3', 'milk', 1)]
  const names = suggestItems('milk', items, []).map((s) => s.item.canonicalName)
  expect(names).toEqual(['milk powder', 'milk', 'almond milk'])
  expect(suggestItems('', items, [])).toEqual([])
  expect(suggestItems('zzz', items, [])).toEqual([])
})

it('matches an alias and reports when it was last bought', () => {
  const items = [item('1', 'okra', 1, ['bhendi'])]
  const entries = [entry('a', '1', 'okra', 9), entry('b', '1', 'okra', 6)]
  const [s] = suggestItems('bhe', items, entries)
  expect(s?.item.id).toBe('1')
  expect(s?.boughtAt?.toMillis()).toBe(ago(6).toMillis())
})

it('offers one spelling fix when nothing starts with the text', () => {
  const items = [item('1', 'test apples'), item('2', 'milk')]
  const [s] = suggestItems('test appels', items, [])
  expect(s?.item.canonicalName).toBe('test apples')
  expect(s?.typo).toBe(true)
  expect(suggestItems('zz', items, [])).toEqual([])
})

it('lets a prefix hit win over a typo', () => {
  const items = [item('1', 'apples'), item('2', 'applies')]
  const found = suggestItems('appl', items, [])
  expect(found.length).toBeGreaterThan(0)
  expect(found.every((s) => !s.typo)).toBe(true)
})
