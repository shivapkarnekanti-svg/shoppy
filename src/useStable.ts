import { useCallback, useLayoutEffect, useRef } from 'react'

/**
 * A function with a fixed identity that always calls the latest `fn`. Passing it to a memoized
 * row keeps the row from re-rendering just because the parent's data changed.
 */
export function useStable<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const latest = useRef(fn)
  useLayoutEffect(() => {
    latest.current = fn
  })
  return useCallback((...args: A) => latest.current(...args), [])
}
