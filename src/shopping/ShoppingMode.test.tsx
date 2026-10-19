import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Timestamp } from 'firebase/firestore'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Actor } from '../data/actions'
import type { WithId } from '../data/group'
import type { Entry, Store } from '../data/types'

const actions = vi.hoisted(() => ({
  setChecked: vi.fn(),
  setDeleted: vi.fn(),
  setManyDeleted: vi.fn(),
}))
vi.mock('../data/actions', () => actions)

import ShoppingMode from './ShoppingMode'

const actor = { uid: 'u1', name: 'Tester' } as unknown as Actor
const store: WithId<Store> = {
  id: 's1',
  name: 'Costco',
  emoji: '🛒',
  color: 'blue',
  sortOrder: 0,
  archived: false,
  addedBy: 'u1',
  createdAt: null,
  updatedAt: null,
  updatedBy: 'u1',
}

let n = 0
function entry(over: Partial<Entry> & { id: string }): WithId<Entry> {
  n += 1
  return {
    itemId: null,
    displayText: over.id,
    storeId: 's1',
    quantity: '',
    note: '',
    addedBy: 'u1',
    addedByName: 'Tester',
    createdAt: Timestamp.fromMillis(1_000 + n),
    updatedAt: null,
    updatedBy: 'u1',
    checked: false,
    checkedBy: null,
    checkedAt: null,
    deletedAt: null,
    ...over,
  }
}

const entries = [
  entry({ id: 'milk', quantity: '2' }),
  entry({ id: 'eggs' }),
  entry({ id: 'bread', storeId: 's2' }),
  entry({ id: 'cheese', checked: true, checkedAt: Timestamp.fromMillis(5_000) }),
]

const showUndo = vi.fn()
const onBack = vi.fn()
const mount = (list = entries) =>
  render(
    <ShoppingMode
      actor={actor}
      store={store}
      entries={list}
      onBack={onBack}
      showUndo={showUndo}
      syncing={false}
    />,
  )

beforeEach(() => vi.clearAllMocks())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('lists only this store’s unchecked items, with checked ones collapsed under "In cart"', () => {
  mount()
  const toBuy = within(screen.getByRole('list', { name: /To buy/ }))
  expect(toBuy.getByRole('checkbox', { name: 'milk' })).toBeTruthy()
  expect(toBuy.getByRole('checkbox', { name: 'eggs' })).toBeTruthy()
  expect(screen.queryByRole('checkbox', { name: 'bread' })).toBeNull()
  expect(toBuy.queryByRole('checkbox', { name: 'cheese' })).toBeNull()
  const cart = screen.getByText(/In cart \(1\)/).closest('details')
  expect(cart?.open).toBe(false)
  expect(
    within(cart as HTMLElement).getByRole('checkbox', { name: 'cheese', hidden: true }),
  ).toBeTruthy()
})

it('checking an item writes it and offers an Undo that unchecks it', () => {
  mount()
  fireEvent.click(screen.getByRole('checkbox', { name: 'milk' }))
  expect(actions.setChecked).toHaveBeenCalledWith(actor, 'milk', true)
  expect(showUndo).toHaveBeenCalledOnce()
  const [text, undo] = showUndo.mock.calls[0] as [string, () => void]
  expect(text).toBe('Checked “milk”')
  undo()
  expect(actions.setChecked).toHaveBeenLastCalledWith(actor, 'milk', false)
})

it('deleting an item soft-deletes it and offers Undo', () => {
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'Delete eggs' }))
  expect(actions.setDeleted).toHaveBeenCalledWith(actor, 'eggs', true)
  const [, undo] = showUndo.mock.calls[0] as [string, () => void]
  undo()
  expect(actions.setDeleted).toHaveBeenLastCalledWith(actor, 'eggs', false)
})

it('"Done shopping" clears what is in the cart, can be undone, and goes back to the list', () => {
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'Done shopping' }))
  expect(actions.setManyDeleted).toHaveBeenCalledWith(actor, ['cheese'], true)
  expect(onBack).toHaveBeenCalledOnce()
  const [text, undo] = showUndo.mock.calls[0] as [string, () => void]
  expect(text).toBe('Cleared 1 item')
  undo()
  expect(actions.setManyDeleted).toHaveBeenLastCalledWith(actor, ['cheese'], false)
})

it('disables "Done shopping" when nothing is in the cart, and shows an empty state', () => {
  mount([entry({ id: 'bread', storeId: 's2' })])
  const done = screen.getByRole('button', { name: 'Done shopping' }) as HTMLButtonElement
  expect(done.disabled).toBe(true)
  expect(screen.getByText(/Nothing to buy at Costco/)).toBeTruthy()
})

it('keeps the screen awake while open and lets go when it closes', async () => {
  const release = vi.fn().mockResolvedValue(undefined)
  const request = vi.fn().mockResolvedValue({ release })
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { wakeLock: { request } }))
  const view = mount()
  await vi.waitFor(() => expect(request).toHaveBeenCalledWith('screen'))
  view.unmount()
  await vi.waitFor(() => expect(release).toHaveBeenCalledOnce())
})

it('does not fail where the Wake Lock API is missing', () => {
  expect(() => mount()).not.toThrow()
})
