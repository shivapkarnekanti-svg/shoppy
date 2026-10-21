import { expect, it } from 'vitest'
import type { WithId } from '../data/group'
import type { Store } from '../data/types'
import { buildAiPrompt } from './aiPrompt'

const store = (name: string, sortOrder: number, archived = false) =>
  ({ id: name, name, sortOrder, archived }) as unknown as WithId<Store>

it('names the stores in family order and uses the first as the example', () => {
  const p = buildAiPrompt([store('Costco', 2), store('Indian Grocery', 1)])
  expect(p).toContain('Use only these stores: Indian Grocery, Costco.')
  expect(p).toContain('for example @Indian Grocery.')
  expect(p).toContain('quantity item @store')
})

it('leaves the store sentences out when there are no stores', () => {
  const p = buildAiPrompt([])
  expect(p).not.toContain('@')
  expect(p).not.toContain('stores')
  expect(p).toContain('quantity item\n')
  expect(p.endsWith('Now wait for me to tell you what I need.')).toBe(true)
})

it('leaves archived stores out', () => {
  const p = buildAiPrompt([store('Old Shop', 0, true), store('Aldi', 1)])
  expect(p).not.toContain('Old Shop')
  expect(p).toContain('Aldi')
})

it('keeps odd store names as plain text', () => {
  const name = `Joe's "Best" <b>Mart</b>`
  expect(buildAiPrompt([store(name, 0)])).toContain(name)
})
