import { describe, expect, it } from 'vitest'
import { addQuantities, formatQty, stepQuantity } from './quantity'

describe('formatQty', () => {
  it('adds a × to bare numbers only', () => {
    expect(formatQty('')).toBe('')
    expect(formatQty('2')).toBe('×2')
    expect(formatQty('1.5')).toBe('×1.5')
    expect(formatQty('2 lb')).toBe('2 lb')
    expect(formatQty('a dozen')).toBe('a dozen')
  })
})

describe('addQuantities', () => {
  it('sums whole numbers, with empty as 1', () => {
    expect(addQuantities('', '')).toBe('2')
    expect(addQuantities('2', '1')).toBe('3')
    expect(addQuantities('2', '')).toBe('3')
  })
  it('joins everything else', () => {
    expect(addQuantities('2 lb', '1')).toBe('2 lb + 1')
  })
  it('returns null when too long', () => {
    expect(addQuantities('2 pounds of rice', '3 pounds of rice')).toBeNull()
  })
})

describe('stepQuantity', () => {
  it('steps whole numbers and keeps units', () => {
    expect(stepQuantity('', 1)).toBe('2')
    expect(stepQuantity('2', 1)).toBe('3')
    expect(stepQuantity('2', -1)).toBe('')
    expect(stepQuantity('3', -1)).toBe('2')
    expect(stepQuantity('2 lb', 1)).toBe('3 lb')
    expect(stepQuantity('2 lb', -1)).toBe('1 lb')
  })
  it('stops at 1 and refuses text it cannot step', () => {
    expect(stepQuantity('', -1)).toBeNull()
    expect(stepQuantity('1', -1)).toBeNull()
    expect(stepQuantity('a dozen', 1)).toBeNull()
    expect(stepQuantity('9'.repeat(20), 1)).toBeNull()
  })
})
