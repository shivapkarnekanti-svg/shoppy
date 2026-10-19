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
