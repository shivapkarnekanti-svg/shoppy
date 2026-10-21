import { expect, it } from 'vitest'
import { diffMembers } from './newMembers'

const ada = { id: 'a', name: 'Ada' }
const bo = { id: 'b', name: 'Bo' }
const me = { id: 'me', name: 'Me' }

it('treats everyone as known the first time', () => {
  expect(diffMembers(null, [me, ada], 'me')).toEqual({ fresh: [], nextSeen: ['me', 'a'] })
})

it('reports members that were not seen before, never the admin', () => {
  expect(diffMembers(['me', 'a'], [me, ada, bo], 'me').fresh).toEqual([bo])
  expect(diffMembers(['a'], [me, ada], 'me').fresh).toEqual([])
})

it('keeps the old seen list until the admin looks', () => {
  expect(diffMembers(['me'], [me, ada], 'me').nextSeen).toEqual(['me'])
})
