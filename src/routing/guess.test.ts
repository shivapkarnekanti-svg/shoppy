import { describe, expect, it } from 'vitest'
import { guessStore } from './index'

const it_ = (canonicalName: string, store: string | null) => ({
  canonicalName,
  storeIds: store ? [store] : [],
  primaryStoreId: store,
})
const stores = [{ id: 'a' }, { id: 'b' }]

describe('guessStore', () => {
  it('picks the store with the most items sharing a word', () => {
    const items = [it_('moong dal', 'a'), it_('chana dal', 'a'), it_('dal makhani', 'b')]
    expect(guessStore('toor dal', items, stores)).toBe('a')
  })
  it('gives nothing on a tie or no overlap', () => {
    const items = [it_('moong dal', 'a'), it_('urad dal', 'b')]
    expect(guessStore('toor dal', items, stores)).toBeNull()
    expect(guessStore('bread', items, stores)).toBeNull()
  })
  it('ignores archived stores, unfiled items and short words', () => {
    const items = [it_('moong dal', 'gone'), it_('dal', null), it_('ox tail', 'a')]
    expect(guessStore('toor dal', items, stores)).toBeNull()
    expect(guessStore('ox cart', items, stores)).toBeNull()
  })
  it('matches plurals', () => {
    expect(guessStore('red onions', [it_('onion', 'b')], stores)).toBe('b')
  })
})
