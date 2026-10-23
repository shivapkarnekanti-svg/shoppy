import { describe, expect, it } from 'vitest'
import { scaleText } from './sets'

describe('scaleText', () => {
  it('multiplies numbers, with units and fractions', () => {
    expect(scaleText('2 tomato\n1 kg toor dal\n1/2 kg rice\n1.5 l milk', 2)).toBe(
      '4 tomato\n2 kg toor dal\n1 kg rice\n3 l milk',
    )
    expect(scaleText('3 onion', 3)).toBe('9 onion')
  })

  it('gives a line with no quantity the factor', () => {
    expect(scaleText('sambar powder', 2)).toBe('2 sambar powder')
  })

  it('keeps a quantity it cannot read and adds x2', () => {
    expect(scaleText('a dozen eggs', 2)).toBe('a dozen eggs x2')
  })

  it('keeps the @store at the end and leaves blank lines and headings alone', () => {
    expect(scaleText('2 tomato @indian\n\n@costco\nMarket:\nmilk @costco', 2)).toBe(
      '4 tomato @indian\n\n@costco\nMarket:\n2 milk @costco',
    )
    expect(scaleText('a dozen eggs @costco', 2)).toBe('a dozen eggs x2 @costco')
  })

  it('returns the text unchanged for x1', () => {
    expect(scaleText('2 tomato', 1)).toBe('2 tomato')
  })
})
