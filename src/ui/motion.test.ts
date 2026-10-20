import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { usePresence } from './motion'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const keyOf = (s: string) => s
const phases = (r: { current: { key: string; phase: string }[] }) =>
  r.current.map((p) => `${p.key}:${p.phase}`)

it('starts with everything idle', () => {
  const { result } = renderHook(() => usePresence(['a', 'b'], keyOf))
  expect(phases(result)).toEqual(['a:idle', 'b:idle'])
})

it('marks a later key as enter and keeps it entering', () => {
  const { result, rerender } = renderHook(({ items }) => usePresence(items, keyOf), {
    initialProps: { items: ['a'] },
  })
  rerender({ items: ['a', 'b'] })
  expect(phases(result)).toEqual(['a:idle', 'b:enter'])
  rerender({ items: ['a', 'b', 'c'] })
  expect(phases(result)).toEqual(['a:idle', 'b:enter', 'c:enter'])
})

it('keeps a removed key at its index as exit, then drops it', () => {
  const { result, rerender } = renderHook(({ items }) => usePresence(items, keyOf, 300), {
    initialProps: { items: ['a', 'b', 'c'] },
  })
  rerender({ items: ['a', 'c'] })
  expect(phases(result)).toEqual(['a:idle', 'b:exit', 'c:idle'])
  act(() => {
    vi.advanceTimersByTime(299)
  })
  expect(phases(result)).toEqual(['a:idle', 'b:exit', 'c:idle'])
  act(() => {
    vi.advanceTimersByTime(2)
  })
  expect(phases(result)).toEqual(['a:idle', 'c:idle'])
})

it('turns a returning key back into enter (Undo)', () => {
  const { result, rerender } = renderHook(({ items }) => usePresence(items, keyOf, 300), {
    initialProps: { items: ['a', 'b'] },
  })
  rerender({ items: ['a'] })
  expect(phases(result)).toEqual(['a:idle', 'b:exit'])
  rerender({ items: ['a', 'b'] })
  expect(phases(result)).toEqual(['a:idle', 'b:enter'])
})

it('drops leaving items at once when motion is reduced', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const { result, rerender } = renderHook(({ items }) => usePresence(items, keyOf), {
    initialProps: { items: ['a', 'b'] },
  })
  rerender({ items: ['a'] })
  expect(phases(result)).toEqual(['a:idle'])
})
