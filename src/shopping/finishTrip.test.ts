import { expect, it } from 'vitest'
import { planTrip } from './finishTrip'

const cart = [{ id: 'eggs' }, { id: 'cheese' }]
const left = [
  { id: 'palak', storeId: 's1' },
  { id: 'milk', storeId: 's1' },
  { id: 'oil', storeId: 's1' },
]

it('clears the cart and keeps every unbought item when nothing is chosen', () => {
  const plan = planTrip(cart, left, {}, {})
  expect(plan).toEqual({ deleteIds: ['eggs', 'cheese'], moves: [], cleared: 2 })
})

it('soft-deletes removed items and moves the others', () => {
  const plan = planTrip(
    cart,
    left,
    { palak: 'move', milk: 'remove', oil: 'keep' },
    { palak: 's2', oil: 's2' },
  )
  expect(plan.deleteIds).toEqual(['eggs', 'cheese', 'milk'])
  expect(plan.moves).toEqual([{ id: 'palak', to: 's2' }])
  expect(plan.cleared).toBe(2)
})

it('treats a move with no target, or to the same store, as keep', () => {
  expect(planTrip(cart, left, { palak: 'move' }, {}).moves).toEqual([])
  expect(planTrip(cart, left, { palak: 'move' }, { palak: 's1' }).moves).toEqual([])
})

it('sends each moved item to its own target store', () => {
  const plan = planTrip(
    cart,
    left,
    { palak: 'move', milk: 'move', oil: 'move' },
    { palak: 's2', milk: 's3' },
  )
  expect(plan.moves).toEqual([
    { id: 'palak', to: 's2' },
    { id: 'milk', to: 's3' },
  ])
})

it('stamps each repeating item bought, once, and leaves the others out', () => {
  const bought = [
    { id: 'e1', itemId: 'milk' },
    { id: 'e2', itemId: 'milk' },
    { id: 'e3', itemId: 'eggs' },
    { id: 'e4', itemId: null },
    { id: 'e5' },
  ]
  const plan = planTrip(bought, [], {}, {}, new Set(['milk']))
  expect(plan.stampItemIds).toEqual(['milk'])
  expect(planTrip(bought, [], {}, {}).stampItemIds).toBeUndefined()
})
