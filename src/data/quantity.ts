import { combineQuantities } from './duplicates'
import { LIMITS } from './types'

/** A quantity as shown in a row: a bare number gets a "×" ("2" gives "×2"), other text stays as typed. */
export function formatQty(q: string): string {
  const t = q.trim()
  return /^\d+(?:\.\d+)?$/.test(t) ? `×${t}` : t
}

/**
 * Adds two quantities. An empty one counts as 1. Whole numbers are summed ("2" + "1" gives "3");
 * anything else is joined ("2 lb" + "1" gives "2 lb + 1"). Null when the result does not fit.
 */
export function addQuantities(a: string, b: string): string | null {
  const x = a.trim() || '1'
  const y = b.trim() || '1'
  const whole = /^\d+$/
  const sum = whole.test(x) && whole.test(y) ? String(Number(x) + Number(y)) : null
  const result = sum ?? combineQuantities([a, b])
  return result.length > LIMITS.quantity ? null : result
}

/**
 * One step up or down: "" is 1, "2" gives "3", "2 lb" gives "3 lb". Never goes below 1, and 1 with
 * nothing after it is written as "" (the row shows no quantity). Null when the text has no leading
 * whole number to step ("a dozen") or the result would not fit.
 */
export function stepQuantity(q: string, delta: 1 | -1): string | null {
  const t = q.trim()
  const m = /^(\d+)(.*)$/s.exec(t)
  if (t && !m) return null
  const n = (m ? Number(m[1]) : 1) + delta
  const rest = m ? m[2]! : ''
  if (n < 1) return null
  const out = n === 1 && !rest.trim() ? '' : `${n}${rest}`
  return out.length > LIMITS.quantity ? null : out
}
