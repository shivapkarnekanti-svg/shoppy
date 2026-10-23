import { describe, expect, it } from 'vitest'
import { Timestamp } from 'firebase/firestore'
import { backupFileName, BackupError, buildBackup, parseBackup } from './backup'
import type { Entry, Item, Store } from '../data/types'

const t = Timestamp.fromDate(new Date('2026-01-02T03:04:05Z'))
const store: Store & { id: string } = {
  id: 's1',
  name: 'Costco',
  color: 'blue',
  emoji: '🛒',
  sortOrder: 0,
  archived: false,
  addedBy: 'u1',
  createdAt: t,
  updatedAt: t,
  updatedBy: 'u1',
}
const item: Item & { id: string } = {
  id: 'i1',
  canonicalName: 'milk',
  aliases: ['whole milk'],
  storeIds: ['s1'],
  primaryStoreId: 's1',
  timesChosen: { s1: 2 },
  lastChosenAt: t,
  addedBy: 'u1',
  createdAt: t,
  updatedAt: t,
  updatedBy: 'u1',
}
const entry: Entry & { id: string } = {
  id: 'e1',
  itemId: 'i1',
  displayText: 'milk',
  storeId: 's1',
  quantity: '2',
  note: '',
  addedBy: 'u1',
  addedByName: 'Shiva',
  createdAt: t,
  updatedAt: t,
  updatedBy: 'u1',
  checked: true,
  checkedBy: 'u1',
  checkedAt: t,
  deletedAt: null,
}

const now = new Date('2026-02-03T00:00:00Z')
const sample = () => JSON.stringify(buildBackup('family', [store], [item], [entry], now))

describe('backup file', () => {
  it('round-trips through JSON', () => {
    const back = parseBackup(sample())
    expect(back.stores).toEqual([
      { id: 's1', name: 'Costco', color: 'blue', emoji: '🛒', sortOrder: 0, archived: false },
    ])
    expect(back.items[0]).toMatchObject({
      canonicalName: 'milk',
      lastChosenAt: '2026-01-02T03:04:05.000Z',
    })
    expect(back.entries[0]).toMatchObject({
      checked: true,
      checkedAt: '2026-01-02T03:04:05.000Z',
      deletedAt: null,
    })
  })

  it('names the file by date', () => {
    expect(backupFileName(now)).toBe('shoppy-backup-2026-02-03.json')
  })

  it.each([
    ['not json', '{nope'],
    ['another app', JSON.stringify({ app: 'other' })],
    ['a newer version', JSON.stringify({ ...JSON.parse(sample()), version: 99 })],
    ['a bad color', sample().replace('"blue"', '"magenta"')],
    ['a path in an id', sample().replace('"s1"', '"a/b"').replace(/"s1"/g, '"a/b"')],
    ['a too-long entry text', sample().replace('"milk"', `"${'x'.repeat(81)}"`)],
  ])('refuses %s', (_name, text) => {
    expect(() => parseBackup(text)).toThrow(BackupError)
  })

  it('refuses a list that is not an array', () => {
    const bad = { ...JSON.parse(sample()), entries: {} }
    expect(() => parseBackup(JSON.stringify(bad))).toThrow(BackupError)
  })
})

describe('backup of sets and repeats', () => {
  const set = {
    id: 'x1',
    name: 'Sambar',
    text: '2 tomato',
    addedBy: 'u1',
    createdAt: t,
    updatedAt: t,
    updatedBy: 'u1',
  }
  const repeating = { ...item, repeatDays: 14 as const, lastBoughtAt: t }

  it('round-trips sets and the repeat fields of items', () => {
    const file = buildBackup('fam', [store], [repeating], [entry], now, [set])
    const back = parseBackup(JSON.stringify(file))
    expect(back.sets).toEqual([{ id: 'x1', name: 'Sambar', text: '2 tomato' }])
    expect(back.items[0]).toMatchObject({ repeatDays: 14, lastBoughtAt: t.toDate().toISOString() })
  })

  it('reads an older file with no sets and no repeat fields', () => {
    const old = JSON.parse(JSON.stringify(buildBackup('fam', [store], [item], [entry], now)))
    delete old.sets
    for (const i of old.items) {
      delete i.repeatDays
      delete i.lastBoughtAt
    }
    const back = parseBackup(JSON.stringify(old))
    expect(back.sets).toEqual([])
    expect(back.items[0]).toMatchObject({ repeatDays: null, lastBoughtAt: null })
  })

  it('refuses sets and repeats outside the rule limits', () => {
    const base = JSON.parse(JSON.stringify(buildBackup('fam', [], [repeating], [], now, [set])))
    const bad = (edit: (b: typeof base) => void) => {
      const copy = JSON.parse(JSON.stringify(base))
      edit(copy)
      return () => parseBackup(JSON.stringify(copy))
    }
    expect(bad((b) => (b.sets[0].name = ''))).toThrow(BackupError)
    expect(bad((b) => (b.sets[0].name = 'x'.repeat(41)))).toThrow(BackupError)
    expect(bad((b) => (b.sets[0].text = 'x'.repeat(2001)))).toThrow(BackupError)
    expect(bad((b) => (b.sets[0].id = '../x'))).toThrow(BackupError)
    expect(bad((b) => (b.sets = 'no'))).toThrow(BackupError)
    expect(bad((b) => (b.items[0].repeatDays = 5))).toThrow(BackupError)
  })
})
