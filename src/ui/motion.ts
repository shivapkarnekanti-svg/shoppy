import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

/** True when the person asked the system for less motion. False where matchMedia is missing. */
export const reducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Runs a local state update inside a View Transition when supported and motion is allowed. */
export function withTransition(update: () => void): void {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => unknown
  }
  if (typeof doc.startViewTransition === 'function' && !reducedMotion()) {
    doc.startViewTransition(() => flushSync(update))
  } else {
    update()
  }
}

/** A short vibration where the device supports it (Android). Does nothing otherwise. */
export function tapHaptic(pattern: number | number[] = 10): void {
  if (reducedMotion()) return
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* some browsers throw when vibration is blocked */
  }
}

export interface Presence<T> {
  item: T
  key: string
  phase: 'idle' | 'enter' | 'exit'
}

interface Gone<T> {
  key: string
  item: T
  index: number
}
interface PState<T> {
  sig: string
  keys: string[]
  byKey: Map<string, T>
  entered: ReadonlySet<string>
  exiting: Gone<T>[]
}

/**
 * Tracks which items just appeared (`enter`) and which just left (`exit`, kept at their old index
 * for `exitMs` so they can animate out). The first render is all `idle`.
 */
export function usePresence<T>(
  items: readonly T[],
  keyOf: (t: T) => string,
  exitMs = 300,
): Presence<T>[] {
  const keys = items.map(keyOf)
  const sig = keys.join('\u0000')
  const [state, setState] = useState<PState<T>>(() => ({
    sig,
    keys,
    byKey: new Map(items.map((t, i) => [keys[i] as string, t])),
    entered: new Set(),
    exiting: [],
  }))

  let cur = state
  if (state.sig !== sig) {
    const now = new Set(keys)
    const before = new Set(state.keys)
    const entered = new Set([...state.entered].filter((k) => now.has(k)))
    for (const k of keys) if (!before.has(k)) entered.add(k)
    const exiting = state.exiting.filter((g) => !now.has(g.key))
    if (!reducedMotion() && exitMs > 0) {
      state.keys.forEach((k, index) => {
        const item = state.byKey.get(k)
        if (!now.has(k) && item !== undefined) exiting.push({ key: k, item, index })
      })
    }
    cur = {
      sig,
      keys,
      byKey: new Map(items.map((t, i) => [keys[i] as string, t])),
      entered,
      exiting,
    }
    setState(cur)
  }

  // One timer per leaving item; each drops itself after exitMs.
  const scheduled = useRef(new Set<string>())
  useEffect(() => {
    for (const g of cur.exiting) {
      if (scheduled.current.has(g.key)) continue
      scheduled.current.add(g.key)
      window.setTimeout(() => {
        scheduled.current.delete(g.key)
        setState((s) => ({ ...s, exiting: s.exiting.filter((x) => x.key !== g.key) }))
      }, exitMs)
    }
  }, [cur.exiting, exitMs])

  const out: Presence<T>[] = items.map((item, i) => {
    const key = keys[i] as string
    return { item, key, phase: cur.entered.has(key) ? 'enter' : 'idle' }
  })
  const gone = [...cur.exiting].sort((a, b) => a.index - b.index)
  for (const g of gone) {
    out.splice(Math.min(g.index, out.length), 0, { item: g.item, key: g.key, phase: 'exit' })
  }
  return out
}
