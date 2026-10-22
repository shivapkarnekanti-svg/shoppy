import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Timestamp } from 'firebase/firestore'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Actor } from '../data/actions'
import type { WithId } from '../data/group'
import type { Entry, Store } from '../data/types'

const actions = vi.hoisted(() => ({
  setChecked: vi.fn(),
  writeTrip: vi.fn(),
  setStoreOrders: vi.fn(),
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

const third: WithId<Store> = { ...store, id: 's3', name: 'Third store', sortOrder: 2 }

const onBack = vi.fn()
const onFinished = vi.fn()
const mount = (list = entries, stores = [store, indian]) =>
  render(
    <ShoppingMode
      actor={actor}
      store={store}
      entries={list}
      stores={stores}
      onBack={onBack}
      onFinished={onFinished}
      syncing={false}
    />,
  )

beforeEach(() => {
  vi.clearAllMocks()
  // Reduced motion: sheets close at once and rows leave without a delay.
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('lists this store’s items in one list, checked ones in place', () => {
  mount()
  const list = within(screen.getByRole('list', { name: /To buy/ }))
  expect(list.getAllByRole('checkbox').map((c) => c.getAttribute('aria-label'))).toEqual([
    'milk',
    'eggs',
    'cheese',
  ])
  expect(screen.queryByRole('checkbox', { name: 'bread' })).toBeNull()
  expect((list.getByRole('checkbox', { name: 'cheese' }) as HTMLInputElement).checked).toBe(true)
  expect(screen.getByText('1 of 3 in cart')).toBeTruthy()
})

it('checking an item writes it and keeps its place', () => {
  mount()
  fireEvent.click(screen.getByRole('checkbox', { name: 'milk' }))
  expect(actions.setChecked).toHaveBeenCalledWith(actor, 'milk', true)
})

it('has no delete button on a row', () => {
  mount()
  expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull()
})

it('shows a quantity on the right as ×2', () => {
  mount()
  expect(screen.getByText('×2')).toBeTruthy()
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

it('"Finish trip" keeps the unbought items by default, and writes one batch', () => {
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'Done shopping' }))
  fireEvent.click(screen.getByRole('button', { name: 'Finish trip' }))
  expect(actions.writeTrip).toHaveBeenCalledOnce()
  const trip = { deleteIds: ['cheese'], moves: [], cleared: 1 }
  expect(actions.writeTrip).toHaveBeenCalledWith(actor, trip)
  expect(onBack).toHaveBeenCalledOnce()
})

it('"Finish trip" sends the shopped store to the back of the card row', () => {
  mount(entries, [store, indian, third])
  fireEvent.click(screen.getByRole('button', { name: 'Done shopping' }))
  fireEvent.click(screen.getByRole('button', { name: 'Finish trip' }))
  expect(actions.setStoreOrders).toHaveBeenCalledWith(actor, [
    { id: 's2', sortOrder: 0 },
    { id: 's3', sortOrder: 1 },
    { id: 's1', sortOrder: 2 },
  ])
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
    moves: [{ id: 'milk', to: 's2' }],
    cleared: 1,
  }
  expect(actions.writeTrip).toHaveBeenCalledOnce()
  expect(actions.writeTrip).toHaveBeenCalledWith(actor, trip)
})

it('"Finish trip" reports what was cleared, moved and removed', () => {
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'Done shopping' }))
  const sheet = within(screen.getByRole('dialog'))
  const milk = within(sheet.getByRole('group', { name: 'milk' }))
  fireEvent.click(milk.getByRole('radio', { name: 'Move to Indian store' }))
  fireEvent.click(
    within(sheet.getByRole('group', { name: 'eggs' })).getByRole('radio', { name: 'Remove' }),
  )
  fireEvent.click(sheet.getByRole('button', { name: 'Finish trip' }))
  expect(onFinished).toHaveBeenCalledWith({
    storeName: 'Costco',
    cleared: 1,
    moved: 1,
    removed: 1,
  })
})

it('with several other stores, each moved item gets its own store chips', () => {
  mount(entries, [store, indian, third])
  fireEvent.click(screen.getByRole('button', { name: 'Done shopping' }))
  const sheet = within(screen.getByRole('dialog'))
  expect(sheet.queryByRole('combobox')).toBeNull()
  const milk = within(sheet.getByRole('group', { name: 'milk' }))
  const eggs = within(sheet.getByRole('group', { name: 'eggs' }))
  fireEvent.click(milk.getByRole('radio', { name: 'Move' }))
  fireEvent.click(eggs.getByRole('radio', { name: 'Move' }))
  const milkTo = within(milk.getByRole('radiogroup', { name: 'Move milk to' }))
  // The first other store is the default; milk is changed, eggs is left alone.
  expect((milkTo.getByRole('radio', { name: /Indian store/ }) as HTMLInputElement).checked).toBe(
    true,
  )
  fireEvent.click(milkTo.getByRole('radio', { name: /Third store/ }))
  fireEvent.click(sheet.getByRole('button', { name: 'Finish trip' }))
  expect(actions.writeTrip).toHaveBeenCalledWith(actor, {
    deleteIds: ['cheese'],
    moves: [
      { id: 'milk', to: 's3' },
      { id: 'eggs', to: 's2' },
    ],
    cleared: 1,
  })
})

