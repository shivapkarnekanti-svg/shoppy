import { expect, it } from 'vitest'
import { planTrip, tripSummary } from './finishTrip'

const cart = [{ id: 'eggs' }, { id: 'cheese' }]
const left = [
  { id: 'palak', storeId: 's1' },
  { id: 'milk', storeId: 's1' },
  { id: 'oil', storeId: 's1' },
]

it('clears the cart and keeps every unbought item when nothing is chosen', () => {
  const plan = planTrip(cart, left, {}, 's2')
  expect(plan).toEqual({ deleteIds: ['eggs', 'cheese'], moves: [], cleared: 2, removed: 0 })
})

it('soft-deletes removed items and moves the others, remembering where they came from', () => {
  const plan = planTrip(cart, left, { palak: 'move', milk: 'remove', oil: 'keep' }, 's2')
  expect(plan.deleteIds).toEqual(['eggs', 'cheese', 'milk'])
  expect(plan.moves).toEqual([{ id: 'palak', from: 's1', to: 's2' }])
  expect(plan).toMatchObject({ cleared: 2, removed: 1 })
})

it('treats a move with no target, or to the same store, as keep', () => {
  expect(planTrip(cart, left, { palak: 'move' }, null).moves).toEqual([])
  expect(planTrip(cart, left, { palak: 'move' }, 's1').moves).toEqual([])
})

it('reads back as a short Undo message', () => {
  expect(tripSummary(planTrip([{ id: 'a' }], [], {}, null))).toBe('Cleared 1 item')
  const plan = planTrip(cart, left, { palak: 'move', milk: 'remove' }, 's2')
  expect(tripSummary(plan)).toBe('Cleared 2 items · moved 1 · removed 1')
})
