import { expect, it } from 'vitest'
import { needsAi } from './needsAi'

const typed = { spoken: false, exact: false }

it('treats request-like text as needing the AI', () => {
  expect(needsAi('sambar for 6', typed)).toBe(true)
  expect(needsAi('things for breakfast', typed)).toBe(true)
  expect(needsAi('breakfast for two', typed)).toBe(true)
  expect(needsAi('chicken curry recipe', typed)).toBe(true)
  expect(needsAi('Recipe', typed)).toBe(true)
  expect(needsAi('make pancakes', typed)).toBe(true)
  expect(needsAi('basmati rice 5 kg', typed)).toBe(true)
})

it('matches request words as whole words only', () => {
  expect(needsAi('formula', typed)).toBe(false)
  expect(needsAi('maker', typed)).toBe(false)
  expect(needsAi('forest', typed)).toBe(false)
})

it('leaves lists and plain items alone', () => {
  expect(needsAi('milk', typed)).toBe(false)
  expect(needsAi('2 milk', typed)).toBe(false)
  expect(needsAi('rice, dal, ghee for diwali', typed)).toBe(false)
  expect(needsAi('milk; eggs for me', typed)).toBe(false)
  expect(needsAi('milk\neggs for me', typed)).toBe(false)
  expect(needsAi('   ', typed)).toBe(false)
})

it('sends spoken text only when it matched no known item exactly', () => {
  expect(needsAi('panir', { spoken: true, exact: false })).toBe(true)
  expect(needsAi('milk', { spoken: true, exact: true })).toBe(false)
  expect(needsAi('panir', { spoken: false, exact: false })).toBe(false)
})
