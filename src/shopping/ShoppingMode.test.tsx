import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Timestamp } from 'firebase/firestore'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Actor } from '../data/actions'
import type { WithId } from '../data/group'
import type { Entry, Store } from '../data/types'

const actions = vi.hoisted(() => ({
  setChecked: vi.fn(),
  setDeleted: vi.fn(),
  writeTrip: vi.fn(),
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

const indian: WithId<Store> = { ...store, id: 's2', name: 'Indian store', sortOrder: 1 }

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
      stores={[store, indian]}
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

it('lists only this store’s unchecked items, with checked ones under "In cart · N"', () => {
  mount()
  const toBuy = within(screen.getByRole('list', { name: /To buy/ }))
  expect(toBuy.getByRole('checkbox', { name: 'milk' })).toBeTruthy()
  expect(toBuy.getByRole('checkbox', { name: 'eggs' })).toBeTruthy()
  expect(screen.queryByRole('checkbox', { name: 'bread' })).toBeNull()
  expect(toBuy.queryByRole('checkbox', { name: 'cheese' })).toBeNull()
  const cart = within(screen.getByRole('region', { name: 'In cart · 1' }))
  expect((cart.getByRole('checkbox', { name: 'cheese' }) as HTMLInputElement).checked).toBe(true)
  expect(screen.getByText('1 of 3 in cart')).toBeTruthy()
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

it('"Done shopping" opens the finish sheet, and "Keep shopping" closes it without writing', () => {
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'Done shopping' }))
  const sheet = screen.getByRole('dialog', { name: 'Finish Costco trip?' })
  expect(within(sheet).getByText(/1 item in cart will be cleared/)).toBeTruthy()
  expect(within(sheet).getByText(/2 items not bought/)).toBeTruthy()
  fireEvent.click(within(sheet).getByRole('button', { name: 'Keep shopping' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(actions.writeTrip).not.toHaveBeenCalled()
  expect(onBack).not.toHaveBeenCalled()
})

it('Escape closes the finish sheet', () => {
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'Done shopping' }))
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('"Finish trip" keeps the unbought items by default, writes one batch, and Undo reverses it', () => {
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'Done shopping' }))
  fireEvent.click(screen.getByRole('button', { name: 'Finish trip' }))
  expect(actions.writeTrip).toHaveBeenCalledOnce()
  const trip = { deleteIds: ['cheese'], moves: [], cleared: 1, removed: 0 }
  expect(actions.writeTrip).toHaveBeenCalledWith(actor, trip, false)
  expect(onBack).toHaveBeenCalledOnce()
  const [text, undo] = showUndo.mock.calls[0] as [string, () => void]
  expect(text).toBe('Cleared 1 item')
  undo()
  expect(actions.writeTrip).toHaveBeenLastCalledWith(actor, trip, true)
})

it('moves or removes unbought items as chosen, all in the same batch', () => {
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'Done shopping' }))
  const sheet = within(screen.getByRole('dialog'))
  const milk = within(sheet.getByRole('group', { name: 'milk' }))
  const eggs = within(sheet.getByRole('group', { name: 'eggs' }))
  fireEvent.click(milk.getByRole('radio', { name: 'Move to Indian store' }))
  fireEvent.click(eggs.getByRole('radio', { name: 'Remove' }))
  fireEvent.click(sheet.getByRole('button', { name: 'Finish trip' }))
  const trip = {
    deleteIds: ['cheese', 'eggs'],
    moves: [{ id: 'milk', from: 's1', to: 's2' }],
    cleared: 1,
    removed: 1,
  }
  expect(actions.writeTrip).toHaveBeenCalledOnce()
  expect(actions.writeTrip).toHaveBeenCalledWith(actor, trip, false)
  const [text, undo] = showUndo.mock.calls[0] as [string, () => void]
  expect(text).toBe('Cleared 1 item · moved 1 · removed 1')
  undo()
  expect(actions.writeTrip).toHaveBeenLastCalledWith(actor, trip, true)
})

it('shows a banner when another member adds to this store while you shop', () => {
  const view = mount()
  expect(screen.queryByText(/added/)).toBeNull()
  const mine = {
    ...entries[0],
    id: 'mine',
    addedBy: 'u1',
    createdAt: Timestamp.now(),
  } as WithId<Entry>
  const theirs = {
    ...entries[0],
    id: 'olive',
    displayText: 'Olive oil',
    addedBy: 'u2',
    addedByName: 'John',
    createdAt: Timestamp.now(),
  } as WithId<Entry>
  view.rerender(
    <ShoppingMode
      actor={actor}
      store={store}
      entries={[...entries, mine, theirs]}
      stores={[store, indian]}
      onBack={onBack}
      showUndo={showUndo}
      syncing={false}
    />,
  )
  expect(screen.getByText('John added Olive oil to Costco · just now')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(screen.queryByText(/John added/)).toBeNull()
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
