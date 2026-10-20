import { Timestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { combineQuantities, findDuplicates, findOpenSame } from './duplicates'
import type { WithId } from './group'
import type { Entry } from './types'

let n = 0
function entry(over: Partial<Entry> & { id?: string }): WithId<Entry> {
  n += 1
  return {
    id: over.id ?? `e${n}`,
    itemId: null,
    displayText: 'milk',
    storeId: 's1',
    quantity: '',
    note: '',
    addedBy: 'alice',
    addedByName: 'Alice',
    createdAt: Timestamp.fromMillis(1_000 + n),
    updatedAt: Timestamp.fromMillis(1_000 + n),
    updatedBy: 'alice',
    checked: false,
    checkedBy: null,
    checkedAt: null,
    deletedAt: null,
    ...over,
  }
}

describe('combineQuantities', () => {
  it('joins quantities as text', () => {
    expect(combineQuantities(['2', '1'])).toBe('2 + 1')
    expect(combineQuantities(['a dozen', '2'])).toBe('a dozen + 2')
  })
  it('counts an empty quantity as 1', () => {
    expect(combineQuantities(['', ''])).toBe('1 + 1')
    expect(combineQuantities(['2', ''])).toBe('2 + 1')
  })
})

describe('findDuplicates', () => {
  it('merges the same item added by two people for the same store', () => {
    const a = entry({ id: 'a', quantity: '2', addedBy: 'alice' })
    const b = entry({ id: 'b', quantity: '1', addedBy: 'bob', addedByName: 'Bob' })
    expect(findDuplicates([b, a])).toEqual([{ keep: 'a', drop: ['b'], quantity: '2 + 1' }])
  })

  it('keeps the oldest entry, and breaks a tie by id so every device agrees', () => {
    const t = Timestamp.fromMillis(5_000)
    const a = entry({ id: 'a', createdAt: t, addedBy: 'alice' })
    const b = entry({ id: 'b', createdAt: t, addedBy: 'bob' })
    expect(findDuplicates([b, a])[0]?.keep).toBe('a')
    expect(findDuplicates([a, b])[0]?.keep).toBe('a')
  })

  it('does not merge two entries from the same person', () => {
    expect(findDuplicates([entry({ id: 'a' }), entry({ id: 'b' })])).toEqual([])
  })

  it('matches case, plurals and spacing, but not different descriptors', () => {
    const a = entry({ id: 'a', displayText: 'Eggs' })
    const b = entry({ id: 'b', displayText: ' egg ', addedBy: 'bob' })
    const c = entry({ id: 'c', displayText: 'organic eggs', addedBy: 'bob' })
    const found = findDuplicates([a, b, c])
    expect(found).toHaveLength(1)
    expect(found[0]?.drop).toEqual(['b'])
  })

  it('does not merge across stores', () => {
    const a = entry({ id: 'a', storeId: 's1' })
    const b = entry({ id: 'b', storeId: 's2', addedBy: 'bob' })
    const c = entry({ id: 'c', storeId: null, addedBy: 'bob' })
    expect(findDuplicates([a, b, c])).toEqual([])
  })

  it('ignores checked and deleted entries', () => {
    const a = entry({ id: 'a' })
    const checked = entry({ id: 'b', addedBy: 'bob', checked: true })
    const gone = entry({ id: 'c', addedBy: 'bob', deletedAt: Timestamp.fromMillis(9_000) })
    expect(findDuplicates([a, checked, gone])).toEqual([])
  })

  it('merges three entries into one', () => {
    const a = entry({ id: 'a', quantity: '2', addedBy: 'alice' })
    const b = entry({ id: 'b', quantity: '1', addedBy: 'bob' })
    const c = entry({ id: 'c', quantity: '3', addedBy: 'bob' })
    expect(findDuplicates([a, b, c])).toEqual([
      { keep: 'a', drop: ['b', 'c'], quantity: '2 + 1 + 3' },
    ])
  })

  it('leaves the group alone when the combined quantity would not fit', () => {
    const a = entry({ id: 'a', quantity: '12 large bottles' })
    const b = entry({ id: 'b', quantity: '12 small bottles', addedBy: 'bob' })
    expect(findDuplicates([a, b])).toEqual([])
  })
})

describe('findOpenSame', () => {
  it('finds the oldest open entry with the same name in any store', () => {
    const old = entry({ id: 'a', displayText: 'Milk', storeId: 's1' })
    const newer = entry({ id: 'b', displayText: 'milk', storeId: 's2' })
    expect(findOpenSame([newer, old], 'milks')?.id).toBe('a')
  })
  it('ignores checked and deleted entries and other names', () => {
    const done = entry({ id: 'a', checked: true })
    const gone = entry({ id: 'b', deletedAt: Timestamp.fromMillis(1) })
    const other = entry({ id: 'c', displayText: 'eggs' })
    expect(findOpenSame([done, gone, other], 'milk')).toBeNull()
  })
})
