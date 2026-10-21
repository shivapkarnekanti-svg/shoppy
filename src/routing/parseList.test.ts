import { describe, expect, it } from 'vitest'
import { looksLikeList, markOnList, MAX_LIST_ITEMS, parseList } from './parseList'

const stores = [
  { id: 'costco', name: 'Costco', sortOrder: 0 },
  { id: 'indian', name: 'Indian Store', sortOrder: 1 },
  { id: 'joes', name: "Trader Joe's", sortOrder: 2 },
]

const view = (text: string) =>
  parseList(text, stores).rows.map((r) => [r.text, r.quantity, r.storeId] as const)

describe('parseList', () => {
  it('applies store headers to the lines under them', () => {
    expect(view('Costco:\n2 milk\npalak\nIndian store:\n1 kg atta')).toEqual([
      ['milk', '2', 'costco'],
      ['palak', '', 'costco'],
      ['atta', '1 kg', 'indian'],
    ])
  })

  it('treats "@store" alone on a line as a header, and a per-item @store wins', () => {
    expect(view('@costco\nmilk\neggs @indian')).toEqual([
      ['milk', '', 'costco'],
      ['eggs', '', 'indian'],
    ])
  })

  it('leaves an unknown header or @xyz without a store', () => {
    expect(view('Aldi:\nmilk')).toEqual([['milk', '', null]])
    expect(view('Costco:\nmilk @zzz')).toEqual([['milk', '', null]])
  })

  it('strips list markers and Markdown', () => {
    expect(view('- [ ] milk\n1) eggs\n* [x] **bread**\n• `rice`\n☐ dal\n✓ oats\n2. tea')).toEqual([
      ['milk', '', null],
      ['eggs', '', null],
      ['bread', '', null],
      ['rice', '', null],
      ['dal', '', null],
      ['oats', '', null],
      ['tea', '', null],
    ])
  })

  it('skips code fences and handles a bold header', () => {
    expect(view('```\n**Costco:**\nmilk\n```')).toEqual([['milk', '', 'costco']])
  })

  it('splits on commas and semicolons but not between digits', () => {
    expect(view('milk, eggs; 2 atta @indian')).toEqual([
      ['milk', '', null],
      ['eggs', '', null],
      ['atta', '2', 'indian'],
    ])
    expect(view('1,5 kg rice')).toEqual([['1,5 kg rice', '', null]])
  })

  it('drops empty pieces and blank lines', () => {
    expect(view('\n milk ,, \n\n ; eggs,\r\n')).toEqual([
      ['milk', '', null],
      ['eggs', '', null],
    ])
  })

  it('collapses duplicates inside the paste', () => {
    expect(view('milk\nMilk\nmilks @costco\nmilk @costco')).toEqual([
      ['milk', '', null],
      ['milks', '', 'costco'],
    ])
  })

  it('limits to 30 items and reports the rest', () => {
    const text = Array.from({ length: 31 }, (_, i) => `thing number ${i}`).join('\n')
    const out = parseList(text, stores)
    expect(out.rows).toHaveLength(MAX_LIST_ITEMS)
    expect(out.overflow).toBe(1)
    expect(parseList(text.split('\n').slice(0, 30).join('\n'), stores).overflow).toBe(0)
  })

  it('flags rows over the rules limits instead of dropping them', () => {
    const long = parseList(`${'a'.repeat(81)}\nmilk`, stores).rows
    expect(long[0]!.error).toMatch(/too long/)
    expect(long[1]!.error).toBeNull()
    const bigQty = parseList(`${'1'.repeat(21)} rice`, stores).rows
    expect(bigQty[0]!.error).toMatch(/Quantity/)
  })
})

describe('looksLikeList', () => {
  it('detects line breaks, commas and semicolons, not a single item', () => {
    expect(looksLikeList('milk\neggs')).toBe(true)
    expect(looksLikeList('milk, eggs')).toBe(true)
    expect(looksLikeList('milk; eggs')).toBe(true)
    expect(looksLikeList('2 atta @indian')).toBe(false)
    expect(looksLikeList('1,5 kg rice')).toBe(false)
  })
})

describe('markOnList', () => {
  it('flags the same item at the same store only', () => {
    const rows = parseList('milk @costco\nmilk @indian\neggs', stores).rows
    const out = markOnList(rows, [
      { displayText: 'Milks', storeId: 'costco' },
      { displayText: 'eggs', storeId: 'indian' },
    ])
    expect(out.map((r) => r.onList)).toEqual([true, false, false])
  })
})