it('batches items other members add together into one banner', () => {
  const view = mount()
  const add = (id: string, who: string) =>
    ({
      ...entries[0],
      id,
      displayText: id,
      addedBy: who === 'John' ? 'u2' : 'u3',
      addedByName: who,
      createdAt: Timestamp.fromMillis(Date.now() + 500), // after mount even on a slow machine
    }) as WithId<Entry>
  view.rerender(
    <ShoppingMode
      actor={actor}
      store={store}
      entries={[...entries, add('a', 'John'), add('b', 'John'), add('c', 'Ravi')]}
      stores={[store, indian]}
      onBack={onBack}
      syncing={false}
    />,
  )
  expect(screen.getByText('John and Ravi added 3 items')).toBeTruthy()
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
      syncing={false}
    />,
  )
  expect(screen.getByText('John added Olive oil to Costco · just now')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(screen.queryByText(/John added/)).toBeNull()
})

it('shows an empty state when this store has nothing', () => {
  mount([entry({ id: 'bread', storeId: 's2' })])
  expect(screen.getByText(/Nothing to buy at Costco/)).toBeTruthy()
})

it('keeps "Done shopping" enabled with nothing ticked; finishing writes no trip but still reorders', () => {
  mount([entry({ id: 'milk' })], [store, indian, third])
  const done = screen.getByRole('button', { name: 'Done shopping' }) as HTMLButtonElement
  expect(done.disabled).toBe(false)
  fireEvent.click(done)
  expect(screen.queryByRole('button', { name: 'Finish trip' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Done' }))
  expect(actions.writeTrip).not.toHaveBeenCalled()
  expect(actions.setStoreOrders).toHaveBeenCalledOnce()
  expect(onBack).toHaveBeenCalledOnce()
})

it('offers a "Keep screen on" switch that remembers its state', () => {
  const request = vi.fn().mockResolvedValue({ release: vi.fn() })
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { wakeLock: { request } }))
  mount()
  const toggle = screen.getByRole('switch', { name: 'Keep screen on' }) as HTMLInputElement
  expect(toggle.checked).toBe(true)
  fireEvent.click(toggle)
  expect(toggle.checked).toBe(false)
  expect(localStorage.getItem('shoppy.screenOn')).toBe('off')
  localStorage.removeItem('shoppy.screenOn')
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

it('shows "Any store" items below the store’s own, outside the leftovers, and clears ticked ones', () => {
  mount([
    ...entries,
    entry({ id: 'soap', storeId: null }),
    entry({ id: 'tape', storeId: null, checked: true, checkedAt: Timestamp.fromMillis(6_000) }),
  ])
  const any = screen.getByRole('region', { name: /Any store/ })
  expect(
    within(any)
      .getAllByRole('checkbox')
      .map((c) => c.getAttribute('aria-label')),
  ).toEqual(['soap', 'tape'])
  fireEvent.click(within(any).getByRole('checkbox', { name: 'soap' }))
  expect(actions.setChecked).toHaveBeenCalledWith(actor, 'soap', true)
  fireEvent.click(screen.getByRole('button', { name: 'Done shopping' }))
  const sheet = screen.getByRole('dialog', { name: 'Finish Costco trip?' })
  expect(within(sheet).getByText(/2 items in cart will be cleared/)).toBeTruthy()
  expect(within(sheet).getByText(/2 items not bought/)).toBeTruthy()
  fireEvent.click(within(sheet).getByRole('button', { name: 'Finish trip' }))
  expect(actions.writeTrip.mock.calls[0]?.[1].deleteIds.sort()).toEqual(['cheese', 'tape'])
})

it('the check keeps its short name and describes itself with the quantity and note', () => {
  mount([entry({ id: 'oats', quantity: '3', note: 'rolled' })])
  const box = screen.getByRole('checkbox', { name: 'oats' })
  const ids = (box.getAttribute('aria-describedby') ?? '').split(' ')
  expect(ids.map((i) => document.getElementById(i)?.textContent)).toEqual(['×3', 'rolled'])
})
