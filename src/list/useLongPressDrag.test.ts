import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  autoScrollStep,
  dropIndex,
  dropSide,
  EDGE_PX,
  LONG_PRESS_MS,
  MAX_SCROLL_STEP,
  movedStoreOrders,
  PressTracker,
} from './useLongPressDrag'

describe('PressTracker', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('fires the hold after 400 ms', () => {
    const hold = vi.fn()
    const t = new PressTracker(hold)
    t.down(10, 10)
    vi.advanceTimersByTime(LONG_PRESS_MS - 1)
    expect(hold).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(hold).toHaveBeenCalledTimes(1)
    expect(t.up()).toBe(true)
  })

  it('tolerates up to 8 px of movement', () => {
    const hold = vi.fn()
    const t = new PressTracker(hold)
    t.down(0, 0)
    expect(t.move(8, 0)).toBe(false)
    expect(t.move(5, 6)).toBe(false)
    vi.advanceTimersByTime(LONG_PRESS_MS)
    expect(hold).toHaveBeenCalledTimes(1)
  })

  it('cancels as a scroll when moved more than 8 px before the hold', () => {
    const hold = vi.fn()
    const t = new PressTracker(hold)
    t.down(0, 0)
    expect(t.move(0, 20)).toBe(true)
    vi.advanceTimersByTime(LONG_PRESS_MS * 2)
    expect(hold).not.toHaveBeenCalled()
    expect(t.pending).toBe(false)
  })

  it('a short tap never holds', () => {
    const hold = vi.fn()
    const t = new PressTracker(hold)
    t.down(0, 0)
    vi.advanceTimersByTime(100)
    expect(t.up()).toBe(false)
    vi.advanceTimersByTime(LONG_PRESS_MS)
    expect(hold).not.toHaveBeenCalled()
  })

  it('cancel stops the timer, and a new press restarts it', () => {
    const hold = vi.fn()
    const t = new PressTracker(hold)
    t.down(0, 0)
    t.cancel()
    vi.advanceTimersByTime(LONG_PRESS_MS)
    expect(hold).not.toHaveBeenCalled()
    t.down(0, 0)
    vi.advanceTimersByTime(LONG_PRESS_MS)
    expect(hold).toHaveBeenCalledTimes(1)
  })

  it('ignores movement after the hold has completed', () => {
    const t = new PressTracker(() => {})
    t.down(0, 0)
    vi.advanceTimersByTime(LONG_PRESS_MS)
    expect(t.move(200, 200)).toBe(false)
  })
})

describe('autoScrollStep', () => {
  it('is 0 away from the edges', () => {
    expect(autoScrollStep(300, 0, 600)).toBe(0)
    expect(autoScrollStep(EDGE_PX, 0, 600)).toBe(0)
    expect(autoScrollStep(600 - EDGE_PX, 0, 600)).toBe(0)
  })

  it('scrolls towards the start near the start edge, faster the closer', () => {
    const near = autoScrollStep(40, 0, 600)
    const at = autoScrollStep(0, 0, 600)
    expect(near).toBeLessThan(0)
    expect(at).toBe(-MAX_SCROLL_STEP)
    expect(at).toBeLessThan(near)
  })

  it('scrolls towards the end near the end edge and caps at the max step', () => {
    expect(autoScrollStep(580, 0, 600)).toBeGreaterThan(0)
    expect(autoScrollStep(600, 0, 600)).toBe(MAX_SCROLL_STEP)
    expect(autoScrollStep(900, 0, 600)).toBe(MAX_SCROLL_STEP)
  })

  it('respects an offset scroll area', () => {
    expect(autoScrollStep(110, 100, 500)).toBeLessThan(0)
    expect(autoScrollStep(300, 100, 500)).toBe(0)
  })
})

describe('movedStoreOrders', () => {
  const stores = [
    { id: 'a', sortOrder: 0 },
    { id: 'b', sortOrder: 1 },
    { id: 'c', sortOrder: 2 },
    { id: 'd', sortOrder: 3 },
  ]

  it('moves a card to the front and shifts the others', () => {
    const { changes, undo } = movedStoreOrders(stores, 'c', 0)
    expect(changes).toEqual([
      { id: 'c', sortOrder: 0 },
      { id: 'a', sortOrder: 1 },
      { id: 'b', sortOrder: 2 },
    ])
    expect(undo).toEqual([
      { id: 'c', sortOrder: 2 },
      { id: 'a', sortOrder: 0 },
      { id: 'b', sortOrder: 1 },
    ])
  })

  it('moves a card to the end', () => {
    const { changes } = movedStoreOrders(stores, 'a', 3)
    expect(changes.map((c) => c.id)).toEqual(['b', 'c', 'd', 'a'])
    expect(changes.map((c) => c.sortOrder)).toEqual([0, 1, 2, 3])
  })

  it('changes nothing when dropped in place or clamped to the same spot', () => {
    expect(movedStoreOrders(stores, 'b', 1).changes).toEqual([])
    expect(movedStoreOrders(stores, 'd', 99).changes).toEqual([])
    expect(movedStoreOrders(stores, 'zzz', 0).changes).toEqual([])
  })

  it('leaves archived stores untouched by reusing only the active stores sortOrder values', () => {
    // Archived store 'x' holds sortOrder 1 and is not in the list passed in.
    const active = [
      { id: 'a', sortOrder: 0 },
      { id: 'b', sortOrder: 2 },
      { id: 'c', sortOrder: 5 },
    ]
    const { changes } = movedStoreOrders(active, 'c', 0)
    expect(changes).toEqual([
      { id: 'c', sortOrder: 0 },
      { id: 'a', sortOrder: 2 },
      { id: 'b', sortOrder: 5 },
    ])
    expect(changes.some((c) => c.id === 'x')).toBe(false)
    expect(changes.every((c) => c.sortOrder !== 1)).toBe(true)
  })

  it('falls back to 0..n-1 when sortOrder values are tied', () => {
    const tied = [
      { id: 'a', sortOrder: 1 },
      { id: 'b', sortOrder: 1 },
    ]
    const { changes } = movedStoreOrders(tied, 'b', 0)
    expect(changes).toEqual([{ id: 'b', sortOrder: 0 }])
  })
})

describe('dropSide and dropIndex', () => {
  it('splits a row in two halves', () => {
    expect(dropSide(110, 100, 40)).toBe('before')
    expect(dropSide(130, 100, 40)).toBe('after')
  })

  it('finds where a row dropped before or after a target lands', () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    expect(dropIndex(rows, 'b', 'before')).toBe(1)
    expect(dropIndex(rows, 'b', 'after')).toBe(2)
    expect(dropIndex(rows, 'zzz', 'before')).toBe(3)
  })
})
